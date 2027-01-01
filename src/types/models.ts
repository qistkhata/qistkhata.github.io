export type Language = 'ur' | 'roman' | 'en' | 'ps';

export type UrduFontStyle = 'nastaliq' | 'simple';

export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa' | 'bank';

export type InstallmentStatus = 'pending' | 'partial' | 'paid';

export type LedgerEntryType = 'gave_installment' | 'gave_cash' | 'got';

export type SupplierEntryType = 'purchase' | 'payment';

export type ShopType = 'installment' | 'cash_simple';

export interface Business {
  id: string;
  name: string;
  phone: string;
  address?: string;
  shopType?: ShopType;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  whatsappPhone?: string;
  address: string;
  cnic: string;
  guarantorName: string;
  guarantorPhone: string;
  monthlyInstallment?: number;
  firstDueDate?: string; // YYYY-MM-DD (anchor date for calculating next due date from paid installments)
  nextDueDate?: string; // YYYY-MM-DD
  /** Separate user-saved installment plan (never cleared or overwritten by reconciliation) */
  savedPlanMonthly?: number;
  savedPlanFirstDueDate?: string; // YYYY-MM-DD
  savedPlanSetAt?: string; // ISO timestamp when the plan was saved
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export interface EntryItem {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
  stockItemId?: string;
  /** Purchase price per unit snapshotted at the time of sale (customer bills only; never shown on receipts/PDF/WhatsApp/SMS) */
  unitCost?: number;
}

export interface LedgerEntry {
  id: string;
  businessId: string;
  customerId: string;
  type: LedgerEntryType;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  items?: EntryItem[];
  method?: PaymentMethod;
  isAdvance?: boolean;
  linkedEntryId?: string;
  receiptNo?: string;
  /** Snapshot fields for bills & receipts showing previous balance breakdown */
  previousBalance?: number;
  advanceAmount?: number;
  monthlyInstallmentSnapshot?: number;
  firstDueDate?: string; // YYYY-MM-DD (first installment due date for this sale's own plan)
  /** Optional profit/cost tracking for installment & cash sales */
  costPrice?: number;
  markupAmount?: number;
  installmentMonths?: number;
  isUdhaar?: boolean;
  source?: 'digikhata_import';
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export interface SupplierEntry {
  id: string;
  businessId: string;
  supplierId: string;
  type: SupplierEntryType;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  items?: EntryItem[];
  method?: PaymentMethod;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export interface StockItem {
  id: string;
  businessId: string;
  name: string; // required, only required field
  company?: string;
  category?: string;
  unit?: string;
  size?: string; // size or pack, optional
  openingQty?: number; // decimals allowed
  purchasePrice?: number;
  salePrice?: number;
  lowStockLimit?: number; // default 5
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export type WalletAccountType = 'cash' | 'bank' | 'mobile' | 'other';

export interface WalletAccount {
  id: string;
  name: string;
  type: WalletAccountType;
  openingBalance: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export type WalletCategoryKind = 'in' | 'out';

export interface WalletCategory {
  id: string;
  kind: WalletCategoryKind;
  name: string;
  isDefault: boolean;
  isSystem?: boolean;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
}

export type WalletEntryKind = 'in' | 'out' | 'transfer';

export type WalletEntrySource = 'manual' | 'business';

export type WalletLinkedType = 'ledgerEntry' | 'purchase' | 'supplierPayment';

export interface WalletEntry {
  id: string;
  kind: WalletEntryKind;
  accountId: string;
  toAccountId?: string;
  amount: number;
  categoryId?: string;
  note?: string;
  date: string; // local YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  restoredAt?: string | null;
  source: WalletEntrySource;
  linkedType?: WalletLinkedType;
  linkedId?: string;
  businessId?: string;
}

/** Legacy v1 types kept strictly for automatic migration & restoring older v1 backups */
export interface LegacySale {
  id: string;
  customerId: string;
  itemName: string;
  cashPrice: number;
  installmentPrice: number;
  advanceAmount: number;
  months: number;
  monthlyAmount: number;
  startDate: string;
  firstDueDate: string;
  status: 'active' | 'completed';
  notes?: string;
  createdAt: string;
}

export interface LegacyInstallment {
  id: string;
  saleId: string;
  customerId: string;
  installmentNo: number;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  status: InstallmentStatus;
  paidAt?: string;
}

export interface LegacyPayment {
  id: string;
  receiptNo: string;
  saleId: string;
  customerId: string;
  installmentId?: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  note?: string;
  isAdvance?: boolean;
  createdAt: string;
}

export interface AppSettings {
  shopName: string;
  shopPhone: string;
  activeBusinessId?: string;
  language: Language;
  urduFont?: UrduFontStyle;
  pinEnabled: boolean;
  pinHash?: string;
  pinSalt?: string;
  backupPasswordEnabled: boolean;
  /** Stored locally in IndexedDB so one-tap backup can encrypt seamlessly; never uploaded. */
  backupPassword?: string;
  lastBackupAt?: string;
  autoSyncEnabled?: boolean;
  googleAccountEmail?: string;
  googleAccountName?: string;
  entriesSinceLastBackup: number;
  remindEvery20Entries: boolean;
  onboardingCompleted: boolean;
  nextReceiptSeq: number;
  deviceId?: string;
  deviceReceiptSeqs?: Record<string, number>;
  migratedToLedgerV2?: boolean;
  walletLinkBusiness?: boolean;
  walletDefaultBusinessAccountId?: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AppDataSnapshot {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems?: StockItem[];
  walletAccounts: WalletAccount[];
  walletCategories: WalletCategory[];
  walletEntries: WalletEntry[];
  settings: AppSettings;
}

export interface BackupPayloadV2 {
  app: 'qist-khata';
  schemaVersion: 2;
  exportedAt: string;
  data: {
    businesses: Business[];
    customers: Customer[];
    ledgerEntries: LedgerEntry[];
    suppliers?: Supplier[];
    supplierEntries?: SupplierEntry[];
    stockItems?: StockItem[];
    walletAccounts?: WalletAccount[];
    walletCategories?: WalletCategory[];
    walletEntries?: WalletEntry[];
    settings: Pick<
      AppSettings,
      | 'shopName'
      | 'shopPhone'
      | 'activeBusinessId'
      | 'language'
      | 'urduFont'
      | 'remindEvery20Entries'
      | 'nextReceiptSeq'
      | 'deviceReceiptSeqs'
      | 'walletLinkBusiness'
      | 'walletDefaultBusinessAccountId'
      | 'updatedAt'
      | 'deletedAt'
    >;
  };
}

export interface BackupPayloadV1 {
  app: 'qist-khata';
  schemaVersion: 1;
  exportedAt: string;
  data: {
    customers: Array<Omit<Customer, 'businessId'> & { businessId?: string }>;
    sales: LegacySale[];
    installments: LegacyInstallment[];
    payments: LegacyPayment[];
    settings: Pick<
      AppSettings,
      'shopName' | 'shopPhone' | 'language' | 'remindEvery20Entries' | 'nextReceiptSeq'
    >;
  };
}

export type BackupPayload = BackupPayloadV2 | BackupPayloadV1;

export interface EncryptedBackupEnvelope {
  app: 'qist-khata';
  encrypted: true;
  algorithm: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  modifiedTime?: string;
  size: number;
  version?: string;
  headRevisionId?: string;
  etag?: string;
  isCanonical?: boolean;
}

export type ActiveTab =
  | 'dashboard'
  | 'customers'
  | 'suppliers'
  | 'stock'
  | 'wallet'
  | 'calculator'
  | 'reports'
  | 'settings';
