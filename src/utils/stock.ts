import type { LedgerEntry, StockItem } from '../types/models';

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
 * Single source of truth for an item's current available quantity:
 *   available = openingQty (base) - sum(non-deleted linked customer bill line qty)
 * NEVER store a running counter in DB so edits, deletes, and two-device sync stay exact.
 */
export function computeStockItemQty(
  item: StockItem,
  ledgerEntries?: ReadonlyArray<LedgerEntry>,
  options?: {
    excludeEntryId?: string;
    soldQtyOverride?: number;
  }
): number {
  const baseQty =
    typeof item.openingQty === 'number' && Number.isFinite(item.openingQty)
      ? item.openingQty
      : 0;
  if (typeof options?.soldQtyOverride === 'number' && Number.isFinite(options.soldQtyOverride)) {
    return roundStockQty(baseQty - options.soldQtyOverride);
  }
  if (!ledgerEntries) {
    return roundStockQty(baseQty);
  }
  const soldQty = computeStockItemSoldQty(item.id, ledgerEntries, {
    businessId: item.businessId,
    excludeEntryId: options?.excludeEntryId,
  });
  return roundStockQty(baseQty - soldQty);
}

/**
 * When the user edits quantity on the Stock Item form, the typed value represents
 * the new desired AVAILABLE quantity. Convert it back to the stored base `openingQty`:
 *   newOpeningQty = desiredAvailable + currentSoldQty
 */
export function computeOpeningQtyForDesiredAvailable(
  desiredAvailable: number,
  stockItemId: string,
  ledgerEntries: ReadonlyArray<LedgerEntry> | undefined,
  businessId?: string
): number {
  const cleanDesired = Number.isFinite(desiredAvailable) ? desiredAvailable : 0;
  const soldQty = computeStockItemSoldQty(stockItemId, ledgerEntries, { businessId });
  return roundStockQty(cleanDesired + soldQty);
}

/**
 * Precomputes available quantity for a list of stock items in a single pass.
 */
export function buildAvailableQtyMap(
  items: ReadonlyArray<StockItem>,
  ledgerEntries: ReadonlyArray<LedgerEntry> | undefined,
  options?: {
    excludeEntryId?: string;
  }
): Map<string, number> {
  const soldMap = buildSoldQtyMap(ledgerEntries, {
    excludeEntryId: options?.excludeEntryId,
  });
  const availMap = new Map<string, number>();
  for (const item of items) {
    const baseQty =
      typeof item.openingQty === 'number' && Number.isFinite(item.openingQty)
        ? item.openingQty
        : 0;
    const soldQty = soldMap.get(item.id) ?? 0;
    availMap.set(item.id, roundStockQty(baseQty - soldQty));
  }
  return availMap;
}

/**
 * Total stock value for a single item: max(0, available qty) x purchase price.
 */
export function computeStockItemValue(
  item: StockItem,
  ledgerEntries?: ReadonlyArray<LedgerEntry>,
  availableQtyOverride?: number
): number {
  const qty =
    typeof availableQtyOverride === 'number' && Number.isFinite(availableQtyOverride)
      ? availableQtyOverride
      : computeStockItemQty(item, ledgerEntries);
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
  ledgerEntries?: ReadonlyArray<LedgerEntry>
): number {
  const active = items.filter((item) => !item.deletedAt);
  const availMap = ledgerEntries ? buildAvailableQtyMap(active, ledgerEntries) : null;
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
  availableQtyOverride?: number
): StockQuantityLevel {
  const qty =
    typeof availableQtyOverride === 'number' && Number.isFinite(availableQtyOverride)
      ? availableQtyOverride
      : computeStockItemQty(item, ledgerEntries);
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
 * Formats numeric quantity removing trailing floating point noise while
 * preserving significant decimals (e.g. 2.5 -> '2.5', 3.0 -> '3').
 */
export function formatStockQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  const rounded = roundStockQty(qty);
  return String(rounded);
}
