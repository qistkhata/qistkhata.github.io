import type {
  AppDataSnapshot,
  AppSettings,
  Business,
  Customer,
  LedgerEntry,
  LegacyInstallment,
  LegacyPayment,
  LegacySale,
  Supplier,
  SupplierEntry,
  StockItem,
  WalletAccount,
  WalletCategory,
  WalletEntry,
  WalletLinkedType,
} from '../types/models';
import {
  type DigiKhataMergeResult,
  type ParsedDigiKhataImport,
  normalizePartyName,
  resolveDigiKhataTargetBusiness,
  stableHashHex,
} from '../utils/digikhataImport';
import type { ParsedPdfRow } from '../utils/digiKhataPdfParser';
import {
  computeCustomerLedger,
  computeSupplierLedger,
  generateDeviceId,
  generateId,
  normalizeDeviceId,
  parseDeviceReceiptSeq,
} from '../utils/formatters';
import { getLocalTodayISO, normalizeLocalDateISO } from '../utils/localDate';
import { isCashCustomerId } from '../utils/cashCustomer';

const DB_NAME = 'QistKhataDB';
const DB_VERSION = 6;
export const CURRENT_DB_DATA_VERSION = 9;

export const DEFAULT_BUSINESS_ID = 'biz_default_1';
export const DEFAULT_WALLET_ACCOUNT_ID = 'wa_cash_default';
export const WALLET_SYS_CAT_BIZ_COLLECTION = 'wcat_sys_biz_collection';
export const WALLET_SYS_CAT_BIZ_PAYMENT = 'wcat_sys_biz_payment';

export function isActiveRecord(record: { deletedAt?: string | null }): boolean {
  return !record.deletedAt;
}

export function filterActiveRecords<T extends { deletedAt?: string | null }>(
  records: T[]
): T[] {
  return records.filter(isActiveRecord);
}

function normalizeSyncFields<
  T extends {
    createdAt?: string;
    updatedAt?: string;
    deletedAt?: string | null;
    restoredAt?: string | null;
  },
>(record: T, fallbackNow: string): T & { updatedAt: string; deletedAt: string | null } {
  return {
    ...record,
    updatedAt: record.updatedAt || record.createdAt || fallbackNow,
    deletedAt: record.deletedAt === undefined ? null : record.deletedAt,
  };
}

export function sanitizeDeviceReceiptSeqs(
  raw?: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const cleanKey = normalizeDeviceId(k);
    const num = Number(v);
    if (cleanKey && Number.isFinite(num) && num >= 1) {
      out[cleanKey] = Math.max(out[cleanKey] ?? 1, Math.round(num));
    }
  }
  return out;
}

export function getMaxSeqFromEntriesForDevice(
  entries: ReadonlyArray<{ receiptNo?: string }>,
  deviceId: string
): number {
  let maxSeq = 0;
  for (const e of entries) {
    const parsed = parseDeviceReceiptSeq(e.receiptNo, deviceId);
    if (parsed !== null && parsed > maxSeq) {
      maxSeq = parsed;
    }
  }
  return maxSeq;
}

async function ensureLocalDeviceIdInTx(
  metaStore: IDBObjectStore,
  fallbackSettingsDeviceId?: string
): Promise<string> {
  const existingRecord = await reqToPromise<{ key: string; value: string } | undefined>(
    metaStore.get('device_id')
  );
  const existingClean = normalizeDeviceId(existingRecord?.value);
  if (existingClean) {
    return existingClean;
  }
  const resolved = normalizeDeviceId(fallbackSettingsDeviceId) || generateDeviceId();
  metaStore.put({ key: 'device_id', value: resolved });
  return resolved;
}

export const DEFAULT_WALLET_CATEGORIES: WalletCategory[] = [
  { id: 'wcat_in_salary', kind: 'in', name: 'Salary', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_in_gift', kind: 'in', name: 'Gift', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_in_prize', kind: 'in', name: 'Prize / Reward', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_in_business_withdrawal', kind: 'in', name: 'Business withdrawal', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_in_other', kind: 'in', name: 'Other', isDefault: true, updatedAt: '', deletedAt: null },
  {
    id: WALLET_SYS_CAT_BIZ_COLLECTION,
    kind: 'in',
    name: 'Business collection',
    isDefault: true,
    isSystem: true,
    updatedAt: '',
    deletedAt: null,
  },
  { id: 'wcat_out_food', kind: 'out', name: 'Food', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_household', kind: 'out', name: 'Household', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_bills', kind: 'out', name: 'Bills', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_fuel', kind: 'out', name: 'Fuel / Transport', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_education', kind: 'out', name: 'Education', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_charity', kind: 'out', name: 'Charity (Sadqa)', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_medical', kind: 'out', name: 'Medical', isDefault: true, updatedAt: '', deletedAt: null },
  { id: 'wcat_out_other', kind: 'out', name: 'Other', isDefault: true, updatedAt: '', deletedAt: null },
  {
    id: WALLET_SYS_CAT_BIZ_PAYMENT,
    kind: 'out',
    name: 'Business purchase / supplier payment',
    isDefault: true,
    isSystem: true,
    updatedAt: '',
    deletedAt: null,
  },
];

export interface PreMigrationSnapshot {
  fromVersion: number;
  toVersion: number;
  createdAt: string;
  data: {
    businesses: Business[];
    customers: Array<Omit<Customer, 'businessId'> & { businessId?: string }>;
    ledgerEntries: LedgerEntry[];
    suppliers: Supplier[];
    supplierEntries: SupplierEntry[];
    stockItems?: StockItem[];
    walletAccounts?: WalletAccount[];
    walletCategories?: WalletCategory[];
    walletEntries?: WalletEntry[];
    legacySales: LegacySale[];
    legacyInsts: LegacyInstallment[];
    legacyPayments: LegacyPayment[];
    settings: AppSettings;
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  shopName: 'قسط کھاتہ',
  shopPhone: '',
  language: 'ur',
  urduFont: 'nastaliq',
  pinEnabled: false,
  backupPasswordEnabled: false,
  autoSyncEnabled: false,
  entriesSinceLastBackup: 0,
  remindEvery20Entries: true,
  onboardingCompleted: false,
  nextReceiptSeq: 1,
  migratedToLedgerV2: true,
  walletLinkBusiness: true,
  updatedAt: '',
  deletedAt: null,
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('businesses')) {
        db.createObjectStore('businesses', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('customers')) {
        const store = db.createObjectStore('customers', { keyPath: 'id' });
        store.createIndex('by_name', 'name', { unique: false });
        store.createIndex('by_phone', 'phone', { unique: false });
        store.createIndex('by_business', 'businessId', { unique: false });
      } else {
        const tx = request.transaction;
        if (tx) {
          const store = tx.objectStore('customers');
          if (!store.indexNames.contains('by_business')) {
            store.createIndex('by_business', 'businessId', { unique: false });
          }
        }
      }

      if (!db.objectStoreNames.contains('ledgerEntries')) {
        const store = db.createObjectStore('ledgerEntries', { keyPath: 'id' });
        store.createIndex('by_business', 'businessId', { unique: false });
        store.createIndex('by_customer', 'customerId', { unique: false });
        store.createIndex('by_date', 'date', { unique: false });
      }

      // Legacy v1 stores retained strictly so existing users' records can migrate seamlessly
      if (!db.objectStoreNames.contains('sales')) {
        const store = db.createObjectStore('sales', { keyPath: 'id' });
        store.createIndex('by_customer', 'customerId', { unique: false });
        store.createIndex('by_status', 'status', { unique: false });
      }

      if (!db.objectStoreNames.contains('installments')) {
        const store = db.createObjectStore('installments', { keyPath: 'id' });
        store.createIndex('by_sale', 'saleId', { unique: false });
        store.createIndex('by_customer', 'customerId', { unique: false });
        store.createIndex('by_dueDate', 'dueDate', { unique: false });
        store.createIndex('by_status', 'status', { unique: false });
      }

      if (!db.objectStoreNames.contains('payments')) {
        const store = db.createObjectStore('payments', { keyPath: 'id' });
        store.createIndex('by_sale', 'saleId', { unique: false });
        store.createIndex('by_customer', 'customerId', { unique: false });
        store.createIndex('by_date', 'date', { unique: false });
      }

      if (!db.objectStoreNames.contains('suppliers')) {
        const store = db.createObjectStore('suppliers', { keyPath: 'id' });
        store.createIndex('by_business', 'businessId', { unique: false });
        store.createIndex('by_name', 'name', { unique: false });
      }

      if (!db.objectStoreNames.contains('supplierEntries')) {
        const store = db.createObjectStore('supplierEntries', { keyPath: 'id' });
        store.createIndex('by_business', 'businessId', { unique: false });
        store.createIndex('by_supplier', 'supplierId', { unique: false });
        store.createIndex('by_date', 'date', { unique: false });
      }

      if (!db.objectStoreNames.contains('walletAccounts')) {
        db.createObjectStore('walletAccounts', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('walletCategories')) {
        const store = db.createObjectStore('walletCategories', { keyPath: 'id' });
        store.createIndex('by_kind', 'kind', { unique: false });
      }

      if (!db.objectStoreNames.contains('walletEntries')) {
        const store = db.createObjectStore('walletEntries', { keyPath: 'id' });
        store.createIndex('by_date', 'date', { unique: false });
        store.createIndex('by_account', 'accountId', { unique: false });
        store.createIndex('by_category', 'categoryId', { unique: false });
        store.createIndex('by_kind', 'kind', { unique: false });
        store.createIndex('by_linked', ['linkedType', 'linkedId'], { unique: false });
      } else {
        const tx = request.transaction;
        if (tx) {
          const store = tx.objectStore('walletEntries');
          if (!store.indexNames.contains('by_linked')) {
            store.createIndex('by_linked', ['linkedType', 'linkedId'], { unique: false });
          }
        }
      }

      if (!db.objectStoreNames.contains('stockItems')) {
        const store = db.createObjectStore('stockItems', { keyPath: 'id' });
        store.createIndex('by_business', 'businessId', { unique: false });
        store.createIndex('by_name', 'name', { unique: false });
        store.createIndex('by_category', 'category', { unique: false });
      }

      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      // Release connection gracefully if a newer PWA update opens a newer DB version
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

/**
 * Request persistent storage from the browser so IndexedDB data is not evicted.
 * Strictly feature-detected and never required for app operation.
 */
export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
}> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return { supported: false, persisted: false };
  }
  try {
    if (typeof navigator.storage.persisted === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return { supported: true, persisted: true };
    }
    const granted = await navigator.storage.persist();
    return { supported: true, persisted: Boolean(granted) };
  } catch {
    return { supported: true, persisted: false };
  }
}

export interface PendingOAuthIntent {
  action: 'backup' | 'restore';
  nonce: string;
  createdAt: number;
}

export async function savePendingOAuthIntent(intent: PendingOAuthIntent): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  tx.objectStore('meta').put({ key: 'oauth_intent', value: intent });
  await txDone(tx);
}

export async function consumePendingOAuthIntent(): Promise<PendingOAuthIntent | null> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  const store = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: PendingOAuthIntent } | undefined>(
    store.get('oauth_intent')
  );
  if (existing) {
    store.delete('oauth_intent');
  }
  await txDone(tx);
  return existing?.value || null;
}

/**
 * Local-only meta storage for per-device activation code and device code.
 * These keys are NEVER read by getAllData(), NEVER synced, and NEVER included in backups.
 */
export async function readLicenseMetaValue(key: string): Promise<string | null> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readonly');
  const existing = await reqToPromise<{ key: string; value: unknown } | undefined>(
    tx.objectStore('meta').get(key)
  );
  await txDone(tx);
  return typeof existing?.value === 'string' ? existing.value : null;
}

export async function writeLicenseMetaValue(key: string, value: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  tx.objectStore('meta').put({ key, value });
  await txDone(tx);
}

/**
 * Converts legacy v1 (sales / installments / payments) data into the unified
 * v2 multi-business ledger model without losing any customer balances or history.
 */
export function migrateLegacyV1Data(params: {
  rawCustomers: Array<Omit<Customer, 'businessId'> & { businessId?: string }>;
  sales: LegacySale[];
  installments: LegacyInstallment[];
  payments: LegacyPayment[];
  shopName?: string;
  shopPhone?: string;
  existingBusinesses?: Business[];
}): {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  primaryBusinessId: string;
} {
  const nowISO = new Date().toISOString();
  const todayLocal = getLocalTodayISO();
  const businesses: Business[] =
    params.existingBusinesses && params.existingBusinesses.length > 0
      ? [...params.existingBusinesses]
      : [
          {
            id: generateId('biz'),
            name: (params.shopName || '').trim() || 'قسط کھاتہ',
            phone: (params.shopPhone || '').trim(),
            createdAt: nowISO,
            updatedAt: nowISO,
            deletedAt: null,
          },
        ];

  const primaryBusinessId = businesses[0].id;
  const ledgerEntries: LedgerEntry[] = [];

  // Map sales -> gave_installment entries
  for (const s of params.sales) {
    const startISO = normalizeLocalDateISO(s.startDate || s.createdAt, todayLocal);
    const baseCreated = s.createdAt || `${startISO}T09:00:00.000Z`;
    ledgerEntries.push({
      id: `le_sale_${s.id}`,
      businessId: primaryBusinessId,
      customerId: s.customerId,
      type: 'gave_installment',
      amount: Math.max(0, Math.round(s.installmentPrice || 0)),
      date: startISO,
      note: [s.itemName, s.notes].filter(Boolean).join(' · '),
      advanceAmount: Math.max(0, Math.round(s.advanceAmount || 0)),
      monthlyInstallmentSnapshot: Math.max(0, Math.round(s.monthlyAmount || 0)),
      createdAt: baseCreated,
      updatedAt: baseCreated,
      deletedAt: null,
    });
  }

  // Map payments -> got entries
  for (const p of params.payments) {
    const payDate = normalizeLocalDateISO(p.date || p.createdAt, todayLocal);
    // Ensure advance payment sorts slightly after its sale entry on the same timestamp
    let created = p.createdAt || `${payDate}T10:00:00.000Z`;
    if (p.isAdvance) {
      const t = new Date(created).getTime();
      if (!Number.isNaN(t)) {
        created = new Date(t + 1000).toISOString();
      }
    }
    ledgerEntries.push({
      id: `le_pay_${p.id}`,
      businessId: primaryBusinessId,
      customerId: p.customerId,
      type: 'got',
      amount: Math.max(0, Math.round(p.amount || 0)),
      date: payDate,
      method: p.method || 'cash',
      note: p.note || undefined,
      isAdvance: Boolean(p.isAdvance),
      linkedEntryId: p.isAdvance && p.saleId ? `le_sale_${p.saleId}` : undefined,
      receiptNo: p.receiptNo || undefined,
      createdAt: created,
      updatedAt: created,
      deletedAt: null,
    });
  }

  // Enrich each customer with businessId, monthlyInstallment & nextDueDate
  const customers: Customer[] = params.rawCustomers.map((c) => {
    const custSales = params.sales.filter((s) => s.customerId === c.id);
    const activeSales = custSales.filter((s) => s.status === 'active');
    const latestSale = (activeSales.length > 0 ? activeSales : custSales).sort((a, b) =>
      (b.createdAt || b.startDate).localeCompare(a.createdAt || a.startDate)
    )[0];

    const unpaidInsts = params.installments
      .filter((i) => i.customerId === c.id && i.status !== 'paid' && i.amountDue > i.amountPaid)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const earliestDue = unpaidInsts[0]?.dueDate;
    const derivedMonthly =
      c.monthlyInstallment ||
      (activeSales.length > 0
        ? activeSales.reduce((sum, s) => sum + (s.monthlyAmount || 0), 0)
        : latestSale?.monthlyAmount || undefined);

    return {
      ...c,
      businessId: c.businessId || primaryBusinessId,
      monthlyInstallment: derivedMonthly && derivedMonthly > 0 ? Math.round(derivedMonthly) : undefined,
      nextDueDate: c.nextDueDate || earliestDue || undefined,
      updatedAt: c.updatedAt || c.createdAt || nowISO,
      deletedAt: c.deletedAt === undefined ? null : c.deletedAt,
    };
  });

  return {
    businesses: businesses.map((b) => normalizeSyncFields(b, nowISO)),
    customers,
    ledgerEntries,
    primaryBusinessId,
  };
}

