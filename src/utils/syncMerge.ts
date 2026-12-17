import {
  DEFAULT_WALLET_ACCOUNT_ID,
  DEFAULT_WALLET_CATEGORIES,
  WALLET_SYS_CAT_BIZ_COLLECTION,
  WALLET_SYS_CAT_BIZ_PAYMENT,
  getMaxSeqFromEntriesForDevice,
  sanitizeDeviceReceiptSeqs,
} from '../db/indexedDb';
import type {
  AppDataSnapshot,
  AppSettings,
  Business,
  Customer,
  LedgerEntry,
  Supplier,
  SupplierEntry,
  WalletAccount,
  WalletCategory,
  WalletEntry,
} from '../types/models';
import {
  computeCustomerLedger,
  normalizeDeviceId,
} from './formatters';

export interface NormalizedSyncPayload {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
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
}

function toEpochMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function recordTimestampMs(rec: { createdAt?: string; updatedAt?: string }): number {
  return Math.max(toEpochMs(rec.updatedAt), toEpochMs(rec.createdAt));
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
  });

  for (const item of localList) {
    if (!item?.id) continue;
    const norm = normalize(item);
    const prev = map.get(norm.id);
    map.set(norm.id, prev ? pickWinningRecord(prev, norm, isUntouchedDefault) : norm);
  }

  for (const item of remoteList) {
    if (!item?.id) continue;
    const norm = normalize(item);
    const prev = map.get(norm.id);
    map.set(norm.id, prev ? pickWinningRecord(prev, norm, isUntouchedDefault) : norm);
  }

  return Array.from(map.values());
}

/**
 * Reconciles customer installment plan fields (firstDueDate & nextDueDate)
 * against their merged ledger entries. Only bumps updatedAt on customers whose
 * plan actually changed so unchanged records never cause noisy sync churn.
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
      updatedAt: nowISO,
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
  const nowISO = options?.nowISO || new Date().toISOString();

  const mergedBusinesses = mergeCollectionById(
    local.businesses || [],
    remote.businesses || [],
    nowISO
  );

  const rawMergedCustomers = mergeCollectionById(
    local.customers || [],
    remote.customers || [],
    nowISO
  );

  const mergedLedgerEntries = mergeCollectionById(
    local.ledgerEntries || [],
    remote.ledgerEntries || [],
    nowISO
  );

  const mergedSuppliers = mergeCollectionById(
    local.suppliers || [],
    remote.suppliers || [],
    nowISO
  );

  const mergedSupplierEntries = mergeCollectionById(
    local.supplierEntries || [],
    remote.supplierEntries || [],
    nowISO
  );

  const mergedWalletAccounts = mergeCollectionById(
    local.walletAccounts || [],
    remote.walletAccounts || [],
    nowISO,
    isUntouchedDefaultWalletAccount
  );

  const mergedWalletCategories = mergeWalletCategoriesSafe(
    local.walletCategories || [],
    remote.walletCategories || [],
    nowISO
  );

  const mergedWalletEntries = mergeCollectionById(
    local.walletEntries || [],
    remote.walletEntries || [],
    nowISO
  ).map((we) => ({
    ...we,
    source: we.source === 'business' ? ('business' as const) : ('manual' as const),
  }));

  // Reconcile customer installment schedules after merging entries
  const { customers: reconciledCustomersList, changedCount: reconciledCustomers } =
    reconcileCustomerPlansInMemory(rawMergedCustomers, mergedLedgerEntries, nowISO);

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
      walletAccounts: mergedWalletAccounts,
      walletCategories: mergedWalletCategories,
      walletEntries: mergedWalletEntries,
      settings: mergedSettings,
    },
    reconciledCustomers,
  };
}
