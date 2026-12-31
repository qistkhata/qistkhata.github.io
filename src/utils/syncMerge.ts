import {
  DEFAULT_BUSINESS_ID,
  DEFAULT_WALLET_ACCOUNT_ID,
  DEFAULT_WALLET_CATEGORIES,
  WALLET_SYS_CAT_BIZ_COLLECTION,
  WALLET_SYS_CAT_BIZ_PAYMENT,
  getMaxSeqFromEntriesForDevice,
  sanitizeDeviceReceiptSeqs,
} from '../db/indexedDb';
import { getTranslations } from '../i18n/translations';
import type {
  AppDataSnapshot,
  AppSettings,
  Business,
  Customer,
  LedgerEntry,
  Supplier,
  SupplierEntry,
  StockItem,
  WalletAccount,
  WalletCategory,
  WalletEntry,
} from '../types/models';
import {
  computeCustomerLedger,
  normalizeDeviceId,
} from './formatters';
import { normalizeLocalDateISO } from './localDate';

export interface NormalizedSyncPayload {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems?: StockItem[];
  walletAccounts: WalletAccount[];
  walletCategories: WalletCategory[];
  walletEntries: WalletEntry[];
  settingsPatch: Partial<AppSettings>;
}

interface SyncableRecord {
  id: string;
  createdAt?: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

function toEpochMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function recordTimestampMs(rec: { createdAt?: string; updatedAt?: string }): number {
  return Math.max(toEpochMs(rec.updatedAt), toEpochMs(rec.createdAt));
}

export class FirstSyncBusinessConflictError extends Error {
  public readonly localName: string;
  public readonly remoteName: string;

