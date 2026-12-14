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
  WalletAccount,
  WalletCategory,
  WalletEntry,
  WalletLinkedType,
} from '../types/models';
import { getLocalTodayISO, normalizeLocalDateISO } from '../utils/localDate';

const DB_NAME = 'QistKhataDB';
const DB_VERSION = 5;
export const CURRENT_DB_DATA_VERSION = 6;

export const DEFAULT_WALLET_ACCOUNT_ID = 'wa_cash_default';
export const WALLET_SYS_CAT_BIZ_COLLECTION = 'wcat_sys_biz_collection';
export const WALLET_SYS_CAT_BIZ_PAYMENT = 'wcat_sys_biz_payment';

export const DEFAULT_WALLET_CATEGORIES: WalletCategory[] = [
  { id: 'wcat_in_salary', kind: 'in', name: 'Salary', isDefault: true },
  { id: 'wcat_in_gift', kind: 'in', name: 'Gift', isDefault: true },
  { id: 'wcat_in_prize', kind: 'in', name: 'Prize / Reward', isDefault: true },
  { id: 'wcat_in_business_withdrawal', kind: 'in', name: 'Business withdrawal', isDefault: true },
  { id: 'wcat_in_other', kind: 'in', name: 'Other', isDefault: true },
  {
    id: WALLET_SYS_CAT_BIZ_COLLECTION,
    kind: 'in',
    name: 'Business collection',
    isDefault: true,
    isSystem: true,
  },
  { id: 'wcat_out_food', kind: 'out', name: 'Food', isDefault: true },
  { id: 'wcat_out_household', kind: 'out', name: 'Household', isDefault: true },
  { id: 'wcat_out_bills', kind: 'out', name: 'Bills', isDefault: true },
  { id: 'wcat_out_fuel', kind: 'out', name: 'Fuel / Transport', isDefault: true },
  { id: 'wcat_out_education', kind: 'out', name: 'Education', isDefault: true },
  { id: 'wcat_out_charity', kind: 'out', name: 'Charity (Sadqa)', isDefault: true },
  { id: 'wcat_out_medical', kind: 'out', name: 'Medical', isDefault: true },
  { id: 'wcat_out_other', kind: 'out', name: 'Other', isDefault: true },
  {
    id: WALLET_SYS_CAT_BIZ_PAYMENT,
    kind: 'out',
    name: 'Business purchase / supplier payment',
    isDefault: true,
    isSystem: true,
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
  entriesSinceLastBackup: 0,
  remindEvery20Entries: true,
  onboardingCompleted: false,
  nextReceiptSeq: 1,
  migratedToLedgerV2: true,
  walletLinkBusiness: true,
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
            id: 'biz_default_1',
            name: (params.shopName || '').trim() || 'قسط کھاتہ',
            phone: (params.shopPhone || '').trim(),
            createdAt: nowISO,
            updatedAt: nowISO,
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
    };
  });

  return { businesses, customers, ledgerEntries, primaryBusinessId };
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
    walletAccounts,
    walletCategories,
    walletEntries,
    legacySales,
    legacyInsts,
    legacyPayments,
    settingsRecord,
    dbVersionRecord,
  ] = await Promise.all([
    reqToPromise<Business[]>(tx.objectStore('businesses').getAll()),
    reqToPromise<Array<Omit<Customer, 'businessId'> & { businessId?: string }>>(
      tx.objectStore('customers').getAll()
    ),
    reqToPromise<LedgerEntry[]>(tx.objectStore('ledgerEntries').getAll()),
    reqToPromise<Supplier[]>(tx.objectStore('suppliers').getAll()),
    reqToPromise<SupplierEntry[]>(tx.objectStore('supplierEntries').getAll()),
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
  ]);

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsRecord?.value || {}),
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
        createdAt: new Date().toISOString(),
        data: {
          businesses: businesses || [],
          customers: rawCustomers || [],
          ledgerEntries: ledgerEntries || [],
          suppliers: suppliers || [],
          supplierEntries: supplierEntries || [],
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
          migrated.businesses.some((b) => b.id === nextSettings.activeBusinessId)
            ? nextSettings.activeBusinessId
            : migrated.primaryBusinessId,
        shopName: migrated.businesses[0].name,
        shopPhone: migrated.businesses[0].phone,
        onboardingCompleted: true,
        migratedToLedgerV2: true,
      };
    }

    // Ensure consistent businessId references without dropping any record
    const fallbackBizId = nextBusinesses[0]?.id;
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
        !nextBusinesses.some((b) => b.id === nextSettings.activeBusinessId)
      ) {
        nextSettings.activeBusinessId = fallbackBizId;
      }
    }

    // 2b. Migrate existing wallet entries with defaults (never copy old ledger entries)
    const nextWalletCategories: WalletCategory[] = [...(walletCategories || [])];
    const existingCatMap = new Map(nextWalletCategories.map((c) => [c.id, c]));
    for (const defCat of DEFAULT_WALLET_CATEGORIES) {
      if (defCat.isSystem) {
        const existing = existingCatMap.get(defCat.id);
        if (!existing || !existing.isSystem) {
          const updatedCat = { ...defCat };
          if (existing) {
            const idx = nextWalletCategories.findIndex((c) => c.id === defCat.id);
            if (idx >= 0) nextWalletCategories[idx] = updatedCat;
          } else {
            nextWalletCategories.push(updatedCat);
          }
        }
      }
    }

    const nextWalletEntries: WalletEntry[] = (walletEntries || []).map((we) => ({
      ...we,
      source: we.source === 'business' ? 'business' : 'manual',
    }));

    if (nextSettings.walletLinkBusiness === undefined) {
      nextSettings.walletLinkBusiness = true;
    }

    // 3. Commit upgraded records + new dbVersion atomically
    const writeTx = db.transaction(
      [
        'businesses',
        'customers',
        'ledgerEntries',
        'suppliers',
        'supplierEntries',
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
    const wCatStore = writeTx.objectStore('walletCategories');
    const wEntryStore = writeTx.objectStore('walletEntries');
    const metaStore = writeTx.objectStore('meta');

    for (const b of nextBusinesses) bizStore.put(b);
    for (const c of nextCustomers) custStore.put(c);
    for (const e of nextLedgerEntries) entryStore.put(e);
    for (const s of nextSuppliers) supStore.put(s);
    for (const se of nextSupplierEntries) supEntryStore.put(se);
    for (const wc of nextWalletCategories) wCatStore.put(wc);
    for (const we of nextWalletEntries) wEntryStore.put(we);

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
      walletAccounts: walletAccounts || [],
      walletCategories: nextWalletCategories,
      walletEntries: nextWalletEntries,
      settings: nextSettings,
    };
  }

  // Ensure activeBusinessId points to an existing business if businesses exist
  if (
    businesses.length > 0 &&
    (!settings.activeBusinessId || !businesses.some((b) => b.id === settings.activeBusinessId))
  ) {
    settings.activeBusinessId = businesses[0].id;
  }

  return {
    businesses: businesses || [],
    customers: (rawCustomers as Customer[]) || [],
    ledgerEntries: ledgerEntries || [],
    suppliers: suppliers || [],
    supplierEntries: supplierEntries || [],
    walletAccounts: walletAccounts || [],
    walletCategories: walletCategories || [],
    walletEntries: (walletEntries || []).map((we) => ({
      ...we,
      source: we.source === 'business' ? 'business' : 'manual',
    })),
    settings,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['meta'], 'readwrite');
  tx.objectStore('meta').put({ key: 'settings', value: settings });
  await txDone(tx);
}

