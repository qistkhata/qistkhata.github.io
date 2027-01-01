import type { EntryItem, LedgerEntry, StockItem, SupplierEntry } from '../types/models';

/**
 * Standard preset units required for inventory items.
 * Custom units are also supported.
 */
export const PRESET_UNITS: ReadonlyArray<{ id: string; labelEn: string }> = [
  { id: 'pcs', labelEn: 'Pieces (pcs)' },
  { id: 'suit', labelEn: 'Suit' },
  { id: 'meter', labelEn: 'Meter (m)' },
  { id: 'than', labelEn: 'Than' },
  { id: 'yards', labelEn: 'Yards (yd)' },
  { id: 'kg', labelEn: 'Kilogram (kg)' },
  { id: 'gm', labelEn: 'Gram (gm)' },
  { id: 'ltr', labelEn: 'Litre (ltr)' },
  { id: 'btl', labelEn: 'Bottles (btl)' },
  { id: 'pkt', labelEn: 'Packet (pkt)' },
  { id: 'box', labelEn: 'Box' },
  { id: 'dzn', labelEn: 'Dozen (dzn)' },
  { id: 'bdl', labelEn: 'Bundle (bdl)' },
  { id: 'bags', labelEn: 'Bags' },
  { id: 'ctn', labelEn: 'Carton (ctn)' },
  { id: 'roll', labelEn: 'Roll' },
  { id: 'lbs', labelEn: 'Pound (lbs)' },
];

/**
 * Round quantity to 3 decimal places to avoid floating point drift
 * (e.g. 10 - 0.1 - 0.2 => 9.7).
 */
export function roundStockQty(qty: number): number {
  if (!Number.isFinite(qty)) return 0;
  return Math.round(qty * 1000) / 1000;
}

/**
 * Returns true if the ledger entry represents a customer bill/sale whose linked
 * line items should reduce available stock.
 * Payment entries (`got`) and soft-deleted entries never affect stock.
 */
export function isStockAffectingBillEntry(entry: LedgerEntry): boolean {
  if (entry.deletedAt) return false;
  return entry.type === 'gave_installment' || entry.type === 'gave_cash';
}

/**
 * Returns true if the supplier entry represents a supplier purchase whose linked
 * line items should increase available stock.
 * Payment entries (`payment`) and soft-deleted entries never affect stock.
 */
export function isStockAffectingPurchaseEntry(entry: SupplierEntry): boolean {
  if (entry.deletedAt) return false;
  return entry.type === 'purchase';
}

/**
 * Builds a map of stockItemId -> total sold quantity summed across all
 * non-deleted customer bill lines linked by `stockItemId`.
 * Optionally scopes to a single businessId and/or excludes one entry ID
 * (used when editing an existing bill so its own lines aren't double-counted).
 */
export function buildSoldQtyMap(
  ledgerEntries: ReadonlyArray<LedgerEntry> | undefined,
  options?: {
    businessId?: string;
    excludeEntryId?: string;
  }
): Map<string, number> {
  const soldMap = new Map<string, number>();
  if (!ledgerEntries || ledgerEntries.length === 0) return soldMap;

  const businessId = options?.businessId;
  const excludeEntryId = options?.excludeEntryId;

  for (const entry of ledgerEntries) {
    if (!isStockAffectingBillEntry(entry)) continue;
    if (businessId && entry.businessId !== businessId) continue;
    if (excludeEntryId && entry.id === excludeEntryId) continue;
    if (!entry.items || entry.items.length === 0) continue;

    for (const line of entry.items) {
      if (!line.stockItemId) continue;
      const lineQty =
        typeof line.qty === 'number' && Number.isFinite(line.qty) ? line.qty : 0;
      if (lineQty <= 0) continue;
      const prev = soldMap.get(line.stockItemId) ?? 0;
      soldMap.set(line.stockItemId, roundStockQty(prev + lineQty));
    }
  }

  return soldMap;
}