export async function getStoredDbVersion(): Promise<number> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readonly');
  const rec = await reqToPromise<{ key: string; value: number } | undefined>(
    tx.objectStore('meta').get('db_version')
  );
  return typeof rec?.value === 'number' ? rec.value : 0;
}

export async function getPreMigrationSnapshot(): Promise<PreMigrationSnapshot | null> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readonly');
  const rec = await reqToPromise<{ key: string; value: PreMigrationSnapshot } | undefined>(
    tx.objectStore('meta').get('pre_migration_snapshot')
  );
  return rec?.value || null;
}

export async function getAllData(): Promise<AppDataSnapshot> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
      'stockItems',
      'walletAccounts',
      'walletCategories',
      'walletEntries',
      'sales',
      'installments',
      'payments',
      'meta',
    ],
    'readonly'
  );

  const [
    businesses,
    rawCustomers,
    ledgerEntries,
    suppliers,
    supplierEntries,
    stockItems,
    walletAccounts,
    walletCategories,
    walletEntries,
    legacySales,
    legacyInsts,
    legacyPayments,
    settingsRecord,
    dbVersionRecord,
    deviceIdRecord,
  ] = await Promise.all([
    reqToPromise<Business[]>(tx.objectStore('businesses').getAll()),
    reqToPromise<Array<Omit<Customer, 'businessId'> & { businessId?: string }>>(
      tx.objectStore('customers').getAll()
    ),
    reqToPromise<LedgerEntry[]>(tx.objectStore('ledgerEntries').getAll()),
    reqToPromise<Supplier[]>(tx.objectStore('suppliers').getAll()),
    reqToPromise<SupplierEntry[]>(tx.objectStore('supplierEntries').getAll()),
    reqToPromise<StockItem[]>(tx.objectStore('stockItems').getAll()),
    reqToPromise<WalletAccount[]>(tx.objectStore('walletAccounts').getAll()),
    reqToPromise<WalletCategory[]>(tx.objectStore('walletCategories').getAll()),
    reqToPromise<WalletEntry[]>(tx.objectStore('walletEntries').getAll()),
    reqToPromise<LegacySale[]>(tx.objectStore('sales').getAll()),
    reqToPromise<LegacyInstallment[]>(tx.objectStore('installments').getAll()),
    reqToPromise<LegacyPayment[]>(tx.objectStore('payments').getAll()),
    reqToPromise<{ key: string; value: AppSettings } | undefined>(
      tx.objectStore('meta').get('settings')
    ),
    reqToPromise<{ key: string; value: number } | undefined>(
      tx.objectStore('meta').get('db_version')
    ),
    reqToPromise<{ key: string; value: string } | undefined>(
      tx.objectStore('meta').get('device_id')
    ),
  ]);

  const nowISO = new Date().toISOString();
  const storedDeviceId = normalizeDeviceId(deviceIdRecord?.value);
  const localDeviceId =
    storedDeviceId ||
    normalizeDeviceId(settingsRecord?.value?.deviceId) ||
    generateDeviceId();

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsRecord?.value || {}),
    updatedAt: settingsRecord?.value?.updatedAt || nowISO,
    deletedAt: settingsRecord?.value?.deletedAt === undefined ? null : settingsRecord.value.deletedAt,
  };

  const storedDbVersion =
    typeof dbVersionRecord?.value === 'number' ? dbVersionRecord.value : 0;

  const hasLegacyData =
    (legacySales && legacySales.length > 0) ||
    (legacyPayments && legacyPayments.length > 0) ||
    (rawCustomers && rawCustomers.length > 0);

  const hasAnyExistingRecords =
    (businesses && businesses.length > 0) ||
    hasLegacyData ||
    (ledgerEntries && ledgerEntries.length > 0) ||
    (suppliers && suppliers.length > 0) ||
    (supplierEntries && supplierEntries.length > 0) ||
    (stockItems && stockItems.length > 0) ||
    (walletAccounts && walletAccounts.length > 0) ||
    (walletEntries && walletEntries.length > 0);

  const needsLegacyV2Migration =
    (businesses.length === 0 && (hasLegacyData || settings.onboardingCompleted)) ||
    (!settings.migratedToLedgerV2 &&
      ledgerEntries.length === 0 &&
      (legacySales.length > 0 || legacyPayments.length > 0)) ||
    rawCustomers.some((c) => !c.businessId);

  const needsVersionUpgrade = storedDbVersion < CURRENT_DB_DATA_VERSION;

  if (needsLegacyV2Migration || needsVersionUpgrade) {
    // 1. Save a full copy of existing data BEFORE running any migration
    //    and keep it safely in IndexedDB until the migration succeeds.
    if (hasAnyExistingRecords) {
      const snapshotPayload: PreMigrationSnapshot = {
        fromVersion: storedDbVersion,
        toVersion: CURRENT_DB_DATA_VERSION,
        createdAt: nowISO,
        data: {
          businesses: businesses || [],
          customers: rawCustomers || [],
          ledgerEntries: ledgerEntries || [],
          suppliers: suppliers || [],
          supplierEntries: supplierEntries || [],
          stockItems: stockItems || [],
          walletAccounts: walletAccounts || [],
          walletCategories: walletCategories || [],
          walletEntries: walletEntries || [],
          legacySales: legacySales || [],
          legacyInsts: legacyInsts || [],
          legacyPayments: legacyPayments || [],
          settings,
        },
      };
      const snapTx = db.transaction(['meta'], 'readwrite');
      snapTx
        .objectStore('meta')
        .put({ key: 'pre_migration_snapshot', value: snapshotPayload });
      await txDone(snapTx);
    }

    // 2. Non-destructive sequential migrations (never delete existing records)
    let nextBusinesses: Business[] = [...(businesses || [])];
    let nextCustomers: Customer[] = (rawCustomers as Customer[]) || [];
    let nextLedgerEntries: LedgerEntry[] = [...(ledgerEntries || [])];
    let nextSuppliers: Supplier[] = [...(suppliers || [])];
    let nextSupplierEntries: SupplierEntry[] = [...(supplierEntries || [])];
    let nextSettings: AppSettings = { ...settings };

    if (needsLegacyV2Migration) {
      const migrated = migrateLegacyV1Data({
        rawCustomers: rawCustomers || [],
        sales: ledgerEntries.length === 0 ? legacySales || [] : [],
        installments: legacyInsts || [],
        payments: ledgerEntries.length === 0 ? legacyPayments || [] : [],
        shopName: settings.shopName,
        shopPhone: settings.shopPhone,
        existingBusinesses: businesses,
      });

      nextBusinesses = migrated.businesses;
      nextCustomers = migrated.customers;
      nextLedgerEntries =
        ledgerEntries.length > 0
          ? ledgerEntries.map((e) => ({
              ...e,
              businessId: e.businessId || migrated.primaryBusinessId,
            }))
          : migrated.ledgerEntries;

      nextSettings = {
        ...nextSettings,
        activeBusinessId:
          nextSettings.activeBusinessId &&
          migrated.businesses.some((b) => b.id === nextSettings.activeBusinessId && !b.deletedAt)
            ? nextSettings.activeBusinessId
            : migrated.primaryBusinessId,
        shopName: migrated.businesses[0].name,
        shopPhone: migrated.businesses[0].phone,
        onboardingCompleted: true,
        migratedToLedgerV2: true,
      };
    }

    // Ensure consistent businessId references without dropping any record
    const activeBizList = nextBusinesses.filter((b) => !b.deletedAt);
    const fallbackBizId = activeBizList[0]?.id || nextBusinesses[0]?.id;
    if (fallbackBizId) {
      nextCustomers = nextCustomers.map((c) =>
        c.businessId ? c : { ...c, businessId: fallbackBizId }
      );
      nextLedgerEntries = nextLedgerEntries.map((e) =>
        e.businessId ? e : { ...e, businessId: fallbackBizId }
      );
      nextSuppliers = nextSuppliers.map((s) =>
        s.businessId ? s : { ...s, businessId: fallbackBizId }
      );
      nextSupplierEntries = nextSupplierEntries.map((se) =>
        se.businessId ? se : { ...se, businessId: fallbackBizId }
      );
      if (
        !nextSettings.activeBusinessId ||
        !activeBizList.some((b) => b.id === nextSettings.activeBusinessId)
      ) {
        nextSettings.activeBusinessId = activeBizList[0]?.id || fallbackBizId;
      }
    }

    // 2b. Migrate existing wallet entries with defaults (never copy old ledger entries)
    const nextWalletCategories: WalletCategory[] = [...(walletCategories || [])];
    const existingCatMap = new Map(nextWalletCategories.map((c) => [c.id, c]));
    for (const defCat of DEFAULT_WALLET_CATEGORIES) {
      if (defCat.isSystem) {
        const existing = existingCatMap.get(defCat.id);
        if (!existing || !existing.isSystem) {
          const updatedCat: WalletCategory = {
            ...defCat,
            updatedAt: existing?.updatedAt || nowISO,
            deletedAt: existing?.deletedAt ?? null,
          };
          if (existing) {
            const idx = nextWalletCategories.findIndex((c) => c.id === defCat.id);
            if (idx >= 0) nextWalletCategories[idx] = updatedCat;
          } else {
            nextWalletCategories.push(updatedCat);
          }
        }
      }
    }

    // 2c. Backfill updatedAt (from createdAt or nowISO) and deletedAt: null on all active data records
    nextBusinesses = nextBusinesses.map((b) => normalizeSyncFields(b, nowISO));
    nextCustomers = nextCustomers.map((c) => normalizeSyncFields(c, nowISO));
    nextLedgerEntries = nextLedgerEntries.map((e) => normalizeSyncFields(e, nowISO));
    nextSuppliers = nextSuppliers.map((s) => normalizeSyncFields(s, nowISO));
    nextSupplierEntries = nextSupplierEntries.map((se) => normalizeSyncFields(se, nowISO));
    const nextWalletAccounts: WalletAccount[] = (walletAccounts || []).map((wa) =>
      normalizeSyncFields(wa, nowISO)
    );
    const normalizedWalletCategories: WalletCategory[] = nextWalletCategories.map((wc) =>
      normalizeSyncFields(wc, nowISO)
    );
    const nextWalletEntries: WalletEntry[] = (walletEntries || []).map((we) =>
      normalizeSyncFields(
        {
          ...we,
          source: we.source === 'business' ? 'business' : 'manual',
        },
        nowISO
      )
    );

    if (nextSettings.walletLinkBusiness === undefined) {
      nextSettings.walletLinkBusiness = true;
    }
    const devSeqMap = sanitizeDeviceReceiptSeqs(nextSettings.deviceReceiptSeqs);
    const maxEntrySeqForDevice = getMaxSeqFromEntriesForDevice(
      nextLedgerEntries,
      localDeviceId
    );
    const hasExistingSeqForDevice = devSeqMap[localDeviceId] !== undefined;
    const isSingleDeviceUpgrade = Object.keys(devSeqMap).length === 0;
    const initialDeviceSeq = Math.max(
      1,
      hasExistingSeqForDevice
        ? devSeqMap[localDeviceId]
        : isSingleDeviceUpgrade
          ? nextSettings.nextReceiptSeq || 1
          : 1,
      maxEntrySeqForDevice > 0 ? maxEntrySeqForDevice + 1 : 1
    );
    devSeqMap[localDeviceId] = initialDeviceSeq;
    nextSettings = normalizeSyncFields(
      {
        ...nextSettings,
        deviceId: localDeviceId,
        deviceReceiptSeqs: devSeqMap,
        nextReceiptSeq: initialDeviceSeq,
      },
      nowISO
    );

    // 3. Commit upgraded records + new dbVersion atomically
    const writeTx = db.transaction(
      [
        'businesses',
        'customers',
        'ledgerEntries',
        'suppliers',
        'supplierEntries',
        'stockItems',
        'walletAccounts',
        'walletCategories',
        'walletEntries',
        'meta',
      ],
      'readwrite'
    );
    const bizStore = writeTx.objectStore('businesses');
    const custStore = writeTx.objectStore('customers');
    const entryStore = writeTx.objectStore('ledgerEntries');
    const supStore = writeTx.objectStore('suppliers');
    const supEntryStore = writeTx.objectStore('supplierEntries');
    const stockStore = writeTx.objectStore('stockItems');
    const wAccStore = writeTx.objectStore('walletAccounts');
    const wCatStore = writeTx.objectStore('walletCategories');
    const wEntryStore = writeTx.objectStore('walletEntries');
    const metaStore = writeTx.objectStore('meta');

    for (const b of nextBusinesses) bizStore.put(b);
    for (const c of nextCustomers) custStore.put(c);
    for (const e of nextLedgerEntries) entryStore.put(e);
    for (const s of nextSuppliers) supStore.put(s);
    for (const se of nextSupplierEntries) supEntryStore.put(se);
    const nextStockItems: StockItem[] = (stockItems || []).map((itm) =>
      normalizeSyncFields(itm, nowISO)
    );
    for (const itm of nextStockItems) stockStore.put(itm);
    for (const wa of nextWalletAccounts) wAccStore.put(wa);
    for (const wc of normalizedWalletCategories) wCatStore.put(wc);
    for (const we of nextWalletEntries) wEntryStore.put(we);

    metaStore.put({ key: 'device_id', value: localDeviceId });
    metaStore.put({ key: 'settings', value: nextSettings });
    metaStore.put({ key: 'db_version', value: CURRENT_DB_DATA_VERSION });
    await txDone(writeTx);

    // 4. Only clear the pre-migration copy AFTER the migration transaction succeeded
    if (hasAnyExistingRecords) {
      try {
        const cleanTx = db.transaction(['meta'], 'readwrite');
        cleanTx.objectStore('meta').delete('pre_migration_snapshot');
        await txDone(cleanTx);
      } catch {
        // Non-fatal: leaving snapshot intact never harms user data
      }
    }

    return {
      businesses: nextBusinesses,
      customers: nextCustomers,
      ledgerEntries: nextLedgerEntries,
      suppliers: nextSuppliers,
      supplierEntries: nextSupplierEntries,
      stockItems: nextStockItems,
      walletAccounts: nextWalletAccounts,
      walletCategories: normalizedWalletCategories,
      walletEntries: nextWalletEntries,
      settings: nextSettings,
    };
  }

  const normalizedBusinesses = (businesses || []).map((b) => normalizeSyncFields(b, nowISO));
  const activeBusinesses = normalizedBusinesses.filter((b) => !b.deletedAt);

  // Ensure activeBusinessId points to an existing non-deleted business if active businesses exist
  if (
    activeBusinesses.length > 0 &&
    (!settings.activeBusinessId ||
      !activeBusinesses.some((b) => b.id === settings.activeBusinessId))
  ) {
    settings.activeBusinessId = activeBusinesses[0].id;
  }

  const seqMap = sanitizeDeviceReceiptSeqs(settings.deviceReceiptSeqs);
  const currentDeviceSeq = Math.max(1, seqMap[localDeviceId] ?? settings.nextReceiptSeq ?? 1);
  const needsDeviceMetaWrite =
    !storedDeviceId ||
    settings.deviceId !== localDeviceId ||
    seqMap[localDeviceId] !== currentDeviceSeq ||
    settings.nextReceiptSeq !== currentDeviceSeq;

  if (needsDeviceMetaWrite) {
    seqMap[localDeviceId] = currentDeviceSeq;
    settings.deviceId = localDeviceId;
    settings.deviceReceiptSeqs = seqMap;
    settings.nextReceiptSeq = currentDeviceSeq;
    const devTx = db.transaction(['meta'], 'readwrite');
    const metaStore = devTx.objectStore('meta');
    metaStore.put({ key: 'device_id', value: localDeviceId });
    metaStore.put({ key: 'settings', value: settings });
    await txDone(devTx);
  }

  return {
    businesses: normalizedBusinesses,
    customers: ((rawCustomers as Customer[]) || []).map((c) => normalizeSyncFields(c, nowISO)),
    ledgerEntries: (ledgerEntries || []).map((e) => normalizeSyncFields(e, nowISO)),
    suppliers: (suppliers || []).map((s) => normalizeSyncFields(s, nowISO)),
    supplierEntries: (supplierEntries || []).map((se) => normalizeSyncFields(se, nowISO)),
    stockItems: (stockItems || []).map((itm) => normalizeSyncFields(itm, nowISO)),
    walletAccounts: (walletAccounts || []).map((wa) => normalizeSyncFields(wa, nowISO)),
    walletCategories: (walletCategories || []).map((wc) => normalizeSyncFields(wc, nowISO)),
    walletEntries: (walletEntries || []).map((we) =>
      normalizeSyncFields(
        {
          ...we,
          source: we.source === 'business' ? 'business' : 'manual',
        },
        nowISO
      )
    ),
    settings,
  };
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  const metaStore = tx.objectStore('meta');
  const localDeviceId = await ensureLocalDeviceIdInTx(metaStore, settings.deviceId);
  const seqMap = sanitizeDeviceReceiptSeqs(settings.deviceReceiptSeqs);
  const currentSeq = Math.max(1, seqMap[localDeviceId] ?? settings.nextReceiptSeq ?? 1);
  seqMap[localDeviceId] = currentSeq;
  const nextSettings: AppSettings = {
    ...settings,
    deviceId: localDeviceId,
    deviceReceiptSeqs: seqMap,
    nextReceiptSeq: currentSeq,
    updatedAt: new Date().toISOString(),
    deletedAt: settings.deletedAt === undefined ? null : settings.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });
  await txDone(tx);
  return nextSettings;
}