export async function saveBusiness(
  business: Business,
  makeActive = false
): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(['businesses', 'meta'], 'readwrite');
  tx.objectStore('businesses').put(business);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const isActive = makeActive || !cur.activeBusinessId || cur.activeBusinessId === business.id;
  const nextSettings: AppSettings = {
    ...cur,
    activeBusinessId: isActive ? business.id : cur.activeBusinessId,
    shopName: isActive ? business.name : cur.shopName,
    shopPhone: isActive ? business.phone : cur.shopPhone,
    onboardingCompleted: true,
    migratedToLedgerV2: true,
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
  const accStore = tx.objectStore('walletAccounts');
  const catStore = tx.objectStore('walletCategories');
  const [accounts, categories] = await Promise.all([
    reqToPromise<WalletAccount[]>(accStore.getAll()),
    reqToPromise<WalletCategory[]>(catStore.getAll()),
  ]);

  const list = [...(accounts || [])];
  if (list.length === 0) {
    const defAcc: WalletAccount = {
      id: DEFAULT_WALLET_ACCOUNT_ID,
      name: 'Cash in hand',
      type: 'cash',
      openingBalance: 0,
      createdAt: new Date().toISOString(),
    };
    accStore.put(defAcc);
    list.push(defAcc);
  }

  const existingCatIds = new Set((categories || []).map((c) => c.id));
  for (const defCat of DEFAULT_WALLET_CATEGORIES) {
    if (!existingCatIds.has(defCat.id)) {
      catStore.put(defCat);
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
 * Internal helper: deletes every wallet entry linked to (linkedType, linkedId).
 */
async function deleteLinkedWalletEntriesInTx(
  tx: IDBTransaction,
  linkedType: WalletLinkedType,
  linkedId: string
): Promise<void> {
  const store = tx.objectStore('walletEntries');
  const matches = await findLinkedWalletEntriesInTx(tx, linkedType, linkedId);
  for (const m of matches) {
    store.delete(m.id);
  }
}

/**
 * Internal helper: upserts at most ONE wallet entry for (linkedType, linkedId).
 * Never creates duplicates; removes any extras if present.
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
    for (const m of matches) store.delete(m.id);
    return;
  }

  const existing = matches[0];
  // Remove any accidental duplicates
  for (let i = 1; i < matches.length; i++) {
    store.delete(matches[i].id);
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
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
      'walletEntries',
      'meta',
    ],
    'readwrite'
  );

  tx.objectStore('businesses').delete(businessId);

  const customers = await reqToPromise<Customer[]>(
    tx.objectStore('customers').index('by_business').getAll(businessId)
  );
  for (const c of customers) tx.objectStore('customers').delete(c.id);

  const entries = await reqToPromise<LedgerEntry[]>(
    tx.objectStore('ledgerEntries').index('by_business').getAll(businessId)
  );
  for (const e of entries) {
    tx.objectStore('ledgerEntries').delete(e.id);
    await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', e.id);
  }

  const suppliers = await reqToPromise<Supplier[]>(
    tx.objectStore('suppliers').index('by_business').getAll(businessId)
  );
  for (const s of suppliers) tx.objectStore('suppliers').delete(s.id);

  const supEntries = await reqToPromise<SupplierEntry[]>(
    tx.objectStore('supplierEntries').index('by_business').getAll(businessId)
  );
  for (const se of supEntries) {
    tx.objectStore('supplierEntries').delete(se.id);
    await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', se.id);
    await deleteLinkedWalletEntriesInTx(tx, 'purchase', se.id);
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
  const tx = db.transaction(['customers', 'meta'], 'readwrite');
  tx.objectStore('customers').put(customer);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteCustomerCascade(customerId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['customers', 'ledgerEntries', 'walletEntries'], 'readwrite');

  tx.objectStore('customers').delete(customerId);

  const entries = await reqToPromise<LedgerEntry[]>(
    tx.objectStore('ledgerEntries').index('by_customer').getAll(customerId)
  );
  for (const e of entries) {
    tx.objectStore('ledgerEntries').delete(e.id);
    await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', e.id);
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
    entryStore.put(entry);
  }
  tx.objectStore('customers').put(params.updatedCustomer);

  // Sync actual money received (I GOT, cash sale, or advance > 0) into Wallet atomically
  if (params.walletSync?.enabled && params.walletSync.accountId) {
    const cashEntries = params.entries.filter(
      (e) => (e.type === 'got' || e.type === 'gave_cash') && e.amount > 0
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
        });
      }
    }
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
    nextReceiptSeq: cur.nextReceiptSeq + params.receiptCountDelta,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteLedgerEntry(entryIds: string[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['ledgerEntries', 'walletEntries'], 'readwrite');
  const store = tx.objectStore('ledgerEntries');
  for (const id of entryIds) {
    store.delete(id);
    await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', id);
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
  const tx = db.transaction(
    ['ledgerEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'],
    'readwrite'
  );
  tx.objectStore('ledgerEntries').put(entry);

  const isCashReceiving =
    (entry.type === 'got' || entry.type === 'gave_cash') && entry.amount > 0;
  const existingLinked = await findLinkedWalletEntriesInTx(tx, 'ledgerEntry', entry.id);

  if (existingLinked.length > 0) {
    if (isCashReceiving) {
      const fallbackAccId = await ensureWalletInfraInTx(
        tx,
        existingLinked[0].accountId || walletSync?.defaultAccountId
      );
      await upsertLinkedWalletEntryInTx(tx, {
        linkedType: 'ledgerEntry',
        linkedId: entry.id,
        businessId: entry.businessId,
        kind: 'in',
        categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
        amount: entry.amount,
        date: entry.date,
        note: buildLinkedWalletNote(walletSync?.customerName || '', entry.note),
        accountId: fallbackAccId,
        createdAt: entry.createdAt,
        preserveExistingAccount: true,
      });
    } else {
      await deleteLinkedWalletEntriesInTx(tx, 'ledgerEntry', entry.id);
    }
  } else if (isCashReceiving && walletSync?.linkEnabled) {
    const targetAccountId = await ensureWalletInfraInTx(tx, walletSync.defaultAccountId);
    await upsertLinkedWalletEntryInTx(tx, {
      linkedType: 'ledgerEntry',
      linkedId: entry.id,
      businessId: entry.businessId,
      kind: 'in',
      categoryId: WALLET_SYS_CAT_BIZ_COLLECTION,
      amount: entry.amount,
      date: entry.date,
      note: buildLinkedWalletNote(walletSync.customerName, entry.note),
      accountId: targetAccountId,
      createdAt: entry.createdAt,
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
  const tx = db.transaction(['suppliers', 'meta'], 'readwrite');
  tx.objectStore('suppliers').put(supplier);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    onboardingCompleted: true,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteSupplierCascade(supplierId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['suppliers', 'supplierEntries', 'walletEntries'], 'readwrite');

  tx.objectStore('suppliers').delete(supplierId);

  const entries = await reqToPromise<SupplierEntry[]>(
    tx.objectStore('supplierEntries').index('by_supplier').getAll(supplierId)
  );
  for (const e of entries) {
    tx.objectStore('supplierEntries').delete(e.id);
    await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', e.id);
    await deleteLinkedWalletEntriesInTx(tx, 'purchase', e.id);
  }

  await txDone(tx);
}

export async function saveSupplierEntry(
  entry: SupplierEntry,
  walletSync?: {
    enabled: boolean;
    accountId: string | null;
    supplierName: string;
  }
): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(
    ['supplierEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'],
    'readwrite'
  );
  tx.objectStore('supplierEntries').put(entry);

  // Only actual money paid (supplier payment) creates a Wallet Money Out entry; credit purchases create nothing.
  if (
    entry.type === 'payment' &&
    entry.amount > 0 &&
    walletSync?.enabled &&
    walletSync.accountId
  ) {
    const targetAccountId = await ensureWalletInfraInTx(tx, walletSync.accountId);
    await upsertLinkedWalletEntryInTx(tx, {
      linkedType: 'supplierPayment',
      linkedId: entry.id,
      businessId: entry.businessId,
      kind: 'out',
      categoryId: WALLET_SYS_CAT_BIZ_PAYMENT,
      amount: entry.amount,
      date: entry.date,
      note: buildLinkedWalletNote(walletSync.supplierName, entry.note),
      accountId: targetAccountId,
      createdAt: entry.createdAt,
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
  }
): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(
    ['supplierEntries', 'walletAccounts', 'walletCategories', 'walletEntries', 'meta'],
    'readwrite'
  );
  tx.objectStore('supplierEntries').put(entry);

  const isPayment = entry.type === 'payment' && entry.amount > 0;
  const existingPaymentLinks = await findLinkedWalletEntriesInTx(
    tx,
    'supplierPayment',
    entry.id
  );

  if (existingPaymentLinks.length > 0) {
    if (isPayment) {
      const fallbackAccId = await ensureWalletInfraInTx(
        tx,
        existingPaymentLinks[0].accountId || walletSync?.defaultAccountId
      );
      await upsertLinkedWalletEntryInTx(tx, {
        linkedType: 'supplierPayment',
        linkedId: entry.id,
        businessId: entry.businessId,
        kind: 'out',
        categoryId: WALLET_SYS_CAT_BIZ_PAYMENT,
        amount: entry.amount,
        date: entry.date,
        note: buildLinkedWalletNote(walletSync?.supplierName || '', entry.note),
        accountId: fallbackAccId,
        createdAt: entry.createdAt,
        preserveExistingAccount: true,
      });
    } else {
      await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', entry.id);
    }
  } else if (isPayment && walletSync?.linkEnabled) {
    const targetAccountId = await ensureWalletInfraInTx(tx, walletSync.defaultAccountId);
    await upsertLinkedWalletEntryInTx(tx, {
      linkedType: 'supplierPayment',
      linkedId: entry.id,
      businessId: entry.businessId,
      kind: 'out',
      categoryId: WALLET_SYS_CAT_BIZ_PAYMENT,
      amount: entry.amount,
      date: entry.date,
      note: buildLinkedWalletNote(walletSync.supplierName, entry.note),
      accountId: targetAccountId,
      createdAt: entry.createdAt,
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
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteSupplierEntry(entryId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['supplierEntries', 'walletEntries'], 'readwrite');
  tx.objectStore('supplierEntries').delete(entryId);
  await deleteLinkedWalletEntriesInTx(tx, 'supplierPayment', entryId);
  await deleteLinkedWalletEntriesInTx(tx, 'purchase', entryId);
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
  const tx = db.transaction(['walletAccounts', 'walletCategories'], 'readwrite');
  const accStore = tx.objectStore('walletAccounts');
  const catStore = tx.objectStore('walletCategories');

  const [existingAccounts, existingCategories] = await Promise.all([
    reqToPromise<WalletAccount[]>(accStore.getAll()),
    reqToPromise<WalletCategory[]>(catStore.getAll()),
  ]);

  const accounts = [...(existingAccounts || [])];
  if (accounts.length === 0) {
    const defaultAccount: WalletAccount = {
      id: DEFAULT_WALLET_ACCOUNT_ID,
      name: 'Cash in hand',
      type: 'cash',
      openingBalance: 0,
      createdAt: new Date().toISOString(),
    };
    accStore.put(defaultAccount);
    accounts.push(defaultAccount);
  }

  const categories = [...(existingCategories || [])];
  const existingCatIds = new Set(categories.map((c) => c.id));
  for (const defCat of DEFAULT_WALLET_CATEGORIES) {
    if (!existingCatIds.has(defCat.id)) {
      catStore.put(defCat);
      categories.push(defCat);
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
  const tx = db.transaction(['walletAccounts', 'meta'], 'readwrite');
  tx.objectStore('walletAccounts').put(account);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + (incrementBackupCounter ? 1 : 0),
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteWalletAccount(accountId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['walletAccounts'], 'readwrite');
  tx.objectStore('walletAccounts').delete(accountId);
  await txDone(tx);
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
  const tx = db.transaction(['walletCategories'], 'readwrite');
  tx.objectStore('walletCategories').put(category);
  await txDone(tx);
}

export async function deleteWalletCategory(categoryId: string): Promise<void> {
  if (
    categoryId === WALLET_SYS_CAT_BIZ_COLLECTION ||
    categoryId === WALLET_SYS_CAT_BIZ_PAYMENT
  ) {
    return;
  }
  const db = await openDatabase();
  const tx = db.transaction(['walletCategories'], 'readwrite');
  tx.objectStore('walletCategories').delete(categoryId);
  await txDone(tx);
}

export async function saveWalletEntry(entry: WalletEntry): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(['walletEntries', 'meta'], 'readwrite');
  tx.objectStore('walletEntries').put(entry);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const cur = { ...DEFAULT_SETTINGS, ...(existing?.value || {}) };
  const nextSettings: AppSettings = {
    ...cur,
    entriesSinceLastBackup: cur.entriesSinceLastBackup + 1,
  };
  metaStore.put({ key: 'settings', value: nextSettings });

  await txDone(tx);
  return nextSettings;
}

export async function deleteWalletEntry(entryId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['walletEntries'], 'readwrite');
  const store = tx.objectStore('walletEntries');
  const existing = await reqToPromise<WalletEntry | undefined>(store.get(entryId));
  if (existing && existing.source === 'business') {
    await txDone(tx);
    return;
  }
  store.delete(entryId);
  await txDone(tx);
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
  walletAccounts?: WalletAccount[];
  walletCategories?: WalletCategory[];
  walletEntries?: WalletEntry[];
  settingsPatch?: Partial<AppSettings>;
}): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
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

  for (const b of data.businesses) tx.objectStore('businesses').put(b);
  for (const c of data.customers) tx.objectStore('customers').put(c);
  for (const e of data.ledgerEntries) tx.objectStore('ledgerEntries').put(e);
  for (const s of data.suppliers || []) tx.objectStore('suppliers').put(s);
  for (const se of data.supplierEntries || []) tx.objectStore('supplierEntries').put(se);
  for (const wa of data.walletAccounts || []) tx.objectStore('walletAccounts').put(wa);
  for (const wc of data.walletCategories || []) tx.objectStore('walletCategories').put(wc);
  for (const we of data.walletEntries || []) tx.objectStore('walletEntries').put(we);

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  const activeBiz =
    data.businesses.find((b) => b.id === data.settingsPatch?.activeBusinessId) ||
    data.businesses[0];

  const nextSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(existing?.value || {}),
    ...(data.settingsPatch || {}),
    activeBusinessId: activeBiz?.id,
    shopName: activeBiz?.name || data.settingsPatch?.shopName || DEFAULT_SETTINGS.shopName,
    shopPhone: activeBiz?.phone ?? data.settingsPatch?.shopPhone ?? '',
    onboardingCompleted: true,
    migratedToLedgerV2: true,
    entriesSinceLastBackup: 0,
  };
  metaStore.put({ key: 'settings', value: nextSettings });
  metaStore.put({ key: 'db_version', value: CURRENT_DB_DATA_VERSION });

  await txDone(tx);
  return nextSettings;
}

/**
 * Completely wipes all local business, customer, supplier, ledger, and wallet data
 * so the user can start a completely fresh ledger (0 customers, 0 suppliers, Rs. 0).
 * Preserves only the user's chosen UI language and Urdu font preference.
 */
export async function resetAllLocalData(): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      'businesses',
      'customers',
      'ledgerEntries',
      'suppliers',
      'supplierEntries',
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

  const metaStore = tx.objectStore('meta');
  const existing = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    metaStore.get('settings')
  );
  metaStore.delete('oauth_intent');

  const freshSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    language: existing?.value?.language || DEFAULT_SETTINGS.language,
    urduFont: existing?.value?.urduFont || DEFAULT_SETTINGS.urduFont,
  };
  metaStore.put({ key: 'settings', value: freshSettings });
  metaStore.put({ key: 'db_version', value: CURRENT_DB_DATA_VERSION });

  await txDone(tx);
  return freshSettings;
}

