import type { LedgerEntry } from '../types/models';

export interface BusinessItemSuggestion {
  name: string;
  lastPrice: number;
  lastDate?: string;
}

/**
 * Extracts unique item suggestions used before in this business,
 * ordered by recency, keeping the latest price and proper casing.
 * No stock counting. New names are freely allowed.
 */
export function extractBusinessItemSuggestions(
  entries: LedgerEntry[],
  businessId?: string
): BusinessItemSuggestion[] {
  if (!entries || !Array.isArray(entries)) return [];

  // Sort entries newest first so first encountered is the most recent
  const sorted = [...entries]
    .filter((e) => !e.deletedAt && (!businessId || e.businessId === businessId))
    .sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  const seenMap = new Map<string, BusinessItemSuggestion>();

  for (const entry of sorted) {
    if (!entry.items || !Array.isArray(entry.items)) continue;
    for (const item of entry.items) {
      if (!item) continue;
      const trimmed = (item.name || '').trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seenMap.has(key)) {
        seenMap.set(key, {
          name: trimmed, // keep real casing from newest use
          lastPrice:
            typeof item.unitPrice === 'number' && item.unitPrice > 0
              ? item.unitPrice
              : 0,
          lastDate: entry.date,
        });
      }
    }
  }

  return Array.from(seenMap.values());
}