export async function saveBusiness(
  business: Business,
  makeActive = false
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['businesses', 'meta'], 'readwrite');
  const savedBiz: Business = {
    ...business,
    updatedAt: business.updatedAt || nowISO,
    deletedAt: business.deletedAt === undefined ? null : business.deletedAt,
  };
  tx.objectStore('businesses').put(savedBiz);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const isActive = makeActive || !cur.activeBusinessId || cur.activeBusinessId === savedBiz.id;
  const nextSettings: AppSettings = {
    ...cur,
    activeBusinessId: isActive ? savedBiz.id : cur.activeBusinessId,
    shopName: isActive ? savedBiz.name : cur.shopName,
    shopPhone: isActive ? savedBiz.phone : cur.shopPhone,
    onboardingCompleted: true,
    migratedToLedgerV2: true,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

/**
 * Internal helper: ensures default wallet account & system categories exist
 * inside an active readwrite transaction and returns a valid target accountId.
 */
async function ensureWalletInfraInTx(
  tx: IDBTransaction,
  preferredAccountId?: string | null
): Promise<string> {
  const nowISO = new Date().toISOString();
  const accStore = tx.objectStore('walletAccounts');
  const catStore = tx.objectStore('walletCategories');
  const [accounts, categories] = await Promise.all([
    reqToPromise<WalletAccount[]>(accStore.getAll()),
    reqToPromise<WalletCategory[]>(catStore.getAll()),
  ]);

  const list = (accounts || []).filter((a) => !a.deletedAt);
  if (list.length === 0) {
    const existingDefault = (accounts || []).find(
      (a) => a.id === DEFAULT_WALLET_ACCOUNT_ID
    );
    const defAcc: WalletAccount = existingDefault
      ? {
          ...existingDefault,
          name: 'Cash in hand',
          type: 'cash',
          updatedAt: nowISO,
          deletedAt: null,
        }
      : {
          id: generateId('wa'),
          name: 'Cash in hand',
          type: 'cash',
          openingBalance: 0,
          createdAt: nowISO,
          updatedAt: nowISO,
          deletedAt: null,
        };
    accStore.put(defAcc);
    list.push(defAcc);
  }

  const existingCatIds = new Set((categories || []).map((c) => c.id));
  for (const defCat of DEFAULT_WALLET_CATEGORIES) {
    if (!existingCatIds.has(defCat.id)) {
      catStore.put({ ...defCat, updatedAt: nowISO, deletedAt: null });
    }
  }

  if (preferredAccountId && list.some((a) => a.id === preferredAccountId)) {
    return preferredAccountId;
  }
  return list[0].id;
}

/**
 * Internal helper: finds all wallet entries matching a linked business record.
 */
async function findLinkedWalletEntriesInTx(
  tx: IDBTransaction,
  linkedType: WalletLinkedType,
  linkedId: string
): Promise<WalletEntry[]> {
  const store = tx.objectStore('walletEntries');
  if (store.indexNames.contains('by_linked')) {
    return reqToPromise<WalletEntry[]>(
      store.index('by_linked').getAll([linkedType, linkedId])
    );
  }
  const all = await reqToPromise<WalletEntry[]>(store.getAll());
  return (all || []).filter(
    (e) => e.linkedType === linkedType && e.linkedId === linkedId
  );
}

/**
 * Internal helper: soft-deletes every active wallet entry linked to (linkedType, linkedId).
 */
async function deleteLinkedWalletEntriesInTx(
  tx: IDBTransaction,
  linkedType: WalletLinkedType,
  linkedId: string,
  deletedAtISO: string
): Promise<void> {
  const store = tx.objectStore('walletEntries');
  const matches = await findLinkedWalletEntriesInTx(tx, linkedType, linkedId);
  for (const m of matches) {
    if (!m.deletedAt) {
      store.put({
        ...m,
        updatedAt: deletedAtISO,
        deletedAt: deletedAtISO,
      });
    }
  }
}

/**
 * Internal helper: upserts at most ONE wallet entry for (linkedType, linkedId).
 * Never creates duplicates; soft-deletes any extras if present.
 */
async function upsertLinkedWalletEntryInTx(
  tx: IDBTransaction,
  params: {
    linkedType: WalletLinkedType;
    linkedId: string;
    businessId: string;
    kind: 'in' | 'out';
    categoryId: string;
    amount: number;
    date: string;
    note: string;
    accountId: string;
    createdAt: string;
    updatedAt: string;
    preserveExistingAccount?: boolean;
  }
): Promise<void> {
  const store = tx.objectStore('walletEntries');
  const matches = await findLinkedWalletEntriesInTx(
    tx,
    params.linkedType,
    params.linkedId
  );

  const safeAmount = Math.max(0, Math.round(params.amount || 0));
  if (safeAmount <= 0) {
    for (const m of matches) {
      if (!m.deletedAt) {
        store.put({
          ...m,
          updatedAt: params.updatedAt,
          deletedAt: params.updatedAt,
        });
      }
    }
    return;
  }

  const existing = matches.find((m) => !m.deletedAt) || matches[0];
  // Soft-delete any accidental duplicates
  for (const m of matches) {
    if (existing && m.id !== existing.id && !m.deletedAt) {
      store.put({
        ...m,
        updatedAt: params.updatedAt,
        deletedAt: params.updatedAt,
      });
    }
  }

  const nextEntry: WalletEntry = {
    id: existing?.id || `we_link_${params.linkedType}_${params.linkedId}`,
    kind: params.kind,
    accountId:
      params.preserveExistingAccount && existing?.accountId
        ? existing.accountId
        : params.accountId,
    amount: safeAmount,
    categoryId: params.categoryId,
    note: params.note.trim() || undefined,
    date: normalizeLocalDateISO(params.date),
    createdAt: existing?.createdAt || params.createdAt,
    updatedAt: params.updatedAt,
    deletedAt: null,
    ...(existing?.restoredAt ? { restoredAt: existing.restoredAt } : {}),
    source: 'business',
    linkedType: params.linkedType,
    linkedId: params.linkedId,
    businessId: params.businessId,
  };
  store.put(nextEntry);
}

function buildLinkedWalletNote(partyName: string, entryNote?: string): string {
  const p = partyName.trim();
  const n = (entryNote || '').trim();
  if (p && n) return `${p} — ${n}`;
  return p || n;
}

export async function deleteBusinessCascade(
  businessId: string,
  fallbackBusiness: Business | null
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
      'stockItems',
      'walletEntries',
      'meta',
    ],
    'readwrite'
  );

  const bizStore = tx.objectStore('businesses');
  const existingBiz = await reqToPromise<Business | undefined>(bizStore.get(businessId));
  if (existingBiz && !existingBiz.deletedAt) {
    bizStore.put({ ...existingBiz, updatedAt: nowISO, deletedAt: nowISO });
  }

  const customers = await reqToPromise<Customer[]>(
    tx.objectStore('customers').index('by_business').getAll(businessId)
  );
  const custStore = tx.objectStore('customers');
  for (const c of customers) {
    if (!c.deletedAt) {
      custStore.put({ ...c, updatedAt: nowISO, deletedAt: nowISO });
    }
  }

  const entries = await reqToPromise<LedgerEntry[]>(
    tx.objectStore('ledgerEntries').index('by_business').getAll(businessId)
  );
  const entryStore = tx.objectStore('ledgerEntries');
  for (const e of entries) {
    if (!e.deletedAt) {
      entryStore.put({ ...e, updatedAt: nowISO, deletedAt: nowISO });
    }
    await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', e.id, nowISO);
  }

  const suppliers = await reqToPromise<Supplier[]>(
    tx.objectStore('suppliers').index('by_business').getAll(businessId)
  );
  const supStore = tx.objectStore('suppliers');
  for (const s of suppliers) {
    if (!s.deletedAt) {
      supStore.put({ ...s, updatedAt: nowISO, deletedAt: nowISO });
    }
  }

  const supEntries = await reqToPromise<SupplierEntry[]>(
    tx.objectStore('supplierEntries').index('by_business').getAll(businessId)
  );
  const supEntryStore = tx.objectStore('supplierEntries');
  for (const se of supEntries) {
    if (!se.deletedAt) {
      supEntryStore.put({ ...se, updatedAt: nowISO, deletedAt: nowISO });
    }
    await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', se.id, nowISO);
    await deleteLinkedWalletEntriesInTx(tx, 'purchase', se.id, nowISO);
  }

  const stockStore = tx.objectStore('stockItems');
  const stockItems = stockStore.indexNames.contains('by_business')
    ? await reqToPromise<StockItem[]>(stockStore.index('by_business').getAll(businessId))
    : (await reqToPromise<StockItem[]>(stockStore.getAll())).filter((s) => s.businessId === businessId);
  for (const st of stockItems) {
    if (!st.deletedAt) {
      stockStore.put({ ...st, updatedAt: nowISO, deletedAt: nowISO });
    }
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    activeBusinessId: fallbackBusiness?.id,
    shopName: fallbackBusiness?.name || DEFAULT_SETTINGS.shopName,
    shopPhone: fallbackBusiness?.phone || '',
    onboardingCompleted: Boolean(fallbackBusiness),
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function saveCustomer(
  customer: Customer,
  incrementBackupCounter: boolean
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['customers', 'meta'], 'readwrite');
  const savedCustomer: Customer = {
    ...customer,
    updatedAt: customer.updatedAt || nowISO,
    deletedAt: customer.deletedAt === undefined ? null : customer.deletedAt,
  };
  tx.objectStore('customers').put(savedCustomer);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

/**
 * Atomically persists an installment plan / due-date edit (updating the customer
 * and optionally the target sale ledger entry) without touching any Wallet store.
 */
export async function saveCustomerPlanUpdate(
  customer: Customer,
  updatedEntry?: LedgerEntry
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['customers', 'ledgerEntries', 'meta'], 'readwrite');

  const savedCustomer: Customer = {
    ...customer,
    updatedAt: customer.updatedAt || nowISO,
    deletedAt: customer.deletedAt === undefined ? null : customer.deletedAt,
  };
  tx.objectStore('customers').put(savedCustomer);

  if (updatedEntry) {
    const savedEntry: LedgerEntry = {
      ...updatedEntry,
      updatedAt: updatedEntry.updatedAt || nowISO,
      deletedAt: updatedEntry.deletedAt === undefined ? null : updatedEntry.deletedAt,
    };
    tx.objectStore('ledgerEntries').put(savedEntry);
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteCustomerCascade(customerId: string): Promise<void> {
  if (isCashCustomerId(customerId)) {
    return;
  }
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['customers', 'ledgerEntries', 'walletEntries'], 'readwrite');

  const custStore = tx.objectStore('customers');
  const existingCustomer = await reqToPromise<Customer | undefined>(custStore.get(customerId));
  if (existingCustomer && !existingCustomer.deletedAt) {
    custStore.put({ ...existingCustomer, updatedAt: nowISO, deletedAt: nowISO });
  }

  const entries = await reqToPromise<LedgerEntry[]>(
    tx.objectStore('ledgerEntries').index('by_customer').getAll(customerId)
  );
  const entryStore = tx.objectStore('ledgerEntries');
  for (const e of entries) {
    if (!e.deletedAt) {
      entryStore.put({ ...e, updatedAt: nowISO, deletedAt: nowISO });
    }
    await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', e.id, nowISO);
  }

  await txDone(tx);
}

/**
 * Atomically saves one or more ledger entries (e.g., an installment sale + its advance payment,
 * a cash sale, or a received payment), updates the customer's plan & receipt sequence,
 * and creates linked Wallet entries for cash received in the SAME IndexedDB transaction.
 */
export async function saveLedgerEntriesTransaction(params: {
  entries: LedgerEntry[];
  updatedCustomer: Customer;
  receiptCountDelta: number;
  walletSync?: {
    enabled: boolean;
    accountId: string | null;
    customerName: string;
  };
}): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    [
      'ledgerEntries',
      'customers',
      'walletAccounts',
      'walletCategories',
      'walletEntries',
      'meta',
    ],
    'readwrite'
  );

  const entryStore = tx.objectStore('ledgerEntries');
  for (const entry of params.entries) {
    entryStore.put({
      ...entry,
      updatedAt: entry.updatedAt || nowISO,
      deletedAt: entry.deletedAt === undefined ? null : entry.deletedAt,
    });
  }
  tx.objectStore('customers').put({
    ...params.updatedCustomer,
    updatedAt: params.updatedCustomer.updatedAt || nowISO,
    deletedAt:
      params.updatedCustomer.deletedAt === undefined ? null : params.updatedCustomer.deletedAt,
  });

  // Sync actual money received (I GOT, cash sale, or advance > 0) into Wallet atomically
  if (params.walletSync?.enabled && params.walletSync.accountId) {
    const cashEntries = params.entries.filter(
      (e) => !e.deletedAt && (e.type === 'got' || e.type === 'gave_cash') && e.amount > 0
    );
    if (cashEntries.length > 0) {
      const targetAccountId = await ensureWalletInfraInTx(
        tx,
        params.walletSync.accountId
      );
      for (const ce of cashEntries) {
        await upsertLinkedWalletEntryInTx(tx, {
          linkedType: 'ledgerEntry',
          linkedId: ce.id,
          businessId: ce.businessId,
          kind: 'in',
          categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
          amount: ce.amount,
          date: ce.date,
          note: buildLinkedWalletNote(params.walletSync.customerName, ce.note),
          accountId: targetAccountId,
          createdAt: ce.createdAt,
          updatedAt: ce.updatedAt || nowISO,
        });
      }
    }
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const localDeviceId = await ensureLocalDeviceIdInTx(metaStore, cur.deviceId);
  const seqMap = sanitizeDeviceReceiptSeqs(cur.deviceReceiptSeqs);
  const baseSeq = Math.max(1, seqMap[localDeviceId] ?? cur.nextReceiptSeq ?? 1);
  const nextSeq = baseSeq + Math.max(0, Math.round(params.receiptCountDelta || 0));
  seqMap[localDeviceId] = nextSeq;
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
    deviceId: localDeviceId,
    deviceReceiptSeqs: seqMap,
    nextReceiptSeq: nextSeq,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteLedgerEntry(entryIds: string[]): Promise<void> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['ledgerEntries', 'walletEntries'], 'readwrite');
  const store = tx.objectStore('ledgerEntries');
  for (const id of entryIds) {
    const existing = await reqToPromise<LedgerEntry | undefined>(store.get(id));
    if (existing && !existing.deletedAt) {
      store.put({ ...existing, updatedAt: nowISO, deletedAt: nowISO });
    }
    await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', id, nowISO);
  }
  await txDone(tx);
}