/**
 * Builds a map of stockItemId -> total purchased quantity summed across all
 * non-deleted supplier purchase lines linked by `stockItemId`.
 * Optionally scopes to a single businessId and/or excludes one purchase entry ID
 * (used when editing an existing purchase so its own lines aren't double-counted).
 */
export function buildPurchasedQtyMap(
  supplierEntries: ReadonlyArray<SupplierEntry> | undefined,
  options?: {
    businessId?: string;
    excludePurchaseEntryId?: string;
  }
): Map<string, number> {
  const purchasedMap = new Map<string, number>();
  if (!supplierEntries || supplierEntries.length === 0) return purchasedMap;

  const businessId = options?.businessId;
  const excludePurchaseEntryId = options?.excludePurchaseEntryId;

  for (const entry of supplierEntries) {
    if (!isStockAffectingPurchaseEntry(entry)) continue;
    if (businessId && entry.businessId !== businessId) continue;
    if (excludePurchaseEntryId && entry.id === excludePurchaseEntryId) continue;
    if (!entry.items || entry.items.length === 0) continue;

    for (const line of entry.items) {
      if (!line.stockItemId) continue;
      const lineQty =
        typeof line.qty === 'number' && Number.isFinite(line.qty) ? line.qty : 0;
      if (lineQty <= 0) continue;
      const prev = purchasedMap.get(line.stockItemId) ?? 0;
      purchasedMap.set(line.stockItemId, roundStockQty(prev + lineQty));
    }
  }

  return purchasedMap;
}

/**
 * Total sold quantity for a single stock item derived from non-deleted
 * customer bill lines linked by `stockItemId`.
 */
export function computeStockItemSoldQty(
  stockItemId: string,
  ledgerEntries: ReadonlyArray<LedgerEntry> | undefined,
  options?: {
    businessId?: string;
    excludeEntryId?: string;
  }
): number {
  if (!stockItemId || !ledgerEntries || ledgerEntries.length === 0) return 0;
  return buildSoldQtyMap(ledgerEntries, options).get(stockItemId) ?? 0;
}

/**
 * Total purchased quantity for a single stock item derived from non-deleted
 * supplier purchase lines linked by `stockItemId`.
 */
export function computeStockItemPurchasedQty(
  stockItemId: string,
  supplierEntries: ReadonlyArray<SupplierEntry> | undefined,
  options?: {
    businessId?: string;
    excludePurchaseEntryId?: string;
  }
): number {
  if (!stockItemId || !supplierEntries || supplierEntries.length === 0) return 0;
  return buildPurchasedQtyMap(supplierEntries, options).get(stockItemId) ?? 0;
}

/**
 * Single source of truth for an item's current available quantity:
 *   available = openingQty (base) + sum(non-deleted linked purchase qty) - sum(non-deleted linked sale qty)
 * NEVER store a running counter in DB so edits, deletes, and two-device sync stay exact.
 */
export function computeStockItemQty(
  item: StockItem,
  ledgerEntries?: ReadonlyArray<LedgerEntry>,
  options?: {
    excludeEntryId?: string;
    excludePurchaseEntryId?: string;
    soldQtyOverride?: number;
    purchasedQtyOverride?: number;
    supplierEntries?: ReadonlyArray<SupplierEntry>;
  }
): number {
  const baseQty =
    typeof item.openingQty === 'number' && Number.isFinite(item.openingQty)
      ? item.openingQty
      : 0;

  const soldQty =
    typeof options?.soldQtyOverride === 'number' && Number.isFinite(options.soldQtyOverride)
      ? options.soldQtyOverride
      : ledgerEntries
        ? computeStockItemSoldQty(item.id, ledgerEntries, {
            businessId: item.businessId,
            excludeEntryId: options?.excludeEntryId,
          })
        : 0;

  const purchasedQty =
    typeof options?.purchasedQtyOverride === 'number' &&
    Number.isFinite(options.purchasedQtyOverride)
      ? options.purchasedQtyOverride
      : options?.supplierEntries
        ? computeStockItemPurchasedQty(item.id, options.supplierEntries, {
            businessId: item.businessId,
            excludePurchaseEntryId: options?.excludePurchaseEntryId,
          })
        : 0;

  return roundStockQty(baseQty + purchasedQty - soldQty);
}