  constructor(localName: string, remoteName: string, message: string) {
    super(message);
    this.name = 'FirstSyncBusinessConflictError';
    this.localName = localName;
    this.remoteName = remoteName;
  }
}

export function hasBusinessData(
  businessId: string,
  data: {
    customers?: Customer[];
    ledgerEntries?: LedgerEntry[];
    suppliers?: Supplier[];
    supplierEntries?: SupplierEntry[];
    stockItems?: StockItem[];
  }
): boolean {
  return Boolean(
    data.customers?.some((c) => !c.deletedAt && c.businessId === businessId) ||
      data.ledgerEntries?.some((e) => !e.deletedAt && e.businessId === businessId) ||
      data.suppliers?.some((s) => !s.deletedAt && s.businessId === businessId) ||
      data.supplierEntries?.some((se) => !se.deletedAt && se.businessId === businessId) ||
      data.stockItems?.some((st) => !st.deletedAt && st.businessId === businessId)
  );
}

/**
 * On a device's FIRST sync only (no prior lastBackupAt), checks whether both local
 * and remote have an active legacy `biz_default_1` with different names and both
 * contain real business data. Returns the conflicting names or null.
 */
export function detectFirstSyncDefaultBusinessConflict(
  local: AppDataSnapshot,
  remote: NormalizedSyncPayload
): { localName: string; remoteName: string } | null {
  if (local.settings.lastBackupAt) return null;

  const localBiz = (local.businesses || []).find(
    (b) => b.id === DEFAULT_BUSINESS_ID && !b.deletedAt
  );
  const remoteBiz = (remote.businesses || []).find(
    (b) => b.id === DEFAULT_BUSINESS_ID && !b.deletedAt
  );
  if (!localBiz || !remoteBiz) return null;

  const localNameClean = (localBiz.name || '').trim();
  const remoteNameClean = (remoteBiz.name || '').trim();
  if (localNameClean.toLowerCase() === remoteNameClean.toLowerCase()) {
    return null;
  }

  if (hasBusinessData(DEFAULT_BUSINESS_ID, local) && hasBusinessData(DEFAULT_BUSINESS_ID, remote)) {
    return { localName: localNameClean, remoteName: remoteNameClean };
  }
  return null;
}

function isUnusedDefaultBusiness(
  biz: Business,
  data: {
    customers?: Customer[];
    ledgerEntries?: LedgerEntry[];
    suppliers?: Supplier[];
    supplierEntries?: SupplierEntry[];
  }
): boolean {
  if (biz.deletedAt) return false;
  if (hasBusinessData(biz.id, data)) return false;
  const trimmedName = (biz.name || '').trim();
  return biz.id === DEFAULT_BUSINESS_ID || trimmedName === '' || trimmedName === 'قسط کھاتہ';
}

function isUnusedDefaultCashAccount(
  acc: WalletAccount,
  walletEntries: WalletEntry[]
): boolean {
  if (acc.deletedAt) return false;
  if (acc.name.trim() !== 'Cash in hand') return false;
  if (acc.type !== 'cash') return false;
  if (Math.round(acc.openingBalance || 0) !== 0) return false;
  return !walletEntries.some((we) => we.accountId === acc.id);
}

function isUntouchedDefaultWalletAccount(acc: WalletAccount): boolean {
  if (acc.id !== DEFAULT_WALLET_ACCOUNT_ID) return false;
  if (acc.deletedAt) return false;
  if (acc.name.trim() !== 'Cash in hand') return false;
  if (acc.type !== 'cash') return false;
  if (Math.round(acc.openingBalance || 0) !== 0) return false;
  const createdMs = toEpochMs(acc.createdAt);
  const updatedMs = toEpochMs(acc.updatedAt);
  if (!createdMs || !updatedMs) return true;
  return Math.abs(updatedMs - createdMs) < 2000;
}

const DEFAULT_WALLET_CAT_MAP = new Map(
  DEFAULT_WALLET_CATEGORIES.map((c) => [c.id, c])
);

function isUntouchedDefaultWalletCategory(cat: WalletCategory): boolean {
  const def = DEFAULT_WALLET_CAT_MAP.get(cat.id);
  if (!def || def.isSystem) return false;
  if (cat.deletedAt) return false;
  return (
    cat.name.trim() === def.name &&
    cat.kind === def.kind &&
    Boolean(cat.isDefault)
  );
}

function pickWinningRecord<T extends SyncableRecord>(
  local: T,
  remote: T,
  isLocalUntouchedDefault?: (rec: T) => boolean
): T {
  if (isLocalUntouchedDefault) {
    const localUntouched = isLocalUntouchedDefault(local);
    const remoteUntouched = isLocalUntouchedDefault(remote);
    if (localUntouched && !remoteUntouched) return remote;
    if (remoteUntouched && !localUntouched) return local;
  }

  const localMs = recordTimestampMs(local);
  const remoteMs = recordTimestampMs(remote);

  if (remoteMs > localMs) return remote;
  if (localMs > remoteMs) return local;

  // Tie-breaker at identical timestamps: preserve soft deletes so deletions never resurrect
  const localDeleted = Boolean(local.deletedAt);
  const remoteDeleted = Boolean(remote.deletedAt);
  if (remoteDeleted && !localDeleted) return remote;
  if (localDeleted && !remoteDeleted) return local;

  return local;
}

function pickLaterTimestamp(
  a?: string | null,
  b?: string | null
): string | null {
  if (!a) return b || null;
  if (!b) return a || null;
  return isTimestampLater(b, a) ? b : a;
}

function mergeTwoRecords<T extends SyncableRecord>(
  a: T,
  b: T,
  isLocalUntouchedDefault?: (rec: T) => boolean
): T {
  const maxDeletedAt = pickLaterTimestamp(a.deletedAt, b.deletedAt);
  const maxRestoredAt = pickLaterTimestamp(a.restoredAt, b.restoredAt);
  const shouldBeDeleted = Boolean(
    maxDeletedAt && (!maxRestoredAt || !isTimestampLater(maxRestoredAt, maxDeletedAt))
  );

  const aDeleted = Boolean(a.deletedAt);
  const bDeleted = Boolean(b.deletedAt);

  let winner: T;
  if (aDeleted !== bDeleted) {
    // When one copy is deleted and the other is active:
    // - If merged state is deleted, keep the deleted copy (delete beats any later edit).
    // - If merged state is active (restoredAt > deletedAt), keep the active/restored copy.
    winner = shouldBeDeleted ? (aDeleted ? a : b) : aDeleted ? b : a;
  } else {
    winner = pickWinningRecord(a, b, isLocalUntouchedDefault);
  }

  return {
    ...winner,
    deletedAt: shouldBeDeleted ? maxDeletedAt! : null,
    ...(maxRestoredAt ? { restoredAt: maxRestoredAt } : {}),
  };
}

function mergeCollectionById<T extends SyncableRecord>(
  localList: T[],
  remoteList: T[],
  fallbackNow: string,
  isUntouchedDefault?: (rec: T) => boolean
): T[] {
  const map = new Map<string, T>();

  const normalize = (rec: T): T => ({
    ...rec,
    updatedAt: rec.updatedAt || rec.createdAt || fallbackNow,
    deletedAt: rec.deletedAt === undefined ? null : rec.deletedAt,
    ...(rec.restoredAt ? { restoredAt: rec.restoredAt } : {}),
  });

  for (const item of localList) {
    if (!item?.id) continue;
    const norm = normalize(item);
    const prev = map.get(norm.id);
    map.set(norm.id, prev ? mergeTwoRecords(prev, norm, isUntouchedDefault) : norm);
  }

  for (const item of remoteList) {
    if (!item?.id) continue;
    const norm = normalize(item);
    const prev = map.get(norm.id);
    map.set(norm.id, prev ? mergeTwoRecords(prev, norm, isUntouchedDefault) : norm);
  }

  return Array.from(map.values());
}

/**
 * Reconciles customer cached installment plan fields (firstDueDate & nextDueDate)
 * against their merged ledger entries without ever changing customer.updatedAt.
 */
export function reconcileCustomerPlansInMemory(
  customers: Customer[],
  ledgerEntries: LedgerEntry[],
  nowISO: string
): { customers: Customer[]; changedCount: number } {
  const entriesByCustomer = new Map<string, LedgerEntry[]>();
  for (const entry of ledgerEntries) {
    if (entry.deletedAt) continue;
    const arr = entriesByCustomer.get(entry.customerId);
    if (arr) {
      arr.push(entry);
    } else {
      entriesByCustomer.set(entry.customerId, [entry]);
    }
  }

  let changedCount = 0;
  const nextCustomers = customers.map((customer) => {
    if (customer.deletedAt) return customer;

    const custEntries = entriesByCustomer.get(customer.id) || [];
    const summary = computeCustomerLedger(customer, custEntries);

    let firstDueDate = customer.firstDueDate;
    let nextDueDate = customer.nextDueDate;
    let changed = false;

    if (summary.receivable <= 0) {
      if (customer.nextDueDate || customer.firstDueDate) {
        firstDueDate = undefined;
        nextDueDate = undefined;
        changed = true;
      }
    } else {
      const targetFirst = customer.firstDueDate || summary.firstDueDate;
      const targetNext = summary.computedNextDueDate;
      if (targetFirst !== customer.firstDueDate || targetNext !== customer.nextDueDate) {
        firstDueDate = targetFirst;
        nextDueDate = targetNext;
        changed = true;
      }
    }

    if (!changed) return customer;

    changedCount += 1;
    return {
      ...customer,
      firstDueDate,
      nextDueDate,
      updatedAt: customer.updatedAt,
      deletedAt: customer.deletedAt ?? null,
    };
  });

  return { customers: nextCustomers, changedCount };
}

function mergeWalletCategoriesSafe(
  localCats: WalletCategory[],
  remoteCats: WalletCategory[],
  fallbackNow: string
): WalletCategory[] {
  const merged = mergeCollectionById(
    localCats,
    remoteCats,
    fallbackNow,
    isUntouchedDefaultWalletCategory
  );

  // Enforce system categories stay present, non-deleted, and immutable
  const byId = new Map(merged.map((c) => [c.id, c]));
  const sysIds = new Set([WALLET_SYS_CAT_BIZ_COLLECTION, WALLET_SYS_CAT_BIZ_PAYMENT]);

  for (const defCat of DEFAULT_WALLET_CATEGORIES) {
    if (!sysIds.has(defCat.id)) continue;
    const existing = byId.get(defCat.id);
    byId.set(defCat.id, {
      ...defCat,
      isDefault: true,
      isSystem: true,
      updatedAt: existing?.updatedAt || fallbackNow,
      deletedAt: null,
    });
  }

  return Array.from(byId.values());
}

function parseLinkedFromWalletId(
  id: string
): { linkedType: WalletEntry['linkedType']; linkedId: string } | null {
  if (id.startsWith('we_link_ledgerEntry_')) {
    const linkedId = id.slice('we_link_ledgerEntry_'.length);
    return linkedId ? { linkedType: 'ledgerEntry', linkedId } : null;
  }
  if (id.startsWith('we_link_supplierPayment_')) {
    const linkedId = id.slice('we_link_supplierPayment_'.length);
    return linkedId ? { linkedType: 'supplierPayment', linkedId } : null;
  }
  if (id.startsWith('we_link_purchase_')) {
    const linkedId = id.slice('we_link_purchase_'.length);
    return linkedId ? { linkedType: 'purchase', linkedId } : null;
  }
  return null;
}

/**
 * Post-merge consistency pass for business-linked wallet entries (`we_link_<type>_<id>`):
 * - Groups all linked wallet entries by `(linkedType, linkedId)` and elects ONE deterministic
 *   winner (canonical ID `we_link_<type>_<id>` first, then latest timestamp, then smallest ID).
 * - Aligns the winner's `deletedAt`, `amount`, `kind` (direction), `date`, and `categoryId`
 *   with the merged parent `ledgerEntry` or `supplierEntry`, using only the source entry's
 *   timestamps (never current time) so every device gets the exact same result and re-running
 *   is safe and idempotent.
 * - Soft-deletes any extra duplicate linked wallet entries using deterministic source timestamps.
 * - Never touches manual wallet entries and never creates linked entries where none existed.
 */
export function reconcileLinkedWalletEntriesInMemory(
  walletEntries: WalletEntry[],
  ledgerEntries: LedgerEntry[],
  supplierEntries: SupplierEntry[],
  _nowISO?: string
): WalletEntry[] {
  const ledgerById = new Map<string, LedgerEntry>();
  for (const e of ledgerEntries) {
    ledgerById.set(e.id, e);
  }
  const supplierById = new Map<string, SupplierEntry>();
  for (const se of supplierEntries) {
    supplierById.set(se.id, se);
  }

  const result = walletEntries.map((rawWe): WalletEntry => ({
    ...rawWe,
    source: rawWe.source === 'business' ? ('business' as const) : ('manual' as const),
  }));

  // Group all linked entries (active or soft-deleted) by (linkedType, linkedId)
  const linkedGroups = new Map<
    string,
    {
      linkedType: NonNullable<WalletEntry['linkedType']>;
      linkedId: string;
      indices: number[];
    }
  >();

  for (let i = 0; i < result.length; i++) {
    const rawWe = result[i];
    const parsedFromId = parseLinkedFromWalletId(rawWe.id);
    const linkedType = rawWe.linkedType || parsedFromId?.linkedType;
    const linkedId = rawWe.linkedId || parsedFromId?.linkedId;
    const isLinked = Boolean(
      (rawWe.source === 'business' || parsedFromId) && linkedType && linkedId
    );
    if (!isLinked || !linkedType || !linkedId) continue;

    result[i] = {
      ...rawWe,
      source: 'business',
      linkedType,
      linkedId,
    };

    const key = `${linkedType}::${linkedId}`;
    const existingGroup = linkedGroups.get(key);
    if (existingGroup) {
      existingGroup.indices.push(i);
    } else {
      linkedGroups.set(key, { linkedType, linkedId, indices: [i] });
    }
  }

  for (const { linkedType, linkedId, indices } of linkedGroups.values()) {
    const canonicalId = `we_link_${linkedType}_${linkedId}`;

    // Deterministic winner election: canonical ID > latest timestamp > smallest ID
    let winnerIdx = indices[0];
    for (const idx of indices.slice(1)) {
      const curr = result[idx];
      const win = result[winnerIdx];
      if (curr.id === canonicalId && win.id !== canonicalId) {
        winnerIdx = idx;
      } else if (win.id !== canonicalId) {
        const currMs = recordTimestampMs(curr);
        const winMs = recordTimestampMs(win);
        if (currMs > winMs || (currMs === winMs && curr.id < win.id)) {
          winnerIdx = idx;
        }
      }
    }

    const baseEntry = result[winnerIdx];
    const parent =
      linkedType === 'ledgerEntry'
        ? ledgerById.get(linkedId)
        : supplierById.get(linkedId);

    if (linkedType === 'ledgerEntry') {
      const ledgerParent = parent as LedgerEntry | undefined;
      if (ledgerParent) {
        const parentAmount = Math.max(0, Math.round(ledgerParent.amount || 0));
        const sourceUpdatedAt = ledgerParent.updatedAt || ledgerParent.createdAt;
        const sourceCreatedAt = ledgerParent.createdAt || baseEntry.createdAt;
        const isValidCashParent =
          !ledgerParent.deletedAt &&
          (ledgerParent.type === 'got' || ledgerParent.type === 'gave_cash') &&
          parentAmount > 0;

        if (!isValidCashParent) {
          const nextDeletedAt =
            ledgerParent.deletedAt || baseEntry.deletedAt || sourceUpdatedAt;
          const nextAmount = parentAmount > 0 ? parentAmount : baseEntry.amount;
          const changed =
            baseEntry.deletedAt !== nextDeletedAt || baseEntry.amount !== nextAmount;
          if (changed) {
            result[winnerIdx] = {
              ...baseEntry,
              amount: nextAmount,
              createdAt: sourceCreatedAt,
              updatedAt: ledgerParent.deletedAt
                ? ledgerParent.updatedAt || ledgerParent.deletedAt
                : sourceUpdatedAt || baseEntry.updatedAt,
              deletedAt: nextDeletedAt,
            };
          }
        } else {
          const nextDate = normalizeLocalDateISO(ledgerParent.date, baseEntry.date);
          const nextKind = 'in' as const;
          const nextCategoryId = WALLET_SYS_CAT_BIZ_COLLECTION;
          const changed =
            baseEntry.deletedAt !== null ||
            baseEntry.amount !== parentAmount ||
            baseEntry.kind !== nextKind ||
            baseEntry.date !== nextDate ||
            baseEntry.categoryId !== nextCategoryId ||
            baseEntry.createdAt !== sourceCreatedAt;
          if (changed) {
            const nextRestoredAt = pickLaterTimestamp(
              baseEntry.restoredAt,
              ledgerParent.restoredAt
            );
            result[winnerIdx] = {
              ...baseEntry,
              kind: nextKind,
              categoryId: nextCategoryId,
              amount: parentAmount,
              date: nextDate,
              createdAt: sourceCreatedAt,
              updatedAt: sourceUpdatedAt || baseEntry.updatedAt,
              deletedAt: null,
              ...(nextRestoredAt ? { restoredAt: nextRestoredAt } : {}),
            };
          }
        }
      }
    } else if (linkedType === 'supplierPayment') {
      const supplierParent = parent as SupplierEntry | undefined;
      if (supplierParent) {
        const parentAmount = Math.max(0, Math.round(supplierParent.amount || 0));
        const sourceUpdatedAt = supplierParent.updatedAt || supplierParent.createdAt;
        const sourceCreatedAt = supplierParent.createdAt || baseEntry.createdAt;
        const isValidPaymentParent =
          !supplierParent.deletedAt && supplierParent.type === 'payment' && parentAmount > 0;

        if (!isValidPaymentParent) {
          const nextDeletedAt =
            supplierParent.deletedAt || baseEntry.deletedAt || sourceUpdatedAt;
          const nextAmount = parentAmount > 0 ? parentAmount : baseEntry.amount;
          const changed =
            baseEntry.deletedAt !== nextDeletedAt || baseEntry.amount !== nextAmount;
          if (changed) {
            result[winnerIdx] = {
              ...baseEntry,
              amount: nextAmount,
              createdAt: sourceCreatedAt,
              updatedAt: supplierParent.deletedAt
                ? supplierParent.updatedAt || supplierParent.deletedAt
                : sourceUpdatedAt || baseEntry.updatedAt,
              deletedAt: nextDeletedAt,
            };
          }
        } else {
          const nextDate = normalizeLocalDateISO(supplierParent.date, baseEntry.date);
          const nextKind = 'out' as const;
          const nextCategoryId = WALLET_SYS_CAT_BIZ_PAYMENT;
          const changed =
            baseEntry.deletedAt !== null ||
            baseEntry.amount !== parentAmount ||
            baseEntry.kind !== nextKind ||
            baseEntry.date !== nextDate ||
            baseEntry.categoryId !== nextCategoryId ||
            baseEntry.createdAt !== sourceCreatedAt;
          if (changed) {
            const nextRestoredAt = pickLaterTimestamp(
              baseEntry.restoredAt,
              supplierParent.restoredAt
            );
            result[winnerIdx] = {
              ...baseEntry,
              kind: nextKind,
              categoryId: nextCategoryId,
              amount: parentAmount,
              date: nextDate,
              createdAt: sourceCreatedAt,
              updatedAt: sourceUpdatedAt || baseEntry.updatedAt,
              deletedAt: null,
              ...(nextRestoredAt ? { restoredAt: nextRestoredAt } : {}),
            };
          }
        }
      }
    } else if (linkedType === 'purchase') {
      // Sync deletion, direction, date and cap amount (never inflate partial payment to full credit total)
      const supplierParent = parent as SupplierEntry | undefined;
      if (supplierParent) {
        const sourceUpdatedAt = supplierParent.updatedAt || supplierParent.createdAt;
        const sourceCreatedAt = supplierParent.createdAt || baseEntry.createdAt;
        if (supplierParent.deletedAt) {
          const nextDeletedAt = supplierParent.deletedAt;
          if (baseEntry.deletedAt !== nextDeletedAt) {
            result[winnerIdx] = {
              ...baseEntry,
              createdAt: sourceCreatedAt,
              deletedAt: nextDeletedAt,
              updatedAt: sourceUpdatedAt || nextDeletedAt,
            };
          }
        } else {
          const parentAmount = Math.max(0, Math.round(supplierParent.amount || 0));
          const nextAmount =
            parentAmount > 0 && baseEntry.amount > parentAmount
              ? parentAmount
              : baseEntry.amount;
          const nextDate = normalizeLocalDateISO(supplierParent.date, baseEntry.date);
          const nextKind = 'out' as const;
          const changed =
            baseEntry.deletedAt !== null ||
            baseEntry.amount !== nextAmount ||
            baseEntry.kind !== nextKind ||
            baseEntry.date !== nextDate ||
            baseEntry.createdAt !== sourceCreatedAt;
          if (changed) {
            const nextRestoredAt = pickLaterTimestamp(
              baseEntry.restoredAt,
              supplierParent.restoredAt
            );
            result[winnerIdx] = {
              ...baseEntry,
              kind: nextKind,
              amount: nextAmount,
              date: nextDate,
              createdAt: sourceCreatedAt,
              updatedAt: sourceUpdatedAt || baseEntry.updatedAt,
              deletedAt: null,
              ...(nextRestoredAt ? { restoredAt: nextRestoredAt } : {}),
            };
          }
        }
      }
    }

    // Soft-delete any duplicate entries in this group using deterministic source timestamps
    const winner = result[winnerIdx];
    const dupTimestamp = parent
      ? parent.deletedAt || parent.updatedAt || parent.createdAt
      : winner.deletedAt || winner.updatedAt || winner.createdAt;

    for (const idx of indices) {
      if (idx === winnerIdx) continue;
      const dup = result[idx];
      if (!dup.deletedAt) {
        result[idx] = {
          ...dup,
          deletedAt: dupTimestamp || dup.updatedAt || dup.createdAt,
          updatedAt: dupTimestamp || dup.updatedAt || dup.createdAt,
        };
      }
    }
  }

  return result;
}

function isTimestampLater(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const aMs = toEpochMs(a);
  const bMs = toEpochMs(b);
  if (aMs !== bMs) return aMs > bMs;
  return a > b;
}

/**
 * Post-merge rule: if a non-deleted ledger entry was created strictly after its
 * soft-deleted customer's (or business's) `deletedAt`, revive that parent and any
 * sibling records cascade-deleted with the exact same `deletedAt`. Records deleted
 * individually (different `deletedAt`) stay deleted. Restored records receive
 * `updatedAt` equal to the qualifying entry's `createdAt` (never current time)
 * so both devices produce identical results and restored records win later syncs.
 */
function reviveDeletedParentsForNewEntriesInMemory(params: {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems?: StockItem[];
}): {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems: StockItem[];
} {
  const businessById = new Map(params.businesses.map((b) => [b.id, b]));
  const customerById = new Map(params.customers.map((c) => [c.id, c]));
  const supplierById = new Map(params.suppliers.map((s) => [s.id, s]));

  const custRevive = new Map<string, { deletedAt: string; reviveAt: string }>();
  const supRevive = new Map<string, { deletedAt: string; reviveAt: string }>();
  const bizRevive = new Map<string, { deletedAt: string; reviveAt: string }>();

  const recordRevive = (
    map: Map<string, { deletedAt: string; reviveAt: string }>,
    id: string,
    deletedAt: string,
    entryCreatedAt: string
  ) => {
    const prev = map.get(id);
    if (!prev || isTimestampLater(entryCreatedAt, prev.reviveAt)) {
      map.set(id, { deletedAt, reviveAt: entryCreatedAt });
    }
  };

  for (const entry of params.ledgerEntries) {
    if (entry.deletedAt || !entry.createdAt) continue;

    const customer = customerById.get(entry.customerId);
    if (customer?.deletedAt) {
      // A delete made at or after the entry was created stays deleted.
      if (!isTimestampLater(entry.createdAt, customer.deletedAt)) {
        continue;
      }
      recordRevive(custRevive, customer.id, customer.deletedAt, entry.createdAt);
    }

    const bizId = customer?.businessId || entry.businessId;
    const business = businessById.get(bizId);
    if (business?.deletedAt && isTimestampLater(entry.createdAt, business.deletedAt)) {
      recordRevive(bizRevive, business.id, business.deletedAt, entry.createdAt);
    }
  }

  for (const entry of params.supplierEntries) {
    if (entry.deletedAt || !entry.createdAt) continue;

    const supplier = supplierById.get(entry.supplierId);
    if (supplier?.deletedAt) {
      // A delete made at or after the entry was created stays deleted.
      if (!isTimestampLater(entry.createdAt, supplier.deletedAt)) {
        continue;
      }
      recordRevive(supRevive, supplier.id, supplier.deletedAt, entry.createdAt);
    }

    const bizId = supplier?.businessId || entry.businessId;
    const business = businessById.get(bizId);
    if (business?.deletedAt && isTimestampLater(entry.createdAt, business.deletedAt)) {
      recordRevive(bizRevive, business.id, business.deletedAt, entry.createdAt);
    }
  }

  for (const item of (params.stockItems || [])) {
    if (item.deletedAt || !item.createdAt) continue;

    const business = businessById.get(item.businessId);
    if (business?.deletedAt && isTimestampLater(item.createdAt, business.deletedAt)) {
      recordRevive(bizRevive, business.id, business.deletedAt, item.createdAt);
    }
  }

  if (custRevive.size === 0 && supRevive.size === 0 && bizRevive.size === 0) {
    return {
      ...params,
      stockItems: params.stockItems || [],
    };
  }

  const pickMaxReviveAt = (a?: string, b?: string): string | undefined => {
    if (!a) return b;
    if (!b) return a;
    return isTimestampLater(b, a) ? b : a;
  };

  const nextBusinesses = params.businesses.map((b) => {
    const info = bizRevive.get(b.id);
    if (!info || b.deletedAt !== info.deletedAt) return b;
    const nextRestoredAt = pickLaterTimestamp(b.restoredAt, info.reviveAt) || info.reviveAt;
    return { ...b, deletedAt: null, updatedAt: info.reviveAt, restoredAt: nextRestoredAt };
  });

  const nextCustomers = params.customers.map((c) => {
    if (!c.deletedAt) return c;
    const cInfo = custRevive.get(c.id);
    const bInfo = bizRevive.get(c.businessId);
    let reviveAt: string | undefined;
    if (cInfo && c.deletedAt === cInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, cInfo.reviveAt);
    }
    if (bInfo && c.deletedAt === bInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, bInfo.reviveAt);
    }
    if (!reviveAt) return c;
    const nextRestoredAt = pickLaterTimestamp(c.restoredAt, reviveAt) || reviveAt;
    return { ...c, deletedAt: null, updatedAt: reviveAt, restoredAt: nextRestoredAt };
  });

  const nextLedgerEntries = params.ledgerEntries.map((e) => {
    if (!e.deletedAt) return e;
    const cInfo = custRevive.get(e.customerId);
    const bInfo = bizRevive.get(e.businessId);
    let reviveAt: string | undefined;
    if (cInfo && e.deletedAt === cInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, cInfo.reviveAt);
    }
    if (bInfo && e.deletedAt === bInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, bInfo.reviveAt);
    }
    if (!reviveAt) return e;
    const nextRestoredAt = pickLaterTimestamp(e.restoredAt, reviveAt) || reviveAt;
    return { ...e, deletedAt: null, updatedAt: reviveAt, restoredAt: nextRestoredAt };
  });

  const nextSuppliers = params.suppliers.map((s) => {
    if (!s.deletedAt) return s;
    const sInfo = supRevive.get(s.id);
    const bInfo = bizRevive.get(s.businessId);
    let reviveAt: string | undefined;
    if (sInfo && s.deletedAt === sInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, sInfo.reviveAt);
    }
    if (bInfo && s.deletedAt === bInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, bInfo.reviveAt);
    }
    if (!reviveAt) return s;
    const nextRestoredAt = pickLaterTimestamp(s.restoredAt, reviveAt) || reviveAt;
    return { ...s, deletedAt: null, updatedAt: reviveAt, restoredAt: nextRestoredAt };
  });

  const nextSupplierEntries = params.supplierEntries.map((se) => {
    if (!se.deletedAt) return se;
    const sInfo = supRevive.get(se.supplierId);
    const bInfo = bizRevive.get(se.businessId);
    let reviveAt: string | undefined;
    if (sInfo && se.deletedAt === sInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, sInfo.reviveAt);
    }
    if (bInfo && se.deletedAt === bInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, bInfo.reviveAt);
    }
    if (!reviveAt) return se;
    const nextRestoredAt = pickLaterTimestamp(se.restoredAt, reviveAt) || reviveAt;
    return { ...se, deletedAt: null, updatedAt: reviveAt, restoredAt: nextRestoredAt };
  });

  const nextStockItems = (params.stockItems || []).map((st) => {
    if (!st.deletedAt) return st;
    const bInfo = bizRevive.get(st.businessId);
    let reviveAt: string | undefined;
    if (bInfo && st.deletedAt === bInfo.deletedAt) {
      reviveAt = pickMaxReviveAt(reviveAt, bInfo.reviveAt);
    }
    if (!reviveAt) return st;
    const nextRestoredAt = pickLaterTimestamp(st.restoredAt, reviveAt) || reviveAt;
    return { ...st, deletedAt: null, updatedAt: reviveAt, restoredAt: nextRestoredAt };
  });

  return {
    businesses: nextBusinesses,
    customers: nextCustomers,
    ledgerEntries: nextLedgerEntries,
    suppliers: nextSuppliers,
    supplierEntries: nextSupplierEntries,
    stockItems: nextStockItems,
  };
}