export async function updateLedgerEntry(
  entry: LedgerEntry,
  walletSync?: {
    linkEnabled: boolean;
    defaultAccountId?: string;
    customerName: string;
  }
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    ['ledgerEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'],
    'readwrite'
  );
  const savedEntry: LedgerEntry = {
    ...entry,
    updatedAt: nowISO,
    deletedAt: entry.deletedAt === undefined ? null : entry.deletedAt,
  };
  tx.objectStore('ledgerEntries').put(savedEntry);

  const isCashReceiving =
    !savedEntry.deletedAt &&
    (savedEntry.type === 'got' || savedEntry.type === 'gave_cash') &&
    savedEntry.amount > 0;
  const allLinked = await findLinkedWalletEntriesInTx(tx, 'ledgerEntry', savedEntry.id);
  const existingActiveLinked = allLinked.filter((e) => !e.deletedAt);

  if (existingActiveLinked.length > 0) {
    if (isCashReceiving) {
      const fallbackAccId = await ensureWalletInfraInTx(
        tx,
        existingActiveLinked[0].accountId || walletSync?.defaultAccountId
      );
      await upsertLinkedWalletEntryInTx(tx, {
        linkedType: 'ledgerEntry',
        linkedId: savedEntry.id,
        businessId: savedEntry.businessId,
        kind: 'in',
        categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
        amount: savedEntry.amount,
        date: savedEntry.date,
        note: buildLinkedWalletNote(walletSync?.customerName || '', savedEntry.note),
        accountId: fallbackAccId,
        createdAt: savedEntry.createdAt,
        updatedAt: nowISO,
        preserveExistingAccount: true,
      });
    } else {
      await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', savedEntry.id, nowISO);
    }
  } else if (isCashReceiving && walletSync?.linkEnabled) {
    const targetAccountId = await ensureWalletInfraInTx(tx, walletSync.defaultAccountId);
    await upsertLinkedWalletEntryInTx(tx, {
      linkedType: 'ledgerEntry',
      linkedId: savedEntry.id,
      businessId: savedEntry.businessId,
      kind: 'in',
      categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
      amount: savedEntry.amount,
      date: savedEntry.date,
      note: buildLinkedWalletNote(walletSync.customerName, savedEntry.note),
      accountId: targetAccountId,
      createdAt: savedEntry.createdAt,
      updatedAt: nowISO,
    });
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function updateSaleLedgerEntryTransaction(params: {
  entry: LedgerEntry;
  linkedAdvanceToUpsert?: LedgerEntry;
  linkedAdvanceIdsToDelete?: string[];
  receiptCountDelta?: number;
  walletSync?: {
    linkEnabled: boolean;
    accountId?: string | null;
    defaultAccountId?: string;
    customerName: string;
  };
}): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    ['ledgerEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'],
    'readwrite'
  );
  const entryStore = tx.objectStore('ledgerEntries');

  const isImported = (e: LedgerEntry) =>
    e.source === 'digikhata_import' || e.id.startsWith('le_dk_');

  const savedEntry: LedgerEntry = {
    ...params.entry,
    updatedAt: nowISO,
    deletedAt: params.entry.deletedAt === undefined ? null : params.entry.deletedAt,
  };
  entryStore.put(savedEntry);

  const syncCashWalletForEntry = async (target: LedgerEntry) => {
    const isCashReceiving =
      !target.deletedAt &&
      (target.type === 'got' || target.type === 'gave_cash') &&
      target.amount > 0;
    const allLinked = await findLinkedWalletEntriesInTx(tx, 'ledgerEntry', target.id);
    const existingActiveLinked = allLinked.filter((we) => !we.deletedAt);
    const explicitAccountId =
      params.walletSync &&
      params.walletSync.accountId !== undefined &&
      params.walletSync.accountId !== null
        ? params.walletSync.accountId
        : undefined;

    if (existingActiveLinked.length > 0) {
      if (isCashReceiving) {
        const chosenAccountId = explicitAccountId || existingActiveLinked[0].accountId || params.walletSync?.defaultAccountId;
        const fallbackAccId = await ensureWalletInfraInTx(tx, chosenAccountId);
        await upsertLinkedWalletEntryInTx(tx, {
          linkedType: 'ledgerEntry',
          linkedId: target.id,
          businessId: target.businessId,
          kind: 'in',
          categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
          amount: target.amount,
          date: target.date,
          note: buildLinkedWalletNote(params.walletSync?.customerName || '', target.note),
          accountId: fallbackAccId,
          createdAt: target.createdAt,
          updatedAt: nowISO,
          preserveExistingAccount: !explicitAccountId,
        });
      } else {
        await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', target.id, nowISO);
      }
    } else if (
      isCashReceiving &&
      params.walletSync?.linkEnabled &&
      params.walletSync.accountId !== null &&
      !isImported(target)
    ) {
      const targetAccountId = await ensureWalletInfraInTx(
        tx,
        explicitAccountId || params.walletSync.defaultAccountId
      );
      await upsertLinkedWalletEntryInTx(tx, {
        linkedType: 'ledgerEntry',
        linkedId: target.id,
        businessId: target.businessId,
        kind: 'in',
        categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
        amount: target.amount,
        date: target.date,
        note: buildLinkedWalletNote(params.walletSync.customerName, target.note),
        accountId: targetAccountId,
        createdAt: target.createdAt,
        updatedAt: nowISO,
      });
    }
  };

  await syncCashWalletForEntry(savedEntry);

  if (params.linkedAdvanceToUpsert) {
    const savedAdv: LedgerEntry = {
      ...params.linkedAdvanceToUpsert,
      updatedAt: nowISO,
      deletedAt:
        params.linkedAdvanceToUpsert.deletedAt === undefined
          ? null
          : params.linkedAdvanceToUpsert.deletedAt,
    };
    entryStore.put(savedAdv);
    await syncCashWalletForEntry(savedAdv);
  }

  if (params.linkedAdvanceIdsToDelete && params.linkedAdvanceIdsToDelete.length > 0) {
    for (const delId of params.linkedAdvanceIdsToDelete) {
      const existingAdv = await reqToPromise<LedgerEntry | undefined>(entryStore.get(delId));
      if (existingAdv && !existingAdv.deletedAt) {
        entryStore.put({ ...existingAdv, updatedAt: nowISO, deletedAt: nowISO });
      }
      await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', delId, nowISO);
    }
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const delta = Math.max(0, Math.round(params.receiptCountDelta || 0));
  const localDeviceId = await ensureLocalDeviceIdInTx(metaStore, cur.deviceId);
  const seqMap = sanitizeDeviceReceiptSeqs(cur.deviceReceiptSeqs);
  const baseSeq = Math.max(1, seqMap[localDeviceId] ?? cur.nextReceiptSeq ?? 1);
  const nextSeq = baseSeq + delta;
  seqMap[localDeviceId] = nextSeq;
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
    deviceId: localDeviceId,
    deviceReceiptSeqs: seqMap,
    nextReceiptSeq: nextSeq,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function saveSupplier(
  supplier: Supplier,
  incrementBackupCounter: boolean
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['suppliers', 'meta'], 'readwrite');
  const savedSupplier: Supplier = {
    ...supplier,
    updatedAt: supplier.updatedAt || nowISO,
    deletedAt: supplier.deletedAt === undefined ? null : supplier.deletedAt,
  };
  tx.objectStore('suppliers').put(savedSupplier);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteSupplierCascade(supplierId: string): Promise<void> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['suppliers', 'supplierEntries', 'walletEntries'], 'readwrite');

  const supStore = tx.objectStore('suppliers');
  const existingSupplier = await reqToPromise<Supplier | undefined>(supStore.get(supplierId));
  if (existingSupplier && !existingSupplier.deletedAt) {
    supStore.put({ ...existingSupplier, updatedAt: nowISO, deletedAt: nowISO });
  }

  const entries = await reqToPromise<SupplierEntry[]>(
    tx.objectStore('supplierEntries').index('by_supplier').getAll(supplierId)
  );
  const supEntryStore = tx.objectStore('supplierEntries');
  for (const e of entries) {
    if (!e.deletedAt) {
      supEntryStore.put({ ...e, updatedAt: nowISO, deletedAt: nowISO });
    }
    await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', e.id, nowISO);
    await deleteLinkedWalletEntriesInTx(tx, 'purchase', e.id, nowISO);
  }

  await txDone(tx);
}

export async function saveStockItem(
  item: StockItem,
  incrementBackupCounter = true
): Promise<StockItem> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['stockItems', 'meta'], 'readwrite');
  const savedItem: StockItem = {
    ...item,
    updatedAt: item.updatedAt || nowISO,
    deletedAt: item.deletedAt === undefined ? null : item.deletedAt,
  };
  tx.objectStore('stockItems').put(savedItem);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return savedItem;
}

export async function deleteStockItem(itemId: string): Promise<void> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['stockItems', 'meta'], 'readwrite');
  const store = tx.objectStore('stockItems');
  const existing = await reqToPromise<StockItem | undefined>(store.get(itemId));
  if (existing && !existing.deletedAt) {
    store.put({
      ...existing,
      updatedAt: nowISO,
      deletedAt: nowISO,
    });
    const metaStore = tx.objectStore('meta');
    const existingSettings = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
      metaStore.get('settings')
    );
    const cur = { ...DEFAULT_SETTINGS, ...(existingSettings?.value || {}) };
    const nextSettings: AppSettings = {
      ...cur,
      entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
      updatedAt: nowISO,
      deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
    };
    metaStore.put({ key: 'settings', value: nextSettings });
  }
  await txDone(tx);
}

