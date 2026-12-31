import type { StockItem } from '../types/models';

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
 * Single source of truth for an item's current quantity.
 * PHASE 1: Returns openingQty (or 0 if missing/invalid).
 * PHASE 2 will add purchases and subtract sales inside this function.
 * NEVER store a running counter in DB!
 */
export function computeStockItemQty(item: StockItem): number {
  if (typeof item.openingQty === 'number' && Number.isFinite(item.openingQty)) {
    return item.openingQty;
  }
  return 0;
}

/**
 * Total stock value for a single item: (current qty x purchase price).
 */
export function computeStockItemValue(item: StockItem): number {
  const qty = computeStockItemQty(item);
  const purchasePrice =
    typeof item.purchasePrice === 'number' && Number.isFinite(item.purchasePrice)
      ? item.purchasePrice
      : 0;
  return Math.max(0, qty * purchasePrice);
}

/**
 * Aggregate stock value across all active stock items for a business.
 */
export function computeBusinessTotalStockValue(items: StockItem[]): number {
  let total = 0;
  for (const item of items) {
    if (!item.deletedAt) {
      total += computeStockItemValue(item);
    }
  }
  return total;
}

export type StockQuantityLevel = 'normal' | 'low' | 'out';

/**
 * Quantity status indicator:
 * - Red ('out'): quantity at zero or below (qty <= 0)
 * - Orange ('low'): quantity at or below lowStockLimit (0 < qty <= limit)
 * - Green ('normal'): quantity above lowStockLimit (qty > limit)
 */
export function getStockQuantityLevel(item: StockItem): StockQuantityLevel {
  const qty = computeStockItemQty(item);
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
  // Up to 3 decimal places without trailing zeros
  const rounded = Math.round(qty * 1000) / 1000;
  return String(rounded);
}