/**
 * Performs a deterministic, lossless two-way record-level merge between the local
 * IndexedDB snapshot and a remote sync payload using last-writer-wins on `updatedAt`,
 * preserving soft-delete tombstones, default IDs, and per-device receipt sequences.
 */
export function mergeSyncData(
  local: AppDataSnapshot,
  remote: NormalizedSyncPayload,
  options?: { localDeviceId?: string; nowISO?: string }
): { merged: AppDataSnapshot; reconciledCustomers: number } {
  const conflict = detectFirstSyncDefaultBusinessConflict(local, remote);
  if (conflict) {
    const lang = local.settings.language || 'en';
    const msg = getTranslations(lang).driveErrors.firstSyncBusinessConflict(
      conflict.localName,
      conflict.remoteName
    );
    throw new FirstSyncBusinessConflictError(conflict.localName, conflict.remoteName, msg);
  }

  const nowISO = options?.nowISO || new Date().toISOString();
  const isFirstSync = !local.settings.lastBackupAt;

  // Prevent an empty/unused default business on a new device from duplicating or overwriting synced data
  const remoteActiveBizWithData = (remote.businesses || []).filter(
    (b) => !b.deletedAt && hasBusinessData(b.id, remote)
  );
  const localActiveBizWithData = (local.businesses || []).filter(
    (b) => !b.deletedAt && hasBusinessData(b.id, local)
  );

  const filteredLocalBusinesses =
    (local.businesses || []).filter((b) => {
      if (b.id === DEFAULT_BUSINESS_ID && !b.deletedAt) {
        const localHas = hasBusinessData(b.id, local);
        const remoteHasSameId = Boolean(
          remote.businesses?.some((rb) => rb.id === b.id && !rb.deletedAt)
        );
        const remoteHasData = hasBusinessData(b.id, remote);
        if (!localHas && remoteHasSameId && remoteHasData) return false;
        if (isFirstSync && !localHas && remoteActiveBizWithData.length > 0 && !remoteHasSameId) {
          return false;
        }
        return true;
      }
      if (
        isFirstSync &&
        remoteActiveBizWithData.length > 0 &&
        isUnusedDefaultBusiness(b, local) &&
        !remote.businesses?.some((rb) => rb.id === b.id)
      ) {
        return false;
      }
      return true;
    });

  const filteredRemoteBusinesses = (remote.businesses || []).filter((rb) => {
    if (rb.id === DEFAULT_BUSINESS_ID && !rb.deletedAt) {
      const remoteHas = hasBusinessData(rb.id, remote);
      const localHasSameId = Boolean(
        local.businesses?.some((lb) => lb.id === rb.id && !lb.deletedAt)
      );
      const localHasData = hasBusinessData(rb.id, local);
      if (!remoteHas && localHasSameId && localHasData) return false;
      if (!remoteHas && localActiveBizWithData.length > 0 && !localHasSameId) return false;
    }
    return true;
  });

  const rawMergedBusinesses = mergeCollectionById(
    filteredLocalBusinesses,
    filteredRemoteBusinesses,
    nowISO
  );

  const rawMergedCustomers = mergeCollectionById(
    local.customers || [],
    remote.customers || [],
    nowISO
  );

  const rawMergedLedgerEntries = mergeCollectionById(
    local.ledgerEntries || [],
    remote.ledgerEntries || [],
    nowISO
  );

  const rawMergedSuppliers = mergeCollectionById(
    local.suppliers || [],
    remote.suppliers || [],
    nowISO
  );

  const rawMergedSupplierEntries = mergeCollectionById(
    local.supplierEntries || [],
    remote.supplierEntries || [],
    nowISO
  );

  const rawMergedStockItems = mergeCollectionById(
    local.stockItems || [],
    remote.stockItems || [],
    nowISO
  );

  const revived = reviveDeletedParentsForNewEntriesInMemory({
    businesses: rawMergedBusinesses,
    customers: rawMergedCustomers,
    ledgerEntries: rawMergedLedgerEntries,
    suppliers: rawMergedSuppliers,
    supplierEntries: rawMergedSupplierEntries,
    stockItems: rawMergedStockItems,
  });

  const mergedBusinesses = revived.businesses;
  const revivedCustomers = revived.customers;
  const mergedLedgerEntries = revived.ledgerEntries;
  const mergedSuppliers = revived.suppliers;
  const mergedSupplierEntries = revived.supplierEntries;
  const mergedStockItems = revived.stockItems;

  // Prevent an unused default cash account on a new device from duplicating a synced cash account
  const remoteActiveCashAccounts = (remote.walletAccounts || []).filter(
    (a) => !a.deletedAt && a.type === 'cash'
  );
  const localHasAnyWalletEntries = (local.walletEntries || []).length > 0;
  const filteredLocalWalletAccounts =
    remoteActiveCashAccounts.length > 0 && !localHasAnyWalletEntries
      ? (local.walletAccounts || []).filter((a) => {
          if (remote.walletAccounts?.some((ra) => ra.id === a.id)) return true;
          return !isUnusedDefaultCashAccount(a, local.walletEntries || []);
        })
      : local.walletAccounts || [];

  const localActiveCashAccounts = filteredLocalWalletAccounts.filter(
    (a) => !a.deletedAt && a.type === 'cash'
  );
  const remoteHasAnyWalletEntries = (remote.walletEntries || []).length > 0;
  const filteredRemoteWalletAccounts =
    localActiveCashAccounts.length > 0 && !remoteHasAnyWalletEntries
      ? (remote.walletAccounts || []).filter((a) => {
          if (filteredLocalWalletAccounts.some((la) => la.id === a.id)) return true;
          return !isUnusedDefaultCashAccount(a, remote.walletEntries || []);
        })
      : remote.walletAccounts || [];

  const mergedWalletAccounts = mergeCollectionById(
    filteredLocalWalletAccounts,
    filteredRemoteWalletAccounts,
    nowISO,
    isUntouchedDefaultWalletAccount
  );

  const mergedWalletCategories = mergeWalletCategoriesSafe(
    local.walletCategories || [],
    remote.walletCategories || [],
    nowISO
  );

  const rawMergedWalletEntries = mergeCollectionById(
    local.walletEntries || [],
    remote.walletEntries || [],
    nowISO
  ).map((we) => ({
    ...we,
    source: we.source === 'business' ? ('business' as const) : ('manual' as const),
  }));

  // Post-merge alignment of business-linked wallet entries with their parent ledger/supplier entries
  const mergedWalletEntries = reconcileLinkedWalletEntriesInMemory(
    rawMergedWalletEntries,
    mergedLedgerEntries,
    mergedSupplierEntries,
    nowISO
  );

  // Reconcile customer installment schedules after merging entries
  const { customers: reconciledCustomersList, changedCount: reconciledCustomers } =
    reconcileCustomerPlansInMemory(revivedCustomers, mergedLedgerEntries, nowISO);

  // Merge per-device receipt sequence counters via Math.max
  const localDevId = normalizeDeviceId(options?.localDeviceId || local.settings.deviceId);
  const localSeqs = sanitizeDeviceReceiptSeqs(local.settings.deviceReceiptSeqs);
  const remoteSeqs = sanitizeDeviceReceiptSeqs(remote.settingsPatch?.deviceReceiptSeqs);
  const mergedSeqs: Record<string, number> = { ...localSeqs };

  for (const [dev, seq] of Object.entries(remoteSeqs)) {
    mergedSeqs[dev] = Math.max(mergedSeqs[dev] ?? 1, seq);
  }

  if (localDevId) {
    const maxEntrySeqForLocal = getMaxSeqFromEntriesForDevice(
      mergedLedgerEntries,
      localDevId
    );
    mergedSeqs[localDevId] = Math.max(
      1,
      mergedSeqs[localDevId] ?? 1,
      local.settings.nextReceiptSeq ?? 1,
      maxEntrySeqForLocal > 0 ? maxEntrySeqForLocal + 1 : 1
    );
  }

  const nextReceiptSeq = localDevId
    ? mergedSeqs[localDevId] ?? local.settings.nextReceiptSeq ?? 1
    : Math.max(local.settings.nextReceiptSeq || 1, remote.settingsPatch?.nextReceiptSeq || 1);

  const activeBusinesses = mergedBusinesses.filter((b) => !b.deletedAt);
  const localActiveBiz = activeBusinesses.find(
    (b) => b.id === local.settings.activeBusinessId
  );
  const remoteActiveBiz = activeBusinesses.find(
    (b) => b.id === remote.settingsPatch?.activeBusinessId
  );
  const resolvedActiveBiz = localActiveBiz || remoteActiveBiz || activeBusinesses[0];

  const activeWalletAccounts = mergedWalletAccounts.filter((wa) => !wa.deletedAt);
  const localSettingsMs = toEpochMs(local.settings.updatedAt);
  const remoteSettingsMs = toEpochMs(remote.settingsPatch?.updatedAt);
  const preferRemoteSharedSettings =
    !local.settings.onboardingCompleted || remoteSettingsMs > localSettingsMs;

  const candidateWalletAccId = preferRemoteSharedSettings
    ? remote.settingsPatch?.walletDefaultBusinessAccountId ??
      local.settings.walletDefaultBusinessAccountId
    : local.settings.walletDefaultBusinessAccountId ??
      remote.settingsPatch?.walletDefaultBusinessAccountId;

  const resolvedWalletAccId =
    candidateWalletAccId && activeWalletAccounts.some((a) => a.id === candidateWalletAccId)
      ? candidateWalletAccId
      : activeWalletAccounts.find((a) => a.id === DEFAULT_WALLET_ACCOUNT_ID)?.id ||
        activeWalletAccounts[0]?.id;

  const resolvedWalletLinkBusiness = preferRemoteSharedSettings
    ? remote.settingsPatch?.walletLinkBusiness ?? local.settings.walletLinkBusiness ?? true
    : local.settings.walletLinkBusiness ?? remote.settingsPatch?.walletLinkBusiness ?? true;

  // Preserve device-local UI preferences, deviceId, PIN, local Google session, and encryption settings
  const mergedSettings: AppSettings = {
    ...local.settings,
    activeBusinessId: resolvedActiveBiz?.id,
    shopName:
      resolvedActiveBiz?.name ||
      local.settings.shopName ||
      remote.settingsPatch?.shopName ||
      'قسط کھاتہ',
    shopPhone:
      resolvedActiveBiz?.phone ??
      remote.settingsPatch?.shopPhone ??
      local.settings.shopPhone ??
      '',
    deviceId: localDevId || local.settings.deviceId,
    deviceReceiptSeqs: mergedSeqs,
    nextReceiptSeq,
    walletLinkBusiness: resolvedWalletLinkBusiness,
    walletDefaultBusinessAccountId: resolvedWalletAccId,
    onboardingCompleted:
      activeBusinesses.length > 0 ||
      Boolean(local.settings.onboardingCompleted),
    migratedToLedgerV2: true,
    updatedAt: nowISO,
    deletedAt: null,
  };

  return {
    merged: {
      businesses: mergedBusinesses,
      customers: reconciledCustomersList,
      ledgerEntries: mergedLedgerEntries,
      suppliers: mergedSuppliers,
      supplierEntries: mergedSupplierEntries,
      stockItems: mergedStockItems,
      walletAccounts: mergedWalletAccounts,
      walletCategories: mergedWalletCategories,
      walletEntries: mergedWalletEntries,
      settings: mergedSettings,
    },
    reconciledCustomers,
  };
}