export async function saveSupplierEntry(
  entry: SupplierEntry,
  walletSync?: {
    enabled: boolean;
    accountId: string | null;
    supplierName: string;
  },
  stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
  newStockItems?: StockItem[]
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const hasNewStockItems =
    entry.type === 'purchase' &&
    !entry.deletedAt &&
    Array.isArray(newStockItems) &&
    newStockItems.length > 0;
  const hasStockUpdates =
    entry.type === 'purchase' &&
    !entry.deletedAt &&
    Array.isArray(stockPriceUpdates) &&
    stockPriceUpdates.length > 0;
  const stores =
    hasStockUpdates || hasNewStockItems
      ? ['supplierEntries', 'stockItems', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta']
      : ['supplierEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'];
  const tx = db.transaction(stores, 'readwrite');
  const savedEntry: SupplierEntry = {
    ...entry,
    updatedAt: entry.updatedAt || nowISO,
    deletedAt: entry.deletedAt === undefined ? null : entry.deletedAt,
  };
  tx.objectStore('supplierEntries').put(savedEntry);

  if (hasNewStockItems && newStockItems) {
    const stockStore = tx.objectStore('stockItems');
    for (const item of newStockItems) {
      if (!item.id || !item.name?.trim()) continue;
      const existingItem = await reqToPromise<StockItem | undefined>(
        stockStore.get(item.id)
      );
      if (existingItem) continue;
      stockStore.put({
        ...item,
        businessId: savedEntry.businessId,
        name: item.name.trim(),
        openingQty: 0,
        createdAt: item.createdAt || nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      });
    }
  }

  if (hasStockUpdates && stockPriceUpdates) {
    const stockStore = tx.objectStore('stockItems');
    for (const upd of stockPriceUpdates) {
      if (!upd.stockItemId) continue;
      const hasValidPurchase =
        typeof upd.purchasePrice === 'number' &&
        Number.isFinite(upd.purchasePrice) &&
        upd.purchasePrice >= 0;
      const hasValidSale =
        typeof upd.salePrice === 'number' &&
        Number.isFinite(upd.salePrice) &&
        upd.salePrice > 0;
      if (!hasValidPurchase && !hasValidSale) continue;
      const existingItem = await reqToPromise<StockItem | undefined>(
        stockStore.get(upd.stockItemId)
      );
      if (
        existingItem &&
        !existingItem.deletedAt &&
        existingItem.businessId === savedEntry.businessId
      ) {
        const nextItem: StockItem = { ...existingItem };
        let changed = false;
        if (hasValidPurchase && existingItem.purchasePrice !== upd.purchasePrice) {
          nextItem.purchasePrice = upd.purchasePrice;
          changed = true;
        }
        if (hasValidSale && existingItem.salePrice !== upd.salePrice) {
          nextItem.salePrice = upd.salePrice;
          changed = true;
        }
        if (changed) {
          nextItem.updatedAt = nowISO;
          stockStore.put(nextItem);
        }
      }
    }
  }

  // Only actual money paid (supplier payment) creates a Wallet Money Out entry; credit purchases create nothing.
  if (
    !savedEntry.deletedAt &&
    savedEntry.type === 'payment' &&
    savedEntry.amount > 0 &&
    walletSync?.enabled &&
    walletSync.accountId
  ) {
    const targetAccountId = await ensureWalletInfraInTx(tx, walletSync.accountId);
    await upsertLinkedWalletEntryInTx(tx, {
      linkedType: 'supplierPayment',
      linkedId: savedEntry.id,
      businessId: savedEntry.businessId,
      kind: 'out',
      categoryId: WALLET_SYS_CAT_BIZ_PAYMENT,
      amount: savedEntry.amount,
      date: savedEntry.date,
      note: buildLinkedWalletNote(walletSync.supplierName, savedEntry.note),
      accountId: targetAccountId,
      createdAt: savedEntry.createdAt,
      updatedAt: savedEntry.updatedAt,
    });
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function updateSupplierEntry(
  entry: SupplierEntry,
  walletSync?: {
    linkEnabled: boolean;
    defaultAccountId?: string;
    supplierName: string;
  },
  stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
  newStockItems?: StockItem[]
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const hasNewStockItems =
    entry.type === 'purchase' &&
    !entry.deletedAt &&
    Array.isArray(newStockItems) &&
    newStockItems.length > 0;
  const hasStockUpdates =
    entry.type === 'purchase' &&
    !entry.deletedAt &&
    Array.isArray(stockPriceUpdates) &&
    stockPriceUpdates.length > 0;
  const stores =
    hasStockUpdates || hasNewStockItems
      ? ['supplierEntries', 'stockItems', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta']
      : ['supplierEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'];
  const tx = db.transaction(stores, 'readwrite');
  const savedEntry: SupplierEntry = {
    ...entry,
    updatedAt: nowISO,
    deletedAt: entry.deletedAt === undefined ? null : entry.deletedAt,
  };
  tx.objectStore('supplierEntries').put(savedEntry);

  if (hasNewStockItems && newStockItems) {
    const stockStore = tx.objectStore('stockItems');
    for (const item of newStockItems) {
      if (!item.id || !item.name?.trim()) continue;
      const existingItem = await reqToPromise<StockItem | undefined>(
        stockStore.get(item.id)
      );
      if (existingItem) continue;
      stockStore.put({
        ...item,
        businessId: savedEntry.businessId,
        name: item.name.trim(),
        openingQty: 0,
        createdAt: item.createdAt || nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      });
    }
  }

  if (hasStockUpdates && stockPriceUpdates) {
    const stockStore = tx.objectStore('stockItems');
    for (const upd of stockPriceUpdates) {
      if (!upd.stockItemId) continue;
      const hasValidPurchase =
        typeof upd.purchasePrice === 'number' &&
        Number.isFinite(upd.purchasePrice) &&
        upd.purchasePrice >= 0;
      const hasValidSale =
        typeof upd.salePrice === 'number' &&
        Number.isFinite(upd.salePrice) &&
        upd.salePrice > 0;
      if (!hasValidPurchase && !hasValidSale) continue;
      const existingItem = await reqToPromise<StockItem | undefined>(
        stockStore.get(upd.stockItemId)
      );
      if (
        existingItem &&
        !existingItem.deletedAt &&
        existingItem.businessId === savedEntry.businessId
      ) {
        const nextItem: StockItem = { ...existingItem };
        let changed = false;
        if (hasValidPurchase && existingItem.purchasePrice !== upd.purchasePrice) {
          nextItem.purchasePrice = upd.purchasePrice;
          changed = true;
        }
        if (hasValidSale && existingItem.salePrice !== upd.salePrice) {
          nextItem.salePrice = upd.salePrice;
          changed = true;
        }
        if (changed) {
          nextItem.updatedAt = nowISO;
          stockStore.put(nextItem);
        }
      }
    }
  }

  const isPayment = !savedEntry.deletedAt && savedEntry.type === 'payment' && savedEntry.amount > 0;
  const allPaymentLinks = await findLinkedWalletEntriesInTx(
    tx,
    'supplierPayment',
    savedEntry.id
  );
  const existingActivePaymentLinks = allPaymentLinks.filter((e) => !e.deletedAt);

  if (existingActivePaymentLinks.length > 0) {
    if (isPayment) {
      const fallbackAccId = await ensureWalletInfraInTx(
        tx,
        existingActivePaymentLinks[0].accountId || walletSync?.defaultAccountId
      );
      await upsertLinkedWalletEntryInTx(tx, {
        linkedType: 'supplierPayment',
        linkedId: savedEntry.id,
        businessId: savedEntry.businessId,
        kind: 'out',
        categoryId: WALLET_SYS_CAT_BIZ_PAYMENT,
        amount: savedEntry.amount,
        date: savedEntry.date,
        note: buildLinkedWalletNote(walletSync?.supplierName || '', savedEntry.note),
        accountId: fallbackAccId,
        createdAt: savedEntry.createdAt,
        updatedAt: nowISO,
        preserveExistingAccount: true,
      });
    } else {
      await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', savedEntry.id, nowISO);
    }
  } else if (isPayment && walletSync?.linkEnabled) {
    const targetAccountId = await ensureWalletInfraInTx(tx, walletSync.defaultAccountId);
    await upsertLinkedWalletEntryInTx(tx, {
      linkedType: 'supplierPayment',
      linkedId: savedEntry.id,
      businessId: savedEntry.businessId,
      kind: 'out',
      categoryId: WALLET_SYS_CAT_BIZ_PAYMENT,
      amount: savedEntry.amount,
      date: savedEntry.date,
      note: buildLinkedWalletNote(walletSync.supplierName, savedEntry.note),
      accountId: targetAccountId,
      createdAt: savedEntry.createdAt,
      updatedAt: nowISO,
    });
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteSupplierEntry(entryId: string): Promise<void> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['supplierEntries', 'walletEntries'], 'readwrite');
  const supEntryStore = tx.objectStore('supplierEntries');
  const existing = await reqToPromise<SupplierEntry | undefined>(supEntryStore.get(entryId));
  if (existing && !existing.deletedAt) {
    supEntryStore.put({ ...existing, updatedAt: nowISO, deletedAt: nowISO });
  }
  await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', entryId, nowISO);
  await deleteLinkedWalletEntriesInTx(tx, 'purchase', entryId, nowISO);
  await txDone(tx);
}

/**
 * Ensures the default Wallet account ("Cash in hand") and default categories exist
 * the first time the Wallet screen is opened. Never overwrites existing user data.
 */
export async function ensureWalletDefaults(): Promise<{
  walletAccounts: WalletAccount[];
  walletCategories: WalletCategory[];
}> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletAccounts', 'walletCategories'], 'readwrite');
  const accStore = tx.objectStore('walletAccounts');
  const catStore = tx.objectStore('walletCategories');

  const [existingAccounts, existingCategories] = await Promise.all([
    reqToPromise<WalletAccount[]>(accStore.getAll()),
    reqToPromise<WalletCategory[]>(catStore.getAll()),
  ]);

  const accounts = (existingAccounts || []).map((a) => normalizeSyncFields(a, nowISO));
  if (accounts.filter((a) => !a.deletedAt).length === 0) {
    const existingDefault = accounts.find((a) => a.id === DEFAULT_WALLET_ACCOUNT_ID);
    const defaultAccount: WalletAccount = existingDefault
      ? {
          ...existingDefault,
          name: 'Cash in hand',
          type: 'cash',
          updatedAt: nowISO,
          deletedAt: null,
        }
      : {
          id: generateId('wa'),
          name: 'Cash in hand',
          type: 'cash',
          openingBalance: 0,
          createdAt: nowISO,
          updatedAt: nowISO,
          deletedAt: null,
        };
    accStore.put(defaultAccount);
    if (existingDefault) {
      const idx = accounts.findIndex((a) => a.id === DEFAULT_WALLET_ACCOUNT_ID);
      if (idx >= 0) accounts[idx] = defaultAccount;
    } else {
      accounts.push(defaultAccount);
    }
  }

  const categories = (existingCategories || []).map((c) => normalizeSyncFields(c, nowISO));
  const existingCatIds = new Set(categories.map((c) => c.id));
  for (const defCat of DEFAULT_WALLET_CATEGORIES) {
    if (!existingCatIds.has(defCat.id)) {
      const seededCat: WalletCategory = {
        ...defCat,
        updatedAt: nowISO,
        deletedAt: null,
      };
      catStore.put(seededCat);
      categories.push(seededCat);
    }
  }

  await txDone(tx);
  return { walletAccounts: accounts, walletCategories: categories };
}

export async function saveWalletAccount(
  account: WalletAccount,
  incrementBackupCounter = false
): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletAccounts', 'meta'], 'readwrite');
  const savedAccount: WalletAccount = {
    ...account,
    updatedAt: account.updatedAt || nowISO,
    deletedAt: account.deletedAt === undefined ? null : account.deletedAt,
  };
  tx.objectStore('walletAccounts').put(savedAccount);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteWalletAccount(
  accountId: string
): Promise<{ updatedAt: string; deletedAt: string } | null> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletAccounts'], 'readwrite');
  const store = tx.objectStore('walletAccounts');
  const existing = await reqToPromise<WalletAccount | undefined>(store.get(accountId));
  let result: { updatedAt: string; deletedAt: string } | null = null;
  if (existing && !existing.deletedAt) {
    store.put({ ...existing, updatedAt: nowISO, deletedAt: nowISO });
    result = { updatedAt: nowISO, deletedAt: nowISO };
  }
  await txDone(tx);
  return result;
}

export async function saveWalletCategory(category: WalletCategory): Promise<void> {
  if (
    category.id === WALLET_SYS_CAT_BIZ_COLLECTION ||
    category.id === WALLET_SYS_CAT_BIZ_PAYMENT ||
    category.isSystem
  ) {
    return;
  }
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletCategories'], 'readwrite');
  tx.objectStore('walletCategories').put({
    ...category,
    updatedAt: category.updatedAt || nowISO,
    deletedAt: category.deletedAt === undefined ? null : category.deletedAt,
  });
  await txDone(tx);
}

export async function deleteWalletCategory(
  categoryId: string
): Promise<{ updatedAt: string; deletedAt: string } | null> {
  if (
    categoryId === WALLET_SYS_CAT_BIZ_COLLECTION ||
    categoryId === WALLET_SYS_CAT_BIZ_PAYMENT
  ) {
    return null;
  }
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletCategories'], 'readwrite');
  const store = tx.objectStore('walletCategories');
  const existing = await reqToPromise<WalletCategory | undefined>(store.get(categoryId));
  let result: { updatedAt: string; deletedAt: string } | null = null;
  if (existing && !existing.isSystem && !existing.deletedAt) {
    store.put({ ...existing, updatedAt: nowISO, deletedAt: nowISO });
    result = { updatedAt: nowISO, deletedAt: nowISO };
  }
  await txDone(tx);
  return result;
}

export async function saveWalletEntry(entry: WalletEntry): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletEntries', 'meta'], 'readwrite');
  const savedEntry: WalletEntry = {
    ...entry,
    updatedAt: entry.updatedAt || nowISO,
    deletedAt: entry.deletedAt === undefined ? null : entry.deletedAt,
  };
  tx.objectStore('walletEntries').put(savedEntry);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
    updatedAt: nowISO,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteWalletEntry(
  entryId: string
): Promise<{ updatedAt: string; deletedAt: string } | null> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(['walletEntries'], 'readwrite');
  const store = tx.objectStore('walletEntries');
  const existing = await reqToPromise<WalletEntry | undefined>(store.get(entryId));
  if (existing && existing.source === 'business') {
    await txDone(tx);
    return null;
  }
  let result: { updatedAt: string; deletedAt: string } | null = null;
  if (existing && !existing.deletedAt) {
    store.put({ ...existing, updatedAt: nowISO, deletedAt: nowISO });
    result = { updatedAt: nowISO, deletedAt: nowISO };
  }
  await txDone(tx);
  return result;
}

/**
 * Replaces all business & wallet data atomically during a Google Drive Restore or CSV Import.
 * Preserves local PIN, Google account info, and backup password unless overridden.
 */
export async function replaceAllData(data: {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers?: Supplier[];
  supplierEntries?: SupplierEntry[];
  stockItems?: StockItem[];
  walletAccounts?: WalletAccount[];
  walletCategories?: WalletCategory[];
  walletEntries?: WalletEntry[];
  settingsPatch?: Partial<AppSettings>;
}): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
      'stockItems',
      'walletAccounts',
      'walletCategories',
      'walletEntries',
      'sales',
      'installments',
      'payments',
      'meta',
    ],
    'readwrite'
  );

  tx.objectStore('businesses').clear();
  tx.objectStore('customers').clear();
  tx.objectStore('ledgerEntries').clear();
  tx.objectStore('suppliers').clear();
  tx.objectStore('supplierEntries').clear();
  tx.objectStore('walletAccounts').clear();
  tx.objectStore('walletCategories').clear();
  tx.objectStore('walletEntries').clear();
  tx.objectStore('sales').clear();
  tx.objectStore('installments').clear();
  tx.objectStore('payments').clear();

  if (data.stockItems !== undefined) {
    tx.objectStore('stockItems').clear();
    for (const item of data.stockItems) {
      tx.objectStore('stockItems').put(normalizeSyncFields(item, nowISO));
    }
  }

  const normalizedBusinesses = data.businesses.map((b) => normalizeSyncFields(b, nowISO));
  for (const b of normalizedBusinesses) tx.objectStore('businesses').put(b);
  for (const c of data.customers) {
    tx.objectStore('customers').put(normalizeSyncFields(c, nowISO));
  }
  for (const e of data.ledgerEntries) {
    tx.objectStore('ledgerEntries').put(normalizeSyncFields(e, nowISO));
  }
  for (const s of data.suppliers || []) {
    tx.objectStore('suppliers').put(normalizeSyncFields(s, nowISO));
  }
  for (const se of data.supplierEntries || []) {
    tx.objectStore('supplierEntries').put(normalizeSyncFields(se, nowISO));
  }
  for (const wa of data.walletAccounts || []) {
    tx.objectStore('walletAccounts').put(normalizeSyncFields(wa, nowISO));
  }
  for (const wc of data.walletCategories || []) {
    tx.objectStore('walletCategories').put(normalizeSyncFields(wc, nowISO));
  }
  for (const we of data.walletEntries || []) {
    tx.objectStore('walletEntries').put(normalizeSyncFields(we, nowISO));
  }

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const localDeviceId = await ensureLocalDeviceIdInTx(metaStore, existing?.value?.deviceId);
  const existingSeqs = sanitizeDeviceReceiptSeqs(existing?.value?.deviceReceiptSeqs);
  const incomingSeqs = sanitizeDeviceReceiptSeqs(data.settingsPatch?.deviceReceiptSeqs);
  const mergedSeqs: Record<string, number> = { ...incomingSeqs };
  for (const [dev, seq] of Object.entries(existingSeqs)) {
    mergedSeqs[dev] = Math.max(mergedSeqs[dev] ?? 1, seq);
  }
  const maxEntrySeqForDevice = getMaxSeqFromEntriesForDevice(
    data.ledgerEntries,
    localDeviceId
  );
  const nextDeviceSeq = Math.max(
    1,
    mergedSeqs[localDeviceId] ?? 1,
    existingSeqs[localDeviceId] ?? 1,
    maxEntrySeqForDevice > 0 ? maxEntrySeqForDevice + 1 : 1
  );
  mergedSeqs[localDeviceId] = nextDeviceSeq;

  const activeBusinesses = normalizedBusinesses.filter((b) => !b.deletedAt);
  const activeBiz =
    activeBusinesses.find((b) => b.id === data.settingsPatch?.activeBusinessId) ||
    activeBusinesses[0];

  const nextSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(existing?.value || {}),
    ...(data.settingsPatch || {}),
    deviceId: localDeviceId,
    deviceReceiptSeqs: mergedSeqs,
    nextReceiptSeq: nextDeviceSeq,
    activeBusinessId: activeBiz?.id,
    shopName: activeBiz?.name || data.settingsPatch?.shopName || DEFAULT_SETTINGS.shopName,
    shopPhone: activeBiz?.phone ?? data.settingsPatch?.shopPhone ?? '',
    onboardingCompleted: true,
    migratedToLedgerV2: true,
    entriesSinceLastBackup: 0,
    updatedAt: data.settingsPatch?.updatedAt || existing?.value?.updatedAt || nowISO,
    deletedAt:
      data.settingsPatch?.deletedAt === undefined
        ? existing?.value?.deletedAt ?? null
        : data.settingsPatch.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });
  metaStore.put({ key: 'db_version', value: CURRENT_DB_DATA_VERSION });

  await txDone(tx);
  return nextSettings;
}

/**
 * Atomically saves a synced multi-device snapshot into IndexedDB in ONE readwrite
 * transaction without clearing any store:
 * - Loads merge rules before opening the transaction (no non-IDB awaits inside tx).
 * - Re-reads live local records inside the transaction and merges them with the
 *   incoming snapshot using `mergeSyncData` so mid-sync local writes are kept.
 * - Preserves `customer.updatedAt` during cached-field reconciliation.
 * - Never deletes records just because they are missing from the snapshot.
 * - Rolls back completely if any error occurs.
 */
export async function saveMergedSyncSnapshot(
  merged: AppDataSnapshot
): Promise<AppSettings> {
  const { mergeSyncData } = await import('../utils/syncMerge');
  const result = await mergeAndSaveSyncSnapshot((latestLocal, localDeviceId, nowISO) => {
    const { merged: reMerged } = mergeSyncData(
      latestLocal,
      {
        businesses: merged.businesses || [],
        customers: merged.customers || [],
        ledgerEntries: merged.ledgerEntries || [],
        suppliers: merged.suppliers || [],
        supplierEntries: merged.supplierEntries || [],
        stockItems: merged.stockItems || [],
        walletAccounts: merged.walletAccounts || [],
        walletCategories: merged.walletCategories || [],
        walletEntries: merged.walletEntries || [],
        settingsPatch: merged.settings || {},
      },
      { localDeviceId, nowISO }
    );
    return reMerged;
  });
  return result.settings;
}

/**
 * Atomically reads the very latest local state inside a single IndexedDB readwrite
 * transaction, runs the synchronous `merger` against that live state, and writes
 * merged records back via `put()` (NO `.clear()`), preventing any mid-sync local write loss.
 */