/**
 * When the user edits quantity on the Stock Item form, the typed value represents
 * the new desired AVAILABLE quantity. Convert it back to the stored base `openingQty`:
 *   newOpeningQty = desiredAvailable + currentSoldQty - currentPurchasedQty
 */
export function computeOpeningQtyForDesiredAvailable(
  desiredAvailable: number,
  stockItemId: string,
  ledgerEntries: ReadonlyArray<LedgerEntry> | undefined,
  businessId?: string,
  supplierEntries?: ReadonlyArray<SupplierEntry>
): number {
  const cleanDesired = Number.isFinite(desiredAvailable) ? desiredAvailable : 0;
  const soldQty = computeStockItemSoldQty(stockItemId, ledgerEntries, { businessId });
  const purchasedQty = computeStockItemPurchasedQty(stockItemId, supplierEntries, {
    businessId,
  });
  return roundStockQty(cleanDesired + soldQty - purchasedQty);
}

/**
 * Precomputes available quantity for a list of stock items in a single pass.
 */
export function buildAvailableQtyMap(
  items: ReadonlyArray<StockItem>,
  ledgerEntries: ReadonlyArray<LedgerEntry> | undefined,
  options?: {
    excludeEntryId?: string;
    supplierEntries?: ReadonlyArray<SupplierEntry>;
    excludePurchaseEntryId?: string;
  }
): Map<string, number> {
  const soldMap = buildSoldQtyMap(ledgerEntries, {
    excludeEntryId: options?.excludeEntryId,
  });
  const purchasedMap = buildPurchasedQtyMap(options?.supplierEntries, {
    excludePurchaseEntryId: options?.excludePurchaseEntryId,
  });
  const availMap = new Map<string, number>();
  for (const item of items) {
    const baseQty =
      typeof item.openingQty === 'number' && Number.isFinite(item.openingQty)
        ? item.openingQty
        : 0;
    const soldQty = soldMap.get(item.id) ?? 0;
    const purchasedQty = purchasedMap.get(item.id) ?? 0;
    availMap.set(item.id, roundStockQty(baseQty + purchasedQty - soldQty));
  }
  return availMap;
}

/**
 * Total stock value for a single item: max(0, available qty) x purchase price.
 */
export function computeStockItemValue(
  item: StockItem,
  ledgerEntries?: ReadonlyArray<LedgerEntry>,
  availableQtyOverride?: number,
  supplierEntries?: ReadonlyArray<SupplierEntry>
): number {
  const qty =
    typeof availableQtyOverride === 'number' && Number.isFinite(availableQtyOverride)
      ? availableQtyOverride
      : computeStockItemQty(item, ledgerEntries, { supplierEntries });
  const purchasePrice =
    typeof item.purchasePrice === 'number' && Number.isFinite(item.purchasePrice)
      ? item.purchasePrice
      : 0;
  return Math.max(0, roundStockQty(qty) * purchasePrice);
}

/**
 * Aggregate stock value across all active stock items for a business using available qty.
 */
export function computeBusinessTotalStockValue(
  items: ReadonlyArray<StockItem>,
  ledgerEntries?: ReadonlyArray<LedgerEntry>,
  supplierEntries?: ReadonlyArray<SupplierEntry>
): number {
  const active = items.filter((item) => !item.deletedAt);
  const availMap =
    ledgerEntries || supplierEntries
      ? buildAvailableQtyMap(active, ledgerEntries, { supplierEntries })
      : null;
  let total = 0;
  for (const item of active) {
    total += computeStockItemValue(
      item,
      undefined,
      availMap ? availMap.get(item.id) : undefined
    );
  }
  return total;
}