export async function mergeAndSaveSyncSnapshot(
  merger: (latestLocal: AppDataSnapshot, localDeviceId: string, nowISO: string) => AppDataSnapshot
): Promise<AppDataSnapshot> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
      'stockItems',
      'walletAccounts',
      'walletCategories',
      'walletEntries',
      'meta',
    ],
    'readwrite'
  );

  const bizStore = tx.objectStore('businesses');
  const custStore = tx.objectStore('customers');
  const entryStore = tx.objectStore('ledgerEntries');
  const supStore = tx.objectStore('suppliers');
  const supEntryStore = tx.objectStore('supplierEntries');
  const stockStore = tx.objectStore('stockItems');
  const wAccStore = tx.objectStore('walletAccounts');
  const wCatStore = tx.objectStore('walletCategories');
  const wEntryStore = tx.objectStore('walletEntries');
  const metaStore = tx.objectStore('meta');

  const [
    businesses,
    customers,
    ledgerEntries,
    suppliers,
    supplierEntries,
    stockItems,
    walletAccounts,
    walletCategories,
    walletEntries,
    settingsRec,
    deviceIdRec,
  ] = await Promise.all([
    reqToPromise<Business[]>(bizStore.getAll()),
    reqToPromise<Customer[]>(custStore.getAll()),
    reqToPromise<LedgerEntry[]>(entryStore.getAll()),
    reqToPromise<Supplier[]>(supStore.getAll()),
    reqToPromise<SupplierEntry[]>(supEntryStore.getAll()),
    reqToPromise<StockItem[]>(stockStore.getAll()),
    reqToPromise<WalletAccount[]>(wAccStore.getAll()),
    reqToPromise<WalletCategory[]>(wCatStore.getAll()),
    reqToPromise<WalletEntry[]>(wEntryStore.getAll()),
    reqToPromise<{ key: string; value: AppSettings } | undefined>(metaStore.get('settings')),
    reqToPromise<{ key: string; value: string } | undefined>(metaStore.get('device_id')),
  ]);

  const localDeviceId =
    normalizeDeviceId(deviceIdRec?.value) ||
    normalizeDeviceId(settingsRec?.value?.deviceId) ||
    generateDeviceId();

  const latestSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsRec?.value || {}),
    deviceId: localDeviceId,
    updatedAt: settingsRec?.value?.updatedAt || nowISO,
    deletedAt: settingsRec?.value?.deletedAt === undefined ? null : settingsRec.value.deletedAt,
  };

  const latestLocal: AppDataSnapshot = {
    businesses: (businesses || []).map((b) => normalizeSyncFields(b, nowISO)),
    customers: (customers || []).map((c) => normalizeSyncFields(c, nowISO)),
    ledgerEntries: (ledgerEntries || []).map((e) => normalizeSyncFields(e, nowISO)),
    suppliers: (suppliers || []).map((s) => normalizeSyncFields(s, nowISO)),
    supplierEntries: (supplierEntries || []).map((se) => normalizeSyncFields(se, nowISO)),
    stockItems: (stockItems || []).map((itm) => normalizeSyncFields(itm, nowISO)),
    walletAccounts: (walletAccounts || []).map((wa) => normalizeSyncFields(wa, nowISO)),
    walletCategories: (walletCategories || []).map((wc) => normalizeSyncFields(wc, nowISO)),
    walletEntries: (walletEntries || []).map((we) =>
      normalizeSyncFields(
        {
          ...we,
          source: (we.source === 'business' ? 'business' : 'manual') as WalletEntry['source'],
        },
        nowISO
      )
    ),
    settings: latestSettings,
  };

  let finalBusinesses: Business[];
  let finalCustomers: Customer[];
  let finalLedgerEntries: LedgerEntry[];
  let finalSuppliers: Supplier[];
  let finalSupplierEntries: SupplierEntry[];
  let finalStockItems: StockItem[];
  let finalWalletAccounts: WalletAccount[];
  let finalWalletCategories: WalletCategory[];
  let finalWalletEntries: WalletEntry[];
  let finalSettings: AppSettings;

  try {
    const merged = merger(latestLocal, localDeviceId, nowISO);

    // Upsert every merged record without clearing stores so no record written mid-sync is ever dropped
    finalBusinesses = merged.businesses.map((b) => normalizeSyncFields(b, nowISO));
    finalCustomers = merged.customers.map((c) => normalizeSyncFields(c, nowISO));
    finalLedgerEntries = merged.ledgerEntries.map((e) => normalizeSyncFields(e, nowISO));
    finalSuppliers = merged.suppliers.map((s) => normalizeSyncFields(s, nowISO));
    finalSupplierEntries = merged.supplierEntries.map((se) => normalizeSyncFields(se, nowISO));
    finalStockItems = (merged.stockItems || []).map((itm) => normalizeSyncFields(itm, nowISO));
    finalWalletAccounts = merged.walletAccounts.map((wa) => normalizeSyncFields(wa, nowISO));
    finalWalletCategories = merged.walletCategories.map((wc) => normalizeSyncFields(wc, nowISO));
    finalWalletEntries = merged.walletEntries.map((we) =>
      normalizeSyncFields(
        {
          ...we,
          source: (we.source === 'business' ? 'business' : 'manual') as WalletEntry['source'],
        },
        nowISO
      )
    );

    for (const b of finalBusinesses) bizStore.put(b);
    for (const c of finalCustomers) custStore.put(c);
    for (const e of finalLedgerEntries) entryStore.put(e);
    for (const s of finalSuppliers) supStore.put(s);
    for (const se of finalSupplierEntries) supEntryStore.put(se);
    for (const itm of finalStockItems) stockStore.put(itm);
    for (const wa of finalWalletAccounts) wAccStore.put(wa);
    for (const wc of finalWalletCategories) wCatStore.put(wc);
    for (const we of finalWalletEntries) wEntryStore.put(we);

    const seqMap = sanitizeDeviceReceiptSeqs(merged.settings.deviceReceiptSeqs);
    const maxForLocal = getMaxSeqFromEntriesForDevice(finalLedgerEntries, localDeviceId);
    const nextLocalSeq = Math.max(
      1,
      seqMap[localDeviceId] ?? merged.settings.nextReceiptSeq ?? 1,
      latestSettings.nextReceiptSeq ?? 1,
      maxForLocal > 0 ? maxForLocal + 1 : 1
    );
    seqMap[localDeviceId] = nextLocalSeq;

    finalSettings = {
      ...DEFAULT_SETTINGS,
      ...merged.settings,
      deviceId: localDeviceId,
      deviceReceiptSeqs: seqMap,
      nextReceiptSeq: nextLocalSeq,
      migratedToLedgerV2: true,
      updatedAt: merged.settings.updatedAt || nowISO,
      deletedAt: merged.settings.deletedAt === undefined ? null : merged.settings.deletedAt,
    };

    metaStore.put({ key: 'device_id', value: localDeviceId });
    metaStore.put({ key: 'settings', value: finalSettings });
    metaStore.put({ key: 'db_version', value: CURRENT_DB_DATA_VERSION });
  } catch (err) {
    try {
      tx.abort();
    } catch {
      // Ignore if transaction is already aborted/inactive
    }
    throw err;
  }

  await txDone(tx);
  return {
    businesses: finalBusinesses,
    customers: finalCustomers,
    ledgerEntries: finalLedgerEntries,
    suppliers: finalSuppliers,
    supplierEntries: finalSupplierEntries,
    stockItems: finalStockItems,
    walletAccounts: finalWalletAccounts,
    walletCategories: finalWalletCategories,
    walletEntries: finalWalletEntries,
    settings: finalSettings,
  };
}

/**
 * Updates sync metadata after uploading to Drive without overwriting any newer
 * local receipt counters or entriesSinceLastBackup added while uploading.
 */
export async function updateSyncMetaAfterUpload(params: {
  lastBackupAt: string;
  googleAccountEmail?: string;
  googleAccountName?: string;
  syncedEntriesCount: number;
}): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  const metaStore = tx.objectStore('meta');
  const existingRec = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(existingRec?.value || {}),
  };
  const localDeviceId = await ensureLocalDeviceIdInTx(metaStore, cur.deviceId);
  const seqMap = sanitizeDeviceReceiptSeqs(cur.deviceReceiptSeqs);
  const currentSeq = Math.max(1, seqMap[localDeviceId] ?? cur.nextReceiptSeq ?? 1);
  seqMap[localDeviceId] = currentSeq;

  const remainingUnsynced = Math.max(
    0,
    (cur.entriesSinceLastBackup || 0) - Math.max(0, params.syncedEntriesCount || 0)
  );

  const nextSettings: AppSettings = {
    ...cur,
    lastBackupAt: params.lastBackupAt,
    googleAccountEmail: params.googleAccountEmail ?? cur.googleAccountEmail,
    googleAccountName: params.googleAccountName ?? cur.googleAccountName,
    entriesSinceLastBackup: remainingUnsynced,
    deviceId: localDeviceId,
    deviceReceiptSeqs: seqMap,
    nextReceiptSeq: currentSeq,
    updatedAt: cur.updatedAt || params.lastBackupAt,
    deletedAt: cur.deletedAt === undefined ? null : cur.deletedAt,
  };
  metaStore.put({ key: 'settings', value: nextSettings });
  await txDone(tx);
  return nextSettings;
}

/**
 * Completely wipes all local business, customer, supplier, ledger, and wallet data
 * so the user can start a completely fresh ledger (0 customers, 0 suppliers, Rs. 0).
 * Preserves only the user's chosen UI language, Urdu font preference, and persistent deviceId.
 */
export async function resetAllLocalData(): Promise<AppSettings> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
      'stockItems',
      'walletAccounts',
      'walletCategories',
      'walletEntries',
      'sales',
      'installments',
      'payments',
      'meta',
    ],
    'readwrite'
  );

  tx.objectStore('businesses').clear();
  tx.objectStore('customers').clear();
  tx.objectStore('ledgerEntries').clear();
  tx.objectStore('suppliers').clear();
  tx.objectStore('supplierEntries').clear();
  tx.objectStore('stockItems').clear();
  tx.objectStore('walletAccounts').clear();
  tx.objectStore('walletCategories').clear();
  tx.objectStore('walletEntries').clear();
  tx.objectStore('sales').clear();
  tx.objectStore('installments').clear();
  tx.objectStore('payments').clear();

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const localDeviceId = await ensureLocalDeviceIdInTx(metaStore, existing?.value?.deviceId);
  metaStore.delete('oauth_intent');

  const freshSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    language: existing?.value?.language || DEFAULT_SETTINGS.language,
    urduFont: existing?.value?.urduFont || DEFAULT_SETTINGS.urduFont,
    deviceId: localDeviceId,
    deviceReceiptSeqs: { [localDeviceId]: 1 },
    nextReceiptSeq: 1,
    updatedAt: nowISO,
    deletedAt: null,
  };
  metaStore.put({ key: 'settings', value: freshSettings });
  metaStore.put({ key: 'db_version', value: CURRENT_DB_DATA_VERSION });

  await txDone(tx);
  return freshSettings;
}

/**
 * Safely merges a reconciled DigiKhata JSON import into the selected target business
 * inside a single readwrite transaction. Never calls replaceAllData, never clears any
 * object store, and never modifies or deletes any other business or wallet records.
 */
export async function mergeReconciledDigiKhataImport(
  parsed: ParsedDigiKhataImport,
  preferredBusinessId?: string | null
): Promise<DigiKhataMergeResult> {
  const db = await openDatabase();
  const nowISO = new Date().toISOString();
  const todayISO = getLocalTodayISO();

  const tx = db.transaction(
    ['businesses', 'customers', 'ledgerEntries', 'suppliers', 'supplierEntries', 'meta'],
    'readwrite'
  );

  const bizStore = tx.objectStore('businesses');
  const custStore = tx.objectStore('customers');
  const ledgerStore = tx.objectStore('ledgerEntries');
  const supStore = tx.objectStore('suppliers');
  const supEntryStore = tx.objectStore('supplierEntries');
  const metaStore = tx.objectStore('meta');

  const [
    allBusinesses,
    allCustomers,
    allLedgerEntries,
    allSuppliers,
    allSupplierEntries,
    settingsRec,
  ] = await Promise.all([
    reqToPromise<Business[]>(bizStore.getAll()),
    reqToPromise<Customer[]>(custStore.getAll()),
    reqToPromise<LedgerEntry[]>(ledgerStore.getAll()),
    reqToPromise<Supplier[]>(supStore.getAll()),
    reqToPromise<SupplierEntry[]>(supEntryStore.getAll()),
    reqToPromise<{ key: string; value: AppSettings } | undefined>(metaStore.get('settings')),
  ]);

  const curSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsRec?.value || {}),
  };

  const targetBusiness = resolveDigiKhataTargetBusiness(
    allBusinesses || [],
    preferredBusinessId ?? curSettings.activeBusinessId,
    parsed.targetBusinessHint
  );

  if (!targetBusiness) {
    tx.abort();
    throw new Error('No active target business was found for import.');
  }

  const targetBizId = targetBusiness.id;

  // Scope existing lookups strictly to target business so other businesses are never altered
  const existingCustomerById = new Map<string, Customer>();
  const existingTargetCustomerByName = new Map<string, Customer>();
  for (const raw of allCustomers || []) {
    const c = normalizeSyncFields(raw, nowISO);
    existingCustomerById.set(c.id, c);
    if (c.businessId === targetBizId && !c.deletedAt) {
      const key = normalizePartyName(c.name);
      if (key && !existingTargetCustomerByName.has(key)) {
        existingTargetCustomerByName.set(key, c);
      }
    }
  }

  const existingLedgerById = new Map<string, LedgerEntry>();
  for (const raw of allLedgerEntries || []) {
    const e = normalizeSyncFields(raw, nowISO);
    existingLedgerById.set(e.id, e);
  }

  const existingSupplierById = new Map<string, Supplier>();
  const existingTargetSupplierByName = new Map<string, Supplier>();
  for (const raw of allSuppliers || []) {
    const s = normalizeSyncFields(raw, nowISO);
    existingSupplierById.set(s.id, s);
    if (s.businessId === targetBizId && !s.deletedAt) {
      const key = normalizePartyName(s.name);
      if (key && !existingTargetSupplierByName.has(key)) {
        existingTargetSupplierByName.set(key, s);
      }
    }
  }

  const existingSupEntryById = new Map<string, SupplierEntry>();
  for (const raw of allSupplierEntries || []) {
    const se = normalizeSyncFields(raw, nowISO);
    existingSupEntryById.set(se.id, se);
  }

  // Track resulting target-business active records for post-merge verification
  const targetCustomersMap = new Map<string, Customer>();
  for (const c of existingCustomerById.values()) {
    if (c.businessId === targetBizId && !c.deletedAt) targetCustomersMap.set(c.id, c);
  }
  const targetLedgerMap = new Map<string, LedgerEntry>();
  for (const e of existingLedgerById.values()) {
    if (e.businessId === targetBizId && !e.deletedAt) targetLedgerMap.set(e.id, e);
  }
  const targetSuppliersMap = new Map<string, Supplier>();
  for (const s of existingSupplierById.values()) {
    if (s.businessId === targetBizId && !s.deletedAt) targetSuppliersMap.set(s.id, s);
  }
  const targetSupEntriesMap = new Map<string, SupplierEntry>();
  for (const se of existingSupEntryById.values()) {
    if (se.businessId === targetBizId && !se.deletedAt) targetSupEntriesMap.set(se.id, se);
  }

  let customersAdded = 0;
  let customersMatched = 0;
  let ledgerEntriesAdded = 0;
  let ledgerEntriesUpdated = 0;
  let ledgerEntriesSkipped = 0;

  for (const rec of parsed.customers) {
    const incoming = rec.customer;
    const normName = normalizePartyName(incoming.name);
    const idCandidate = existingCustomerById.get(incoming.id);
    const sameBizIdMatch =
      idCandidate && idCandidate.businessId === targetBizId ? idCandidate : undefined;
    const matched = sameBizIdMatch || existingTargetCustomerByName.get(normName);

    let resolvedCustomer: Customer;
    if (matched) {
      customersMatched += 1;
      const mergedCustomer: Customer = {
        ...matched,
        phone: matched.phone || incoming.phone,
        whatsappPhone: matched.whatsappPhone || incoming.whatsappPhone,
        address: matched.address || incoming.address,
        cnic: matched.cnic || incoming.cnic,
        guarantorName: matched.guarantorName || incoming.guarantorName,
        guarantorPhone: matched.guarantorPhone || incoming.guarantorPhone,
        monthlyInstallment: matched.monthlyInstallment || incoming.monthlyInstallment,
        firstDueDate: matched.firstDueDate || incoming.firstDueDate,
        nextDueDate: matched.nextDueDate || incoming.nextDueDate,
        deletedAt: null,
        ...(matched.deletedAt !== null ? { restoredAt: nowISO } : {}),
      };
      const profileChanged =
        mergedCustomer.phone !== matched.phone ||
        mergedCustomer.whatsappPhone !== matched.whatsappPhone ||
        mergedCustomer.address !== matched.address ||
        mergedCustomer.cnic !== matched.cnic ||
        mergedCustomer.guarantorName !== matched.guarantorName ||
        mergedCustomer.guarantorPhone !== matched.guarantorPhone ||
        mergedCustomer.monthlyInstallment !== matched.monthlyInstallment ||
        matched.deletedAt !== null;
      const dueDateChanged =
        mergedCustomer.firstDueDate !== matched.firstDueDate ||
        mergedCustomer.nextDueDate !== matched.nextDueDate;

      resolvedCustomer = profileChanged
        ? { ...mergedCustomer, updatedAt: nowISO }
        : mergedCustomer;
      if (profileChanged || dueDateChanged) {
        custStore.put(resolvedCustomer);
      }
    } else {
      customersAdded += 1;
      // Avoid ID collision with another business
      const safeId =
        idCandidate && idCandidate.businessId !== targetBizId
          ? `cust_dk_${targetBizId.slice(-6)}_${incoming.id}`
          : incoming.id;
      resolvedCustomer = {
        ...incoming,
        id: safeId,
        businessId: targetBizId,
        createdAt: incoming.createdAt || nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      };
      custStore.put(resolvedCustomer);
      existingCustomerById.set(resolvedCustomer.id, resolvedCustomer);
      if (normName) {
        existingTargetCustomerByName.set(normName, resolvedCustomer);
      }
    }
    targetCustomersMap.set(resolvedCustomer.id, resolvedCustomer);

    for (const rawEntry of rec.entries) {
      const existingEntry = existingLedgerById.get(rawEntry.id);
      const entryId =
        existingEntry && existingEntry.businessId !== targetBizId
          ? `le_dk_${targetBizId.slice(-6)}_${rawEntry.id}`
          : rawEntry.id;

      const normalizedDate = normalizeLocalDateISO(rawEntry.date, todayISO);
      const candidateEntry: LedgerEntry = {
        ...rawEntry,
        id: entryId,
        businessId: targetBizId,
        customerId: resolvedCustomer.id,
        date: normalizedDate,
        createdAt: rawEntry.createdAt || resolvedCustomer.createdAt || nowISO,
        updatedAt: rawEntry.updatedAt || nowISO,
        deletedAt: null,
      };

      const targetExisting = existingLedgerById.get(entryId);
      if (targetExisting && targetExisting.businessId === targetBizId) {
        const unchanged =
          targetExisting.deletedAt === null &&
          targetExisting.customerId === candidateEntry.customerId &&
          targetExisting.type === candidateEntry.type &&
          targetExisting.amount === candidateEntry.amount &&
          targetExisting.date === candidateEntry.date &&
          (targetExisting.note || '') === (candidateEntry.note || '');
        if (unchanged) {
          ledgerEntriesSkipped += 1;
          targetLedgerMap.set(targetExisting.id, targetExisting);
          continue;
        }
        const updatedEntry: LedgerEntry = {
          ...candidateEntry,
          createdAt: targetExisting.createdAt || candidateEntry.createdAt,
          updatedAt: nowISO,
          deletedAt: null,
          ...(targetExisting.deletedAt !== null
            ? { restoredAt: nowISO }
            : targetExisting.restoredAt
              ? { restoredAt: targetExisting.restoredAt }
              : {}),
        };
        ledgerStore.put(updatedEntry);
        existingLedgerById.set(updatedEntry.id, updatedEntry);
        targetLedgerMap.set(updatedEntry.id, updatedEntry);
        ledgerEntriesUpdated += 1;
      } else {
        ledgerStore.put(candidateEntry);
        existingLedgerById.set(candidateEntry.id, candidateEntry);
        targetLedgerMap.set(candidateEntry.id, candidateEntry);
        ledgerEntriesAdded += 1;
      }
    }
  }

  let suppliersAdded = 0;
  let suppliersMatched = 0;
  let supplierEntriesAdded = 0;
  let supplierEntriesUpdated = 0;
  let supplierEntriesSkipped = 0;

  for (const rec of parsed.suppliers) {
    const incoming = rec.supplier;
    const normName = normalizePartyName(incoming.name);
    const idCandidate = existingSupplierById.get(incoming.id);
    const sameBizIdMatch =
      idCandidate && idCandidate.businessId === targetBizId ? idCandidate : undefined;
    const matched = sameBizIdMatch || existingTargetSupplierByName.get(normName);

    let resolvedSupplier: Supplier;
    if (matched) {
      suppliersMatched += 1;
      const mergedSupplier: Supplier = {
        ...matched,
        phone: matched.phone || incoming.phone,
        address: matched.address || incoming.address,
        notes: matched.notes || incoming.notes,
        deletedAt: null,
        ...(matched.deletedAt !== null ? { restoredAt: nowISO } : {}),
      };
      const fieldChanged =
        mergedSupplier.phone !== matched.phone ||
        mergedSupplier.address !== matched.address ||
        mergedSupplier.notes !== matched.notes ||
        matched.deletedAt !== null;
      resolvedSupplier = fieldChanged
        ? { ...mergedSupplier, updatedAt: nowISO }
        : mergedSupplier;
      if (fieldChanged) {
        supStore.put(resolvedSupplier);
      }
    } else {
      suppliersAdded += 1;
      const safeId =
        idCandidate && idCandidate.businessId !== targetBizId
          ? `sup_dk_${targetBizId.slice(-6)}_${incoming.id}`
          : incoming.id;
      resolvedSupplier = {
        ...incoming,
        id: safeId,
        businessId: targetBizId,
        createdAt: incoming.createdAt || nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      };
      supStore.put(resolvedSupplier);
      existingSupplierById.set(resolvedSupplier.id, resolvedSupplier);
      if (normName) {
        existingTargetSupplierByName.set(normName, resolvedSupplier);
      }
    }
    targetSuppliersMap.set(resolvedSupplier.id, resolvedSupplier);

    for (const rawEntry of rec.entries) {
      const existingEntry = existingSupEntryById.get(rawEntry.id);
      const entryId =
        existingEntry && existingEntry.businessId !== targetBizId
          ? `se_dk_${targetBizId.slice(-6)}_${rawEntry.id}`
          : rawEntry.id;

      const normalizedDate = normalizeLocalDateISO(rawEntry.date, todayISO);
      const candidateEntry: SupplierEntry = {
        ...rawEntry,
        id: entryId,
        businessId: targetBizId,
        supplierId: resolvedSupplier.id,
        date: normalizedDate,
        createdAt: rawEntry.createdAt || resolvedSupplier.createdAt || nowISO,
        updatedAt: rawEntry.updatedAt || nowISO,
        deletedAt: null,
      };

      const targetExisting = existingSupEntryById.get(entryId);
      if (targetExisting && targetExisting.businessId === targetBizId) {
        const unchanged =
          targetExisting.deletedAt === null &&
          targetExisting.supplierId === candidateEntry.supplierId &&
          targetExisting.type === candidateEntry.type &&
          targetExisting.amount === candidateEntry.amount &&
          targetExisting.date === candidateEntry.date &&
          (targetExisting.note || '') === (candidateEntry.note || '');
        if (unchanged) {
          supplierEntriesSkipped += 1;
          targetSupEntriesMap.set(targetExisting.id, targetExisting);
          continue;
        }
        const updatedEntry: SupplierEntry = {
          ...candidateEntry,
          createdAt: targetExisting.createdAt || candidateEntry.createdAt,
          updatedAt: nowISO,
          deletedAt: null,
          ...(targetExisting.deletedAt !== null
            ? { restoredAt: nowISO }
            : targetExisting.restoredAt
              ? { restoredAt: targetExisting.restoredAt }
              : {}),
        };
        supEntryStore.put(updatedEntry);
        existingSupEntryById.set(updatedEntry.id, updatedEntry);
        targetSupEntriesMap.set(updatedEntry.id, updatedEntry);
        supplierEntriesUpdated += 1;
      } else {
        supEntryStore.put(candidateEntry);
        existingSupEntryById.set(candidateEntry.id, candidateEntry);
        targetSupEntriesMap.set(candidateEntry.id, candidateEntry);
        supplierEntriesAdded += 1;
      }
    }
  }

  // Reconcile totals & cached installment dates using existing calculation helpers
  const activeTargetCustomers = Array.from(targetCustomersMap.values());
  const activeTargetLedger = Array.from(targetLedgerMap.values());
  const activeTargetSuppliers = Array.from(targetSuppliersMap.values());
  const activeTargetSupEntries = Array.from(targetSupEntriesMap.values());

  let verifiedCustomerTotalDebit = 0;
  let verifiedCustomerTotalCredit = 0;
  let verifiedCustomerNetReceivable = 0;

  for (const c of activeTargetCustomers) {
    const sum = computeCustomerLedger(c, activeTargetLedger, todayISO);
    verifiedCustomerTotalDebit += sum.totalGaveInstallment;
    verifiedCustomerTotalCredit += sum.totalGot;
    if (sum.receivable > 0) {
      verifiedCustomerNetReceivable += sum.receivable;
    }

    let nextFirst = c.firstDueDate;
    let nextDue = c.nextDueDate;
    let changed = false;
    if (sum.receivable <= 0) {
      if (c.firstDueDate || c.nextDueDate) {
        nextFirst = undefined;
        nextDue = undefined;
        changed = true;
      }
    } else if (sum.computedNextDueDate && sum.computedNextDueDate !== c.nextDueDate) {
      nextFirst = c.firstDueDate || sum.firstDueDate;
      nextDue = sum.computedNextDueDate;
      changed = true;
    }
    if (changed) {
      custStore.put({
        ...c,
        firstDueDate: nextFirst,
        nextDueDate: nextDue,
      });
    }
  }

  let verifiedSupplierNetPayable = 0;
  for (const s of activeTargetSuppliers) {
    const sum = computeSupplierLedger(s, activeTargetSupEntries);
    if (sum.payable > 0) {
      verifiedSupplierNetPayable += sum.payable;
    }
  }

  const totalChanged =
    customersAdded +
    ledgerEntriesAdded +
    ledgerEntriesUpdated +
    suppliersAdded +
    supplierEntriesAdded +
    supplierEntriesUpdated;

  if (totalChanged > 0) {
    const nextSettings: AppSettings = {
      ...curSettings,
      entriesSinceLastBackup: (curSettings.entriesSinceLastBackup || 0) + totalChanged,
      updatedAt: nowISO,
      deletedAt: curSettings.deletedAt === undefined ? null : curSettings.deletedAt,
    };
    metaStore.put({ key: 'settings', value: nextSettings });
  }

  await txDone(tx);

  return {
    targetBusinessId: targetBizId,
    targetBusinessName: targetBusiness.name,
    customersAdded,
    customersMatched,
    ledgerEntriesAdded,
    ledgerEntriesUpdated,
    ledgerEntriesSkipped,
    suppliersAdded,
    suppliersMatched,
    supplierEntriesAdded,
    supplierEntriesUpdated,
    supplierEntriesSkipped,
    verifiedCustomerCount: activeTargetCustomers.length,
    verifiedCustomerTotalDebit,
    verifiedCustomerTotalCredit,
    verifiedCustomerNetReceivable,
    verifiedSupplierCount: activeTargetSuppliers.length,
    verifiedSupplierNetPayable,
  };
}

export const DIGIKHATA_PDF_UNDO_META_KEY = 'digikhata_pdf_last_import_undo';
const RECONCILED_OPENING_DEBIT_NOTE = 'DigiKhata reconciled opening debit';
const RECONCILED_OPENING_CREDIT_NOTE = 'DigiKhata reconciled opening credit';

export type DigiKhataPdfImportMode =
  | 'new_customer'
  | 'empty_customer'
  | 'replace_opening';

export type DigiKhataPdfCustomerEligibility =
  | 'empty'
  | 'opening_only'
  | 'blocked';

export interface DigiKhataPdfImportUndoRecord {
  importedAt: string;
  businessId: string;
  customerId: string;
  customerName: string;
  fileName: string;
  mode?: DigiKhataPdfImportMode;
  createdCustomer?: boolean;
  replacedOpeningEntryIds: string[];
  addedRowEntryIds: string[];
  rowsCount: number;
  rowsAdded: number;
  rowsRevived: number;
  openingCount: number;
  totalDebit: number;
  totalCredit: number;
  finalBalance: number;
  batchItems?: DigiKhataPdfImportUndoRecord[];
}

export type DigiKhataPdfEligibilityErrorCode =
  | 'customer_not_found'
  | 'business_mismatch'
  | 'invalid_customer_name'
  | 'already_imported'
  | 'no_opening_entries'
  | 'has_other_entries'
  | 'balance_mismatch';

export interface SaveDigiKhataPdfImportParams {
  businessId?: string;
  customerId?: string;
  createNewCustomer?: boolean;
  newCustomerName?: string;
  newCustomerPhone?: string;
  fileName: string;
  rows: ParsedPdfRow[];
  finalSignedBalance: number;
  skipUndoMeta?: boolean;
}

export type SaveDigiKhataPdfImportResult =
  | {
      ok: true;
      undoRecord: DigiKhataPdfImportUndoRecord;
    }
  | {
      ok: false;
      code: DigiKhataPdfEligibilityErrorCode;
      liveBalance?: number;
      pdfBalance?: number;
      otherEntriesCount?: number;
    };

export type UndoDigiKhataPdfImportResult =
  | {
      ok: true;
      customerName: string;
      restoredOpeningCount: number;
      softDeletedRowsCount: number;
      removedCustomer: boolean;
      removedCustomersCount: number;
      batchCount: number;
    }
  | {
      ok: false;
    };

export function isReconciledOpeningEntry(entry: LedgerEntry): boolean {
  if (!entry.id.startsWith('le_dk_')) return false;
  const note = (entry.note || '').trim();
  return (
    note === RECONCILED_OPENING_DEBIT_NOTE ||
    note === RECONCILED_OPENING_CREDIT_NOTE
  );
}

/**
 * Classifies an existing customer for DigiKhata PDF import:
 * - 'empty': zero non-deleted ledger entries (allowed — adds PDF rows directly)
 * - 'opening_only': only non-deleted le_dk_* reconciled opening entries (allowed — replaces them if balance matches)
 * - 'blocked': any other non-deleted entries (refused to prevent double counting)
 */
export function classifyCustomerForPdfImport(
  customerId: string,
  entries: LedgerEntry[]
): DigiKhataPdfCustomerEligibility {
  const liveEntries = entries.filter(
    (e) => e.customerId === customerId && !e.deletedAt
  );
  if (liveEntries.length === 0) return 'empty';
  if (liveEntries.every(isReconciledOpeningEntry)) return 'opening_only';
  return 'blocked';
}

export function buildDigiKhataPdfRowEntryId(
  customerId: string,
  rowNumber: number,
  date: string,
  amount: number
): string {
  return `le_dkr_${stableHashHex(`cust_pdf:${customerId}|${rowNumber}|${date}|${amount}`)}`;
}

function getRowTypeAndAmount(row: ParsedPdfRow): {
  type: 'gave_installment' | 'got';
  amount: number;
} {
  const isDebit = row.youGave > 0 || (row.youGot <= 0 && row.byBalance === 'debit');
  return isDebit
    ? { type: 'gave_installment', amount: row.youGave || row.amount }
    : { type: 'got', amount: row.youGot || row.amount };
}

function recalculateCustomerCachedFieldsPreservingUpdatedAt(
  custStore: IDBObjectStore,
  customer: Customer,
  liveEntries: LedgerEntry[],
  todayISO: string
): void {
  const sum = computeCustomerLedger(customer, liveEntries, todayISO);
  let nextFirst = customer.firstDueDate;
  let nextDue = customer.nextDueDate;
  let changed = false;

  if (sum.receivable <= 0) {
    if (customer.firstDueDate || customer.nextDueDate) {
      nextFirst = undefined;
      nextDue = undefined;
      changed = true;
    }
  } else {
    const targetFirst = customer.firstDueDate || sum.firstDueDate;
    const targetNext = sum.computedNextDueDate;
    if (targetFirst !== customer.firstDueDate || targetNext !== customer.nextDueDate) {
      nextFirst = targetFirst;
      nextDue = targetNext;
      changed = true;
    }
  }

  if (changed) {
    custStore.put({
      ...customer,
      firstDueDate: nextFirst,
      nextDueDate: nextDue,
      updatedAt: customer.updatedAt,
      deletedAt: customer.deletedAt ?? null,
    });
  }
}

export async function getDigiKhataPdfImportUndo(): Promise<DigiKhataPdfImportUndoRecord | null> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readonly');
  const rec = await reqToPromise<{ key: string; value: DigiKhataPdfImportUndoRecord } | undefined>(
    tx.objectStore('meta').get(DIGIKHATA_PDF_UNDO_META_KEY)
  );
  await txDone(tx);
  return rec?.value ?? null;
}

/**
 * Returns the set of live (non-deleted) DigiKhata PDF row entry IDs (le_dkr_*)
 * so bulk preview can immediately detect already-imported statements.
 */
export async function getLiveDigiKhataPdfEntryIds(): Promise<Set<string>> {
  const db = await openDatabase();
  const tx = db.transaction(['ledgerEntries'], 'readonly');
  const all = await reqToPromise<LedgerEntry[]>(tx.objectStore('ledgerEntries').getAll());
  await txDone(tx);
  const ids = new Set<string>();
  for (const e of all) {
    if (!e.deletedAt && e.id.startsWith('le_dkr_')) {
      ids.add(e.id);
    }
  }
  return ids;
}

/**
 * Persists a single undo record covering an entire bulk DigiKhata PDF import batch.
 */