export interface ExpectedStockProfitSummary {
  /** Sum of qty * (salePrice - purchasePrice) for active items with qty > 0 and both prices > 0 */
  expectedProfit: number;
  /** Sum of qty * salePrice for active items with qty > 0 and salePrice > 0 */
  stockValueAtSalePrice: number;
  /** Active items with qty > 0 that have both purchasePrice and salePrice */
  includedItemsCount: number;
  /** Active items with qty > 0 missing purchasePrice or salePrice (excluded from expectedProfit) */
  skippedMissingPriceCount: number;
  /** Active items with qty > 0 where salePrice < purchasePrice */
  lossItemsCount: number;
  /** Item IDs with qty > 0 where salePrice < purchasePrice */
  lossItemIds: Set<string>;
  /** Expected profit (negative for loss) keyed by item id */
  itemExpectedProfitMap: Map<string, number>;
}

/**
 * Computes expected profit if remaining stock (qty > 0) sells at each item's salePrice.
 * - Reuses available quantities derived from openingQty + linked purchases - linked sales.
 * - Skips items missing either purchasePrice or salePrice (counted in skippedMissingPriceCount).
 * - Includes items where salePrice < purchasePrice as negative profit (loss) and marks them.
 * - Separate estimate: NEVER added to actual profit.
 */
export function computeExpectedStockProfit(
  items: ReadonlyArray<StockItem>,
  availableQtyMap: ReadonlyMap<string, number>
): ExpectedStockProfitSummary {
  const isValidPrice = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0;

  let expectedProfit = 0;
  let stockValueAtSalePrice = 0;
  let includedItemsCount = 0;
  let skippedMissingPriceCount = 0;
  let lossItemsCount = 0;
  const lossItemIds = new Set<string>();
  const itemExpectedProfitMap = new Map<string, number>();

  for (const item of items) {
    if (item.deletedAt) continue;
    const qty = roundStockQty(availableQtyMap.get(item.id) ?? 0);
    if (qty <= 0) continue;

    const hasPurchase = isValidPrice(item.purchasePrice);
    const hasSale = isValidPrice(item.salePrice);

    if (hasSale) {
      stockValueAtSalePrice += qty * item.salePrice!;
    }

    if (!hasPurchase || !hasSale) {
      skippedMissingPriceCount += 1;
      continue;
    }

    const itemProfit = qty * (item.salePrice! - item.purchasePrice!);
    expectedProfit += itemProfit;
    includedItemsCount += 1;
    itemExpectedProfitMap.set(item.id, Math.round(itemProfit));

    if (item.salePrice! < item.purchasePrice!) {
      lossItemsCount += 1;
      lossItemIds.add(item.id);
    }
  }

  return {
    expectedProfit: Math.round(expectedProfit),
    stockValueAtSalePrice: Math.round(stockValueAtSalePrice),
    includedItemsCount,
    skippedMissingPriceCount,
    lossItemsCount,
    lossItemIds,
    itemExpectedProfitMap,
  };
}

export type StockQuantityLevel = 'normal' | 'low' | 'out';

/**
 * Quantity status indicator based on available quantity:
 * - Red ('out'): available quantity at zero or below (qty <= 0)
 * - Orange ('low'): available quantity at or below lowStockLimit (0 < qty <= limit)
 * - Green ('normal'): available quantity above lowStockLimit (qty > limit)
 */
export function getStockQuantityLevel(
  item: StockItem,
  ledgerEntries?: ReadonlyArray<LedgerEntry>,
  availableQtyOverride?: number,
  supplierEntries?: ReadonlyArray<SupplierEntry>
): StockQuantityLevel {
  const qty =
    typeof availableQtyOverride === 'number' && Number.isFinite(availableQtyOverride)
      ? availableQtyOverride
      : computeStockItemQty(item, ledgerEntries, { supplierEntries });
  const limit =
    typeof item.lowStockLimit === 'number' && Number.isFinite(item.lowStockLimit)
      ? item.lowStockLimit
      : 5;

  if (qty <= 0) {
    return 'out';
  }
  if (qty <= limit) {
    return 'low';
  }
  return 'normal';
}

/**
 * Checks if another active item in the list shares the exact same
 * name + company + size (case-insensitive, whitespace-trimmed).
 * Used to display a non-blocking warning.
 */
export function findDuplicateStockItem(
  items: StockItem[],
  candidate: {
    id?: string;
    name: string;
    company?: string;
    size?: string;
  }
): StockItem | null {
  const cName = (candidate.name || '').trim().toLowerCase();
  if (!cName) return null;
  const cCompany = (candidate.company || '').trim().toLowerCase();
  const cSize = (candidate.size || '').trim().toLowerCase();

  for (const item of items) {
    if (item.deletedAt) continue;
    if (candidate.id && item.id === candidate.id) continue;

    const iName = (item.name || '').trim().toLowerCase();
    const iCompany = (item.company || '').trim().toLowerCase();
    const iSize = (item.size || '').trim().toLowerCase();

    if (iName === cName && iCompany === cCompany && iSize === cSize) {
      return item;
    }
  }

  return null;
}

/**
 * Checks if an active item in the business already has the same name and size
 * (case-insensitive, whitespace-normalized). Used when creating a new item
 * directly inside the supplier purchase stock picker.
 */
export function findStockItemByNameAndSize(
  items: ReadonlyArray<StockItem>,
  candidate: {
    id?: string;
    name: string;
    size?: string;
  }
): StockItem | null {
  const norm = (v?: string) => (v || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const cName = norm(candidate.name);
  if (!cName) return null;
  const cSize = norm(candidate.size);

  for (const item of items) {
    if (item.deletedAt) continue;
    if (candidate.id && item.id === candidate.id) continue;

    if (norm(item.name) === cName && norm(item.size) === cSize) {
      return item;
    }
  }

  return null;
}

/**
 * Formats numeric quantity removing trailing floating point noise while
 * preserving significant decimals (e.g. 2.5 -> '2.5', 3.0 -> '3').
 */
export function formatStockQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  const rounded = roundStockQty(qty);
  return String(rounded);
}

/**
 * Computes total bill cost strictly from per-row saved `unitCost` snapshots (qty * unitCost).
 * - Returns `undefined` if there are no items OR if ANY row has no known positive unitCost
 *   (e.g., free-text row, stock item without purchase price, or legacy bill item without snapshot).
 * - Never treats a missing cost as zero and never reads today's stock price.
 */
export function computeBillItemsTotalCost(
  items: ReadonlyArray<EntryItem> | undefined
): number | undefined {
  if (!items || items.length === 0) return undefined;
  let total = 0;
  for (const item of items) {
    if (
      typeof item.qty !== 'number' ||
      !Number.isFinite(item.qty) ||
      item.qty <= 0
    ) {
      return undefined;
    }
    if (
      typeof item.unitCost !== 'number' ||
      !Number.isFinite(item.unitCost) ||
      item.unitCost <= 0
    ) {
      return undefined;
    }
    total += item.qty * item.unitCost;
  }
  const rounded = Math.round(total * 100) / 100;
  return rounded > 0 ? rounded : undefined;
}

/**
 * Deterministic signature of bill items relevant to cost calculation (id, stock link, name, qty, saved unitCost).
 * Used when editing an existing bill so saved cost is preserved unless items or quantities change.
 */
export function getBillItemsCostSignature(
  items: ReadonlyArray<EntryItem> | undefined
): string {
  if (!items || items.length === 0) return '';
  return items
    .map(
      (it) =>
        `${it.id}:${it.stockItemId || ''}:${(it.name || '').trim()}:${roundStockQty(
          it.qty
        )}:${typeof it.unitCost === 'number' && Number.isFinite(it.unitCost) ? it.unitCost : ''}`
    )
    .join('|');
}