export async function saveDigiKhataPdfBatchUndo(
  items: DigiKhataPdfImportUndoRecord[]
): Promise<DigiKhataPdfImportUndoRecord | null> {
  if (items.length === 0) return null;
  const record: DigiKhataPdfImportUndoRecord =
    items.length === 1
      ? items[0]
      : {
          importedAt: new Date().toISOString(),
          businessId: items[0].businessId,
          customerId: items[0].customerId,
          customerName: `${items.length} customers`,
          fileName: `${items.length} PDFs`,
          replacedOpeningEntryIds: items.flatMap((i) => i.replacedOpeningEntryIds),
          addedRowEntryIds: items.flatMap((i) => i.addedRowEntryIds),
          rowsCount: items.reduce((s, i) => s + i.rowsCount, 0),
          rowsAdded: items.reduce((s, i) => s + i.rowsAdded, 0),
          rowsRevived: items.reduce((s, i) => s + i.rowsRevived, 0),
          openingCount: items.reduce((s, i) => s + i.openingCount, 0),
          totalDebit: items.reduce((s, i) => s + i.totalDebit, 0),
          totalCredit: items.reduce((s, i) => s + i.totalCredit, 0),
          finalBalance: items.reduce((s, i) => s + i.finalBalance, 0),
          batchItems: items,
        };
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  tx.objectStore('meta').put({ key: DIGIKHATA_PDF_UNDO_META_KEY, value: record });
  await txDone(tx);
  return record;
}

/**
 * Saves transaction rows parsed from a DigiKhata statement PDF in ONE single IndexedDB transaction.
 * Supports:
 * 1) Creating a new customer from the PDF
 * 2) Adding rows to an existing customer with zero non-deleted ledger entries
 * 3) Replacing a customer's reconciled DigiKhata opening entries (le_dk_*) when PDF final balance matches app balance
 * Refuses any other existing customer to prevent double-counting entries.
 */
export async function saveDigiKhataPdfImport(
  params: SaveDigiKhataPdfImportParams
): Promise<SaveDigiKhataPdfImportResult> {
  const {
    businessId,
    customerId,
    createNewCustomer = false,
    newCustomerName,
    newCustomerPhone,
    fileName,
    rows,
    finalSignedBalance,
    skipUndoMeta = false,
  } = params;
  const db = await openDatabase();
  const tx = db.transaction(['customers', 'ledgerEntries', 'meta'], 'readwrite');
  const custStore = tx.objectStore('customers');
  const ledgerStore = tx.objectStore('ledgerEntries');
  const metaStore = tx.objectStore('meta');

  const todayISO = getLocalTodayISO();
  const baseMs = Date.now();
  const nowISO = new Date(baseMs).toISOString();

  let targetCustomer: Customer;
  let importMode: DigiKhataPdfImportMode;
  let openingEntries: LedgerEntry[] = [];
  let entryById = new Map<string, LedgerEntry>();

  if (createNewCustomer) {
    if (!businessId) {
      await txDone(tx);
      return { ok: false, code: 'business_mismatch' };
    }
    const trimmedName = (newCustomerName || '').trim();
    if (!trimmedName) {
      await txDone(tx);
      return { ok: false, code: 'invalid_customer_name' };
    }
    targetCustomer = {
      id: generateId('cust'),
      businessId,
      name: trimmedName,
      phone: (newCustomerPhone || '').trim(),
      address: '',
      cnic: '',
      guarantorName: '',
      guarantorPhone: '',
      createdAt: nowISO,
      updatedAt: nowISO,
      deletedAt: null,
    };
    custStore.put(targetCustomer);
    importMode = 'new_customer';
  } else {
    if (!customerId) {
      await txDone(tx);
      return { ok: false, code: 'customer_not_found' };
    }

    const [customer, allEntries] = await Promise.all([
      reqToPromise<Customer | undefined>(custStore.get(customerId)),
      reqToPromise<LedgerEntry[]>(ledgerStore.getAll()),
    ]);

    if (!customer || customer.deletedAt) {
      await txDone(tx);
      return { ok: false, code: 'customer_not_found' };
    }

    if (businessId && customer.businessId !== businessId) {
      await txDone(tx);
      return { ok: false, code: 'business_mismatch' };
    }

    targetCustomer = customer;
    for (const e of allEntries) entryById.set(e.id, e);

    const checkRowDefs = rows.map((row) => {
      const { type, amount } = getRowTypeAndAmount(row);
      const id = buildDigiKhataPdfRowEntryId(customerId, row.rowNumber, row.date, amount);
      return { row, type, amount, id };
    });

    // Check if all rows from this PDF are already live for this customer
    if (
      checkRowDefs.length > 0 &&
      checkRowDefs.every((d) => {
        const existing = entryById.get(d.id);
        return Boolean(existing && !existing.deletedAt && existing.customerId === customerId);
      })
    ) {
      await txDone(tx);
      return { ok: false, code: 'already_imported' };
    }

    const liveEntries = allEntries.filter(
      (e) => e.customerId === customerId && !e.deletedAt
    );
    openingEntries = liveEntries.filter(isReconciledOpeningEntry);
    const otherLiveEntries = liveEntries.filter((e) => !isReconciledOpeningEntry(e));

    // Case 4: refuse any customer with non-opening live entries
    if (otherLiveEntries.length > 0) {
      await txDone(tx);
      return {
        ok: false,
        code: 'has_other_entries',
        otherEntriesCount: otherLiveEntries.length,
      };
    }

    if (liveEntries.length === 0) {
      // Case 2: empty customer — do NOT require balance equality with app
      importMode = 'empty_customer';
    } else {
      // Case 3: reconciled opening entries only — balance MUST match PDF final balance
      importMode = 'replace_opening';
      const liveBalance = computeCustomerLedger(customer, liveEntries, todayISO).balance;
      if (liveBalance !== finalSignedBalance) {
        await txDone(tx);
        return {
          ok: false,
          code: 'balance_mismatch',
          liveBalance,
          pdfBalance: finalSignedBalance,
        };
      }
    }
  }

  const rowDefs = rows.map((row) => {
    const { type, amount } = getRowTypeAndAmount(row);
    const id = buildDigiKhataPdfRowEntryId(targetCustomer.id, row.rowNumber, row.date, amount);
    return { row, type, amount, id };
  });

  // Soft-delete old reconciled opening entries (Case 3 only)
  const replacedOpeningEntryIds: string[] = [];
  for (const oldEntry of openingEntries) {
    replacedOpeningEntryIds.push(oldEntry.id);
    ledgerStore.put({
      ...oldEntry,
      deletedAt: nowISO,
      updatedAt: nowISO,
    });
  }

  // Insert or revive one entry per PDF row in exact PDF order
  // Imported entries never touch the Wallet and never drive due dates.
  const addedRowEntryIds: string[] = [];
  const nextLiveEntries: LedgerEntry[] = [];
  let rowsAdded = 0;
  let rowsRevived = 0;
  let totalDebit = 0;
  let totalCredit = 0;

  for (let idx = 0; idx < rowDefs.length; idx++) {
    const def = rowDefs[idx];
    const existing = entryById.get(def.id);
    const rowCreatedAt = new Date(baseMs + idx).toISOString();
    const trimmedDetails = def.row.details.trim();

    if (existing && existing.deletedAt !== null) {
      rowsRevived += 1;
    } else {
      rowsAdded += 1;
    }

    if (def.type === 'gave_installment') {
      totalDebit += def.amount;
    } else {
      totalCredit += def.amount;
    }

    const nextEntry: LedgerEntry = {
      id: def.id,
      businessId: targetCustomer.businessId,
      customerId: targetCustomer.id,
      type: def.type,
      amount: def.amount,
      date: normalizeLocalDateISO(def.row.date, todayISO),
      ...(trimmedDetails ? { note: trimmedDetails } : {}),
      source: 'digikhata_import',
      createdAt: existing?.createdAt || rowCreatedAt,
      updatedAt: nowISO,
      deletedAt: null,
      ...(existing && existing.deletedAt !== null
        ? { restoredAt: nowISO }
        : existing?.restoredAt
          ? { restoredAt: existing.restoredAt }
          : {}),
    };

    ledgerStore.put(nextEntry);
    addedRowEntryIds.push(nextEntry.id);
    nextLiveEntries.push(nextEntry);
  }

  // Recalculate cached customer fields without changing customer.updatedAt
  if (importMode !== 'new_customer') {
    recalculateCustomerCachedFieldsPreservingUpdatedAt(
      custStore,
      targetCustomer,
      nextLiveEntries,
      todayISO
    );
  }

  const undoRecord: DigiKhataPdfImportUndoRecord = {
    importedAt: nowISO,
    businessId: targetCustomer.businessId,
    customerId: targetCustomer.id,
    customerName: targetCustomer.name,
    fileName,
    mode: importMode,
    createdCustomer: importMode === 'new_customer',
    replacedOpeningEntryIds,
    addedRowEntryIds,
    rowsCount: addedRowEntryIds.length,
    rowsAdded,
    rowsRevived,
    openingCount: replacedOpeningEntryIds.length,
    totalDebit,
    totalCredit,
    finalBalance: finalSignedBalance,
  };

  if (!skipUndoMeta) {
    metaStore.put({ key: DIGIKHATA_PDF_UNDO_META_KEY, value: undoRecord });
  }

  await txDone(tx);
  return { ok: true, undoRecord };
}

/**
 * Undoes the last saved DigiKhata PDF import (single file OR entire bulk batch):
 * soft-deletes imported PDF rows, restores any replaced opening entries, and removes
 * newly created customers that have no other non-deleted entries, in ONE transaction.
 */
export async function undoLastDigiKhataPdfImport(): Promise<UndoDigiKhataPdfImportResult> {
  const db = await openDatabase();
  const tx = db.transaction(['customers', 'ledgerEntries', 'meta'], 'readwrite');
  const custStore = tx.objectStore('customers');
  const ledgerStore = tx.objectStore('ledgerEntries');
  const metaStore = tx.objectStore('meta');

  const metaRec = await reqToPromise<{ key: string; value: DigiKhataPdfImportUndoRecord } | undefined>(
    metaStore.get(DIGIKHATA_PDF_UNDO_META_KEY)
  );
  const undoRecord = metaRec?.value;
  if (!undoRecord) {
    await txDone(tx);
    return { ok: false };
  }

  const items =
    undoRecord.batchItems && undoRecord.batchItems.length > 0
      ? undoRecord.batchItems
      : [undoRecord];

  const [allCustomers, allEntries] = await Promise.all([
    reqToPromise<Customer[]>(custStore.getAll()),
    reqToPromise<LedgerEntry[]>(ledgerStore.getAll()),
  ]);

  const customerById = new Map<string, Customer>();
  for (const c of allCustomers) customerById.set(c.id, c);

  const entryById = new Map<string, LedgerEntry>();
  for (const e of allEntries) entryById.set(e.id, e);

  const nowISO = new Date().toISOString();
  const addedIdSet = new Set<string>();
  const openingIdSet = new Set<string>();
  const createdCustomerIds = new Set<string>();
  const touchedCustomerIds = new Set<string>();

  for (const item of items) {
    touchedCustomerIds.add(item.customerId);
    if (item.createdCustomer) createdCustomerIds.add(item.customerId);
    for (const id of item.addedRowEntryIds) addedIdSet.add(id);
    for (const id of item.replacedOpeningEntryIds) openingIdSet.add(id);
  }

  let softDeletedRowsCount = 0;
  for (const id of addedIdSet) {
    const entry = entryById.get(id);
    if (entry && !entry.deletedAt) {
      const next: LedgerEntry = { ...entry, deletedAt: nowISO, updatedAt: nowISO };
      ledgerStore.put(next);
      entryById.set(id, next);
      softDeletedRowsCount += 1;
    }
  }

  let restoredOpeningCount = 0;
  for (const id of openingIdSet) {
    const entry = entryById.get(id);
    if (entry && entry.deletedAt !== null) {
      const next: LedgerEntry = {
        ...entry,
        deletedAt: null,
        updatedAt: nowISO,
        restoredAt: nowISO,
      };
      ledgerStore.put(next);
      entryById.set(id, next);
      restoredOpeningCount += 1;
    }
  }

  const todayISO = getLocalTodayISO();
  const liveEntriesByCustomer = new Map<string, LedgerEntry[]>();
  for (const e of entryById.values()) {
    if (!e.deletedAt) {
      const list = liveEntriesByCustomer.get(e.customerId);
      if (list) list.push(e);
      else liveEntriesByCustomer.set(e.customerId, [e]);
    }
  }

  let removedCustomersCount = 0;
  for (const cid of touchedCustomerIds) {
    const customer = customerById.get(cid);
    if (!customer || customer.deletedAt) continue;
    const liveEntries = liveEntriesByCustomer.get(cid) || [];
    if (createdCustomerIds.has(cid) && liveEntries.length === 0) {
      custStore.put({
        ...customer,
        deletedAt: nowISO,
        updatedAt: nowISO,
      });
      removedCustomersCount += 1;
    } else {
      recalculateCustomerCachedFieldsPreservingUpdatedAt(
        custStore,
        customer,
        liveEntries,
        todayISO
      );
    }
  }

  metaStore.delete(DIGIKHATA_PDF_UNDO_META_KEY);

  await txDone(tx);
  return {
    ok: true,
    customerName: undoRecord.customerName,
    restoredOpeningCount,
    softDeletedRowsCount,
    removedCustomer: removedCustomersCount > 0,
    removedCustomersCount,
    batchCount: items.length,
  };
}

/**
 * Dev-only helper: creates (or resets to live) fake test customer "فرضی گاہک"
 * with balance 0 and two reconciled opening entries (le_dk_test_*, 1000 debit & 1000 credit).
 */
export async function createFakeDigiKhataTestCustomer(
  businessId: string
): Promise<{ customer: Customer; created: boolean }> {
  const db = await openDatabase();
  const tx = db.transaction(['customers', 'ledgerEntries'], 'readwrite');
  const custStore = tx.objectStore('customers');
  const ledgerStore = tx.objectStore('ledgerEntries');

  const todayISO = getLocalTodayISO();
  const baseMs = Date.now();
  const nowISO = new Date(baseMs).toISOString();

  const custId = `cust_dk_test_${stableHashHex(`test_cust:${businessId}`)}`;
  const debitId = `le_dk_test_${stableHashHex(`test_entry:${businessId}:debit`)}`;
  const creditId = `le_dk_test_${stableHashHex(`test_entry:${businessId}:credit`)}`;

  const [existingCust, existingDebit, existingCredit] = await Promise.all([
    reqToPromise<Customer | undefined>(custStore.get(custId)),
    reqToPromise<LedgerEntry | undefined>(ledgerStore.get(debitId)),
    reqToPromise<LedgerEntry | undefined>(ledgerStore.get(creditId)),
  ]);
  const created = !existingCust;

  const customer: Customer = {
    id: custId,
    businessId,
    name: 'فرضی گاہک',
    phone: '',
    address: '',
    cnic: '',
    guarantorName: '',
    guarantorPhone: '',
    createdAt: existingCust?.createdAt || nowISO,
    updatedAt: nowISO,
    deletedAt: null,
    ...(existingCust?.deletedAt
      ? { restoredAt: nowISO }
      : existingCust?.restoredAt
        ? { restoredAt: existingCust.restoredAt }
        : {}),
  };

  const debitEntry: LedgerEntry = {
    id: debitId,
    businessId,
    customerId: custId,
    type: 'gave_installment',
    amount: 1000,
    date: todayISO,
    note: RECONCILED_OPENING_DEBIT_NOTE,
    source: 'digikhata_import',
    createdAt: existingDebit?.createdAt || nowISO,
    updatedAt: nowISO,
    deletedAt: null,
    ...(existingDebit?.deletedAt
      ? { restoredAt: nowISO }
      : existingDebit?.restoredAt
        ? { restoredAt: existingDebit.restoredAt }
        : {}),
  };

  const creditEntry: LedgerEntry = {
    id: creditId,
    businessId,
    customerId: custId,
    type: 'got',
    amount: 1000,
    date: todayISO,
    note: RECONCILED_OPENING_CREDIT_NOTE,
    source: 'digikhata_import',
    method: 'cash',
    createdAt: existingCredit?.createdAt || new Date(baseMs + 1).toISOString(),
    updatedAt: nowISO,
    deletedAt: null,
    ...(existingCredit?.deletedAt
      ? { restoredAt: nowISO }
      : existingCredit?.restoredAt
        ? { restoredAt: existingCredit.restoredAt }
        : {}),
  };

  custStore.put(customer);
  ledgerStore.put(debitEntry);
  ledgerStore.put(creditEntry);

  await txDone(tx);
  return { customer, created };
}
