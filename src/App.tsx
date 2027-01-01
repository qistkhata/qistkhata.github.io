import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  ChevronDown,
  FileSpreadsheet,
  Home,
  Keyboard,
  Package,
  RefreshCw,
  Settings,
  Truck,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { BillReceiptModal } from './components/BillReceiptModal';
import {
  BusinessFormModal,
  BusinessSwitcherModal,
} from './components/BusinessSwitcherModal';
import { ConfirmModal } from './components/ConfirmModal';
import { CustomerFormModal } from './components/CustomerFormModal';
import { IGaveSheet } from './components/IGaveSheet';
import { IGotSheet } from './components/IGotSheet';
import { SimpleCashBillSheet } from './components/SimpleCashBillSheet';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { Logo } from './components/Logo';
import { IOSInstallBanner, PWAInstallButton } from './components/PWAInstallButton';
import { LicenseLockScreen } from './components/LicenseLockScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { StockItemModal } from './components/StockItemModal';
import { SupplierEntrySheet } from './components/SupplierEntrySheet';
import { SupplierFormModal } from './components/SupplierFormModal';
import {
  DEFAULT_SETTINGS,
  deleteBusinessCascade,
  deleteCustomerCascade,
  deleteLedgerEntry,
  deleteStockItem,
  deleteSupplierCascade,
  deleteSupplierEntry,
  deleteWalletAccount,
  deleteWalletCategory,
  deleteWalletEntry,
  ensureWalletDefaults,
  filterActiveRecords,
  getAllData,
  mergeAndSaveSyncSnapshot,
  mergeReconciledDigiKhataImport,
  replaceAllData,
  requestPersistentStorage,
  resetAllLocalData,
  saveBusiness,
  saveCustomer,
  saveCustomerPlanUpdate,
  saveLedgerEntriesTransaction,
  saveSettings,
  saveStockItem,
  saveSupplier,
  saveSupplierEntry,
  saveWalletAccount,
  saveWalletCategory,
  saveWalletEntry,
  updateLedgerEntry,
  updateSaleLedgerEntryTransaction,
  updateSupplierEntry,
  updateSyncMetaAfterUpload,
} from './db/indexedDb';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWA';
import { getLanguageDir, getTranslations } from './i18n/translations';
import { CalculatorScreen } from './screens/CalculatorScreen';
import { CustomerLedgerScreen } from './screens/CustomerLedgerScreen';
import { CustomersScreen } from './screens/CustomersScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StockScreen } from './screens/StockScreen';
import { SupplierLedgerScreen } from './screens/SupplierLedgerScreen';
import { SuppliersScreen } from './screens/SuppliersScreen';
import { WalletScreen } from './screens/WalletScreen';
import {
  OAuthRedirectInitiatedError,
  checkOAuthRedirectCallback,
  clearDriveSession,
  deleteDriveBackupFiles,
  downloadDriveBackup,
  fetchDriveAccountInfo,
  findCanonicalSyncFilesWithServerTime,
  getActiveDriveToken,
  listDriveBackups,
  normalizeBackupPayload,
  readAllCanonicalSyncFiles,
  requestDriveAccessToken,
  unlockEncryptedBackup,
  upsertCanonicalSyncFile,
  verifyDriveServerClockWithFallback,
} from './services/googleDrive';
import type {
  ActiveTab,
  AppDataSnapshot,
  AppSettings,
  BackupPayload,
  Business,
  Customer,
  DriveBackupFile,
  EncryptedBackupEnvelope,
  Language,
  LedgerEntry,
  ShopType,
  StockItem,
  Supplier,
  SupplierEntry,
  SupplierEntryType,
  WalletAccount,
  WalletCategory,
  WalletEntry,
} from './types/models';
import {
  BACK_PRIORITY,
  installBackNavigation,
  isInternalHistoryState,
  replaceHistoryUrlSafe,
  useBackHandler,
} from './utils/backNavigation';
import {
  getBusinessShopType,
  getCustomerDisplayName,
  isCashCustomerId,
} from './utils/cashCustomer';
import {
  type DesktopShortcutAction,
  getTopOpenDialog,
  handleDialogFocusTrapKeyDown,
  isTypingTargetForShortcut,
  resolveDesktopShortcut,
} from './utils/desktopShortcuts';
import {
  type ParsedCsvBackup,
  downloadCsvFile,
  exportSnapshotToCsv,
} from './utils/csv';
import { type ParsedDigiKhataImport } from './utils/digikhataImport';
import { extractBusinessItemSuggestions } from './utils/itemSuggestions';
import {
  type BillSummaryParams,
  addMonthsISO,
  computeCustomerLedger,
  computeSupplierLedger,
  computeUpdatedPlanState,
  formatBytes,
  formatDateTime,
  formatPKR,
  generateId,
  getTodayISO,
} from './utils/formatters';
import { dismissStartupSplash, hasStartupSplash } from './utils/splash';
import { FullScreenUpdateOverlay } from './components/FullScreenUpdateOverlay';
import {
  type SwUpdateState,
  applySwUpdate,
  dismissSwUpdate,
  isSwUpdateWaitingOrApplying,
  subscribeSwUpdateState,
} from './utils/swUpdater';
import {
  type AutoSyncController,
  createAutoSyncController,
} from './utils/autoSyncController';
import { type NormalizedSyncPayload, mergeSyncData } from './utils/syncMerge';
import { getDefaultBusinessWalletAccountId } from './utils/wallet';
import {
  type LicenseStartupState,
  checkDeviceLicenseOnStartup,
  getOrCreateLicenseDeviceCode,
  isLicenseLockEnabled,
} from './utils/license';

const VALID_TABS: ReadonlySet<ActiveTab> = new Set<ActiveTab>([
  'dashboard',
  'customers',
  'suppliers',
  'stock',
  'wallet',
  'calculator',
  'reports',
  'settings',
]);

const NAV_SHORTCUT_KEYS: Record<ActiveTab, string> = {
  dashboard: 'H',
  customers: 'C',
  suppliers: 'S',
  stock: 'I',
  wallet: 'W',
  calculator: 'K',
  reports: 'P',
  settings: 'T',
};

const NAV_SHORTCUT_ACTION_TO_TAB: Partial<Record<DesktopShortcutAction, ActiveTab>> = {
  nav_dashboard: 'dashboard',
  nav_customers: 'customers',
  nav_suppliers: 'suppliers',
  nav_stock: 'stock',
  nav_wallet: 'wallet',
  nav_calculator: 'calculator',
  nav_reports: 'reports',
  nav_settings: 'settings',
};

function isOAuthCallbackHash(hash: string): boolean {
  return hash.includes('access_token=') || hash.includes('error=');
}

interface ParsedHashRoute {
  tab: ActiveTab;
  customerId: string | null;
  supplierId: string | null;
}

function parseHashRoute(hash: string): ParsedHashRoute | null {
  if (!hash || isOAuthCallbackHash(hash)) return null;
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) {
    return { tab: 'dashboard', customerId: null, supplierId: null };
  }
  const [segment, rawId] = cleaned.split('/');
  if (segment === 'customers' && rawId) {
    return { tab: 'customers', customerId: decodeURIComponent(rawId), supplierId: null };
  }
  if (segment === 'suppliers' && rawId) {
    return { tab: 'suppliers', customerId: null, supplierId: decodeURIComponent(rawId) };
  }
  if (VALID_TABS.has(segment as ActiveTab)) {
    return { tab: segment as ActiveTab, customerId: null, supplierId: null };
  }
  return { tab: 'dashboard', customerId: null, supplierId: null };
}

function buildHashRoute(
  tab: ActiveTab,
  customerId: string | null,
  supplierId: string | null
): string {
  if (customerId) return `#/customers/${encodeURIComponent(customerId)}`;
  if (supplierId) return `#/suppliers/${encodeURIComponent(supplierId)}`;
  return `#/${tab}`;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const { isIOS } = usePWAInstall();

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<AppDataSnapshot>({
    businesses: [],
    customers: [],
    ledgerEntries: [],
    suppliers: [],
    supplierEntries: [],
    stockItems: [],
    walletAccounts: [],
    walletCategories: [],
    walletEntries: [],
    settings: DEFAULT_SETTINGS,
  });
  const [unlocked, setUnlocked] = useState(false);
  const [licenseState, setLicenseState] = useState<LicenseStartupState>(() => {
    const enabled = isLicenseLockEnabled();
    return {
      enabled,
      activated: !enabled,
      deviceCode: '',
    };
  });
  const isLicenseLocked = licenseState.enabled && !licenseState.activated;
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [swUpdateState, setSwUpdateState] = useState<SwUpdateState>({
    status: 'idle',
    dismissed: false,
  });
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [hasOpenDialog, setHasOpenDialog] = useState(false);
  const [showAllBusinesses, setShowAllBusinesses] = useState(false);

  useEffect(() => subscribeSwUpdateState(setSwUpdateState), []);

  useEffect(() => {
    const isEditable = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        el.isContentEditable
      );
    };
    const onFocusIn = (e: FocusEvent) => {
      if (isEditable(e.target)) setIsUserTyping(true);
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        setIsUserTyping(isEditable(document.activeElement));
      }, 0);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const checkDialogs = () => {
      const dialogs = document.querySelectorAll('[role="dialog"]');
      const otherDialogOpen = Array.from(dialogs).some(
        (el) => el.getAttribute('data-update-overlay') !== 'true'
      );
      setHasOpenDialog(otherDialogOpen);
    };
    checkDialogs();
    const observer = new MutationObserver(checkDialogs);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [previousTab, setPreviousTab] = useState<ActiveTab>('dashboard');
  const [ledgerCustomerId, setLedgerCustomerId] = useState<string | null>(null);
  const [ledgerSupplierId, setLedgerSupplierId] = useState<string | null>(null);
  const [calculatorCustomerId, setCalculatorCustomerId] = useState<string | null>(null);
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);
  const [focusSupplierSearchTrigger, setFocusSupplierSearchTrigger] = useState(0);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);

  // Business switcher & Add/Edit Business modal
  const [businessSwitcherOpen, setBusinessSwitcherOpen] = useState(false);
  const [businessFormModal, setBusinessFormModal] = useState<{
    open: boolean;
    editing: Business | null;
  }>({ open: false, editing: null });

  // Global Add/Edit Customer modal (with optional prefilled name from empty search)
  const [customerModal, setCustomerModal] = useState<{
    open: boolean;
    editing: Customer | null;
    initialName?: string;
  }>({ open: false, editing: null });

  // Global Add/Edit Supplier modal & Purchase/Payment entry sheet
  const [supplierModal, setSupplierModal] = useState<{
    open: boolean;
    editing: Supplier | null;
    initialName?: string;
  }>({ open: false, editing: null });

  // Global Add/Edit Stock Item modal
  const [stockModal, setStockModal] = useState<{
    open: boolean;
    editing: StockItem | null;
  }>({ open: false, editing: null });

  const [focusStockSearchTrigger, setFocusStockSearchTrigger] = useState(0);

  const [supplierEntrySheet, setSupplierEntrySheet] = useState<{
    open: boolean;
    supplierId: string | null;
    type: SupplierEntryType;
    editingEntry?: SupplierEntry | null;
  }>({ open: false, supplierId: null, type: 'purchase', editingEntry: null });

  // DigiKhata I GAVE / I GOT bottom sheets
  const [gaveTargetCustomerId, setGaveTargetCustomerId] = useState<string | null>(null);
  const [editingSaleContext, setEditingSaleContext] = useState<{
    customerId: string;
    entry: LedgerEntry & { balanceBefore?: number };
    linkedAdvanceEntry: LedgerEntry | null;
    initialWalletAccountId: string | null;
  } | null>(null);
  const [gotTargetCustomerId, setGotTargetCustomerId] = useState<string | null>(null);

  // Simple cash shop "New Bill" sheet + inline create-customer return ID
  const [simpleCashBillOpen, setSimpleCashBillOpen] = useState(false);
  const [simpleBillReturnCustomerId, setSimpleBillReturnCustomerId] = useState<string | null>(null);
  const returnToSimpleBillRef = useRef(false);

  // Post-save or entry-tap Bill / Receipt modal
  const [billPreview, setBillPreview] = useState<{
    bill: BillSummaryParams;
    isFreshSave: boolean;
  } | null>(null);

  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Google Drive Sync / Restore state
  const [backupBusy, setBackupBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [driveBackupsList, setDriveBackupsList] = useState<{
    token: string;
    files: DriveBackupFile[];
  } | null>(null);
  const [selectedBackupToRestore, setSelectedBackupToRestore] =
    useState<DriveBackupFile | null>(null);
  const [encryptedRestorePrompt, setEncryptedRestorePrompt] = useState<{
    envelope: EncryptedBackupEnvelope;
    file: DriveBackupFile;
    mode: 'restore' | 'sync';
    token: string;
    obsoleteCanonicalIds?: string[];
  } | null>(null);
  const [decryptPassword, setDecryptPassword] = useState('');
  const [decryptError, setDecryptError] = useState('');
  const [prunePrompt, setPrunePrompt] = useState<{
    token: string;
    files: DriveBackupFile[];
  } | null>(null);
  const [driveFallbackModal, setDriveFallbackModal] = useState<{
    message: string;
    action: 'backup' | 'restore';
  } | null>(null);

  const lang: Language = snapshot.settings.language || 'ur';
  const t = getTranslations(lang);
  const dir = getLanguageDir(lang);

  const autoSyncRef = useRef<AutoSyncController | null>(null);
  const autoSyncReadyRef = useRef(false);
  const lastEntriesSinceBackupRef = useRef<number | null>(null);
  const wasOnlineRef = useRef<boolean>(isOnline);
  const manualSyncBusyRef = useRef(false);
  const syncPasswordBlockedRef = useRef(false);
  const encryptedRestorePromptRef = useRef(encryptedRestorePrompt);
  const latestSettingsRef = useRef<AppSettings>(snapshot.settings);
  const latestLangRef = useRef<Language>(lang);
  const latestIsOnlineRef = useRef<boolean>(isOnline);
  const latestLicenseLockedRef = useRef<boolean>(isLicenseLocked);

  encryptedRestorePromptRef.current = encryptedRestorePrompt;
  latestSettingsRef.current = snapshot.settings;
  latestLangRef.current = lang;
  latestIsOnlineRef.current = isOnline;
  latestLicenseLockedRef.current = isLicenseLocked;

  useEffect(() => {
    if (isOnline && syncError === t.driveErrors.offline) {
      setSyncError(null);
    }
  }, [isOnline, syncError, t.driveErrors.offline]);

  // Active (non-soft-deleted) view for UI lists, balances, reports, and CSV export.
  // Full `snapshot` (including tombstones where deletedAt != null) is kept for sync/Drive backup.
  const activeSnapshot: AppDataSnapshot = useMemo(
    () => ({
      businesses: filterActiveRecords(snapshot.businesses),
      customers: filterActiveRecords(snapshot.customers),
      ledgerEntries: filterActiveRecords(snapshot.ledgerEntries),
      suppliers: filterActiveRecords(snapshot.suppliers),
      supplierEntries: filterActiveRecords(snapshot.supplierEntries),
      stockItems: filterActiveRecords(snapshot.stockItems || []),
      walletAccounts: filterActiveRecords(snapshot.walletAccounts),
      walletCategories: filterActiveRecords(snapshot.walletCategories),
      walletEntries: filterActiveRecords(snapshot.walletEntries),
      settings: snapshot.settings,
    }),
    [snapshot]
  );

  // Active business resolution
  const activeBusiness: Business | null = useMemo(() => {
    if (activeSnapshot.businesses.length === 0) return null;
    return (
      activeSnapshot.businesses.find(
        (b) => b.id === activeSnapshot.settings.activeBusinessId
      ) || activeSnapshot.businesses[0]
    );
  }, [activeSnapshot.businesses, activeSnapshot.settings.activeBusinessId]);

  // Business-scoped customers, ledger entries, suppliers & supplier entries
  const businessCustomers = useMemo(() => {
    if (!activeBusiness) return [];
    return activeSnapshot.customers.filter((c) => c.businessId === activeBusiness.id);
  }, [activeSnapshot.customers, activeBusiness]);

  const businessEntries = useMemo(() => {
    if (!activeBusiness) return [];
    return activeSnapshot.ledgerEntries.filter((e) => e.businessId === activeBusiness.id);
  }, [activeSnapshot.ledgerEntries, activeBusiness]);

  const businessItemSuggestions = useMemo(() => {
    return extractBusinessItemSuggestions(businessEntries, activeBusiness?.id);
  }, [businessEntries, activeBusiness?.id]);

  const businessSuppliers = useMemo(() => {
    if (!activeBusiness) return [];
    return activeSnapshot.suppliers.filter((s) => s.businessId === activeBusiness.id);
  }, [activeSnapshot.suppliers, activeBusiness]);

  const businessSupplierEntries = useMemo(() => {
    if (!activeBusiness) return [];
    return activeSnapshot.supplierEntries.filter((e) => e.businessId === activeBusiness.id);
  }, [activeSnapshot.supplierEntries, activeBusiness]);

  const businessStockItems = useMemo(() => {
    if (!activeBusiness) return [];
    return (activeSnapshot.stockItems || []).filter((s) => s.businessId === activeBusiness.id);
  }, [activeSnapshot.stockItems, activeBusiness]);

  const walletLinkEnabled = activeSnapshot.settings.walletLinkBusiness !== false;
  const defaultBusinessWalletAccountId = useMemo(
    () =>
      getDefaultBusinessWalletAccountId(
        activeSnapshot.walletAccounts,
        activeSnapshot.settings.walletDefaultBusinessAccountId
      ),
    [activeSnapshot.walletAccounts, activeSnapshot.settings.walletDefaultBusinessAccountId]
  );

  // Automatically sync HTML dir, lang, and Urdu font preference on every change
  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang === 'ur' ? 'ur' : lang === 'ps' ? 'ps' : 'en';
    document.documentElement.dataset.urduFont = snapshot.settings.urduFont || 'nastaliq';
  }, [dir, lang, snapshot.settings.urduFont]);

  // Hash-based routing for GitHub Pages (no server rewrites required)
  useEffect(() => {
    if (loading) return;
    const applyFromHash = (event?: HashChangeEvent) => {
      // Ignore hashchange events triggered while our internal per-layer history stack is active
      if (event && isInternalHistoryState(window.history.state)) return;
      const parsed = parseHashRoute(window.location.hash);
      if (!parsed) return;
      setActiveTab(parsed.tab);
      setLedgerCustomerId(parsed.customerId);
      setLedgerSupplierId(parsed.supplierId);
    };
    applyFromHash();
    window.addEventListener('hashchange', applyFromHash);
    return () => window.removeEventListener('hashchange', applyFromHash);
  }, [loading]);

  useEffect(() => {
    if (loading) return;
    if (isOAuthCallbackHash(window.location.hash)) return;
    const nextHash = buildHashRoute(activeTab, ledgerCustomerId, ledgerSupplierId);
    if (window.location.hash !== nextHash) {
      replaceHistoryUrlSafe(nextHash);
    }
  }, [loading, activeTab, ledgerCustomerId, ledgerSupplierId]);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  const isPinLocked = Boolean(
    !unlocked &&
      snapshot.settings.pinEnabled &&
      snapshot.settings.pinHash &&
      snapshot.settings.pinSalt
  );

  // Install Android / browser Back button sentinel guard once loaded, unlocked, and not in Google OAuth redirect.
  useEffect(() => {
    if (loading || isLicenseLocked) return;
    if (isOAuthCallbackHash(window.location.hash)) return;
    return installBackNavigation({
      isBlocked: () => isOAuthCallbackHash(window.location.hash),
      isOAuthHash: isOAuthCallbackHash,
      exitWindowMs: 2500,
      onExitPrompt: () => {
        showToast(getTranslations(latestLangRef.current).backNav.pressAgainToExit);
      },
    });
  }, [loading, isLicenseLocked, showToast]);

  // Step 4: Any non-Home tab returns directly to Home on Back (stays registered under ledger/sheets).
  useBackHandler(
    !loading && !isLicenseLocked && !isPinLocked && activeTab !== 'dashboard',
    BACK_PRIORITY.TAB,
    () => {
      setLedgerCustomerId(null);
      setLedgerSupplierId(null);
      setPreviousTab('dashboard');
      setCalculatorCustomerId(null);
      setActiveTab('dashboard');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  );

  // Step 3: Customer / Supplier ledger screens return to their list on Back.
  useBackHandler(
    !loading && !isLicenseLocked && !isPinLocked && Boolean(ledgerCustomerId),
    BACK_PRIORITY.LEDGER,
    () => setLedgerCustomerId(null)
  );

  useBackHandler(
    !loading && !isLicenseLocked && !isPinLocked && Boolean(ledgerSupplierId),
    BACK_PRIORITY.LEDGER,
    () => setLedgerSupplierId(null)
  );

  // Step 2: Drive modals in App.tsx (prunePrompt already uses ConfirmModal).
  useBackHandler(
    !loading && !isLicenseLocked && !isPinLocked && Boolean(driveBackupsList),
    BACK_PRIORITY.DIALOG,
    () => {
      if (!backupBusy) {
        setDriveBackupsList(null);
        setSelectedBackupToRestore(null);
      }
    }
  );

  useBackHandler(
    !loading && !isLicenseLocked && !isPinLocked && Boolean(encryptedRestorePrompt),
    BACK_PRIORITY.DRIVE_PASSWORD_DIALOG,
    () => {
      const prompt = encryptedRestorePromptRef.current;
      if (prompt?.mode === 'sync') {
        syncPasswordBlockedRef.current = true;
        autoSyncRef.current?.pauseError();
      }
      setEncryptedRestorePrompt(null);
      setDecryptPassword('');
      setDecryptError('');
    }
  );

  useBackHandler(
    !loading && !isLicenseLocked && !isPinLocked && Boolean(driveFallbackModal),
    BACK_PRIORITY.DIALOG,
    () => setDriveFallbackModal(null)
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const reloadData = useCallback(async () => {
    const data = await getAllData();
    setSnapshot(data);
    return data;
  }, []);

  const executeDriveBackupWithToken = useCallback(
    async (
      token: string,
      activeLang: Language,
      providedPassword?: string,
      attempt = 0,
      isAuto = false
    ): Promise<void> => {
      const tr = getTranslations(activeLang);
      if (attempt === 0) {
        setSyncError(null);
      }

      const [canonicalRes, accountInfo] = await Promise.all([
        findCanonicalSyncFilesWithServerTime(token, activeLang),
        attempt === 0 ? fetchDriveAccountInfo(token) : Promise.resolve(null),
      ]);

      const clockCheck = await verifyDriveServerClockWithFallback({
        serverDateHeader: canonicalRes.serverDateHeader,
        accessToken: token,
        lang: activeLang,
      });
      if (!clockCheck.ok) {
        throw new Error(clockCheck.errorMessage);
      }

      const canonicalFiles = canonicalRes.files;
      const current = await getAllData();
      const primaryFile = canonicalFiles[0];
      let mergedSourceIds: string[] = [];
      let adoptedPassword: string | undefined;
      let latestSnapshot: AppDataSnapshot = current;

      if (primaryFile) {
        const candidatePassword =
          providedPassword !== undefined
            ? providedPassword
            : current.settings.backupPasswordEnabled
              ? current.settings.backupPassword
              : undefined;

        const readRes = await readAllCanonicalSyncFiles({
          accessToken: token,
          canonicalFiles,
          lang: activeLang,
          candidatePassword,
          hasLocalPasswordEnabled: Boolean(current.settings.backupPasswordEnabled),
        });

        if (!readRes.ok) {
          syncPasswordBlockedRef.current = true;
          autoSyncRef.current?.pauseError();
          setSyncError(readRes.errorMessage);
          if (isAuto) {
            throw new Error(readRes.errorMessage);
          }
          setEncryptedRestorePrompt({
            envelope: readRes.envelope,
            file: readRes.failedFile,
            mode: 'sync',
            token,
            obsoleteCanonicalIds: [],
          });
          setDecryptPassword('');
          setDecryptError(readRes.errorMessage);
          return;
        }

        adoptedPassword = readRes.adoptedPassword;
        mergedSourceIds = [
          readRes.primaryFile.id,
          ...readRes.extraFiles.map((extraFile) => extraFile.id),
        ];

        const normalizedPrimary = normalizeBackupPayload(readRes.primaryPayload);
        const extraNormalizedPayloads = readRes.extraPayloads.map((p) =>
          normalizeBackupPayload(p)
        );
        latestSnapshot = await mergeAndSaveSyncSnapshot(
          (latestLocal, localDeviceId, nowISO) => {
            let acc = latestLocal;
            for (const extraNorm of extraNormalizedPayloads) {
              acc = mergeSyncData(acc, extraNorm, {
                localDeviceId,
                nowISO,
              }).merged;
            }
            acc = mergeSyncData(acc, normalizedPrimary, {
              localDeviceId,
              nowISO,
            }).merged;

            const shouldAdoptPassword =
              Boolean(adoptedPassword) && !latestLocal.settings.backupPasswordEnabled;

            const preparedSettings: AppSettings = {
              ...acc.settings,
              ...(shouldAdoptPassword
                ? { backupPasswordEnabled: true, backupPassword: adoptedPassword }
                : {}),
              googleAccountEmail: accountInfo?.email ?? acc.settings.googleAccountEmail,
              googleAccountName: accountInfo?.name ?? acc.settings.googleAccountName,
            };

            return { ...acc, settings: preparedSettings };
          }
        );
        setSnapshot(latestSnapshot);
      } else {
        latestSnapshot = await getAllData();
      }

      const syncedEntriesCount = latestSnapshot.settings.entriesSinceLastBackup;
      const uploadPassword =
        providedPassword !== undefined && providedPassword.trim()
          ? providedPassword
          : latestSnapshot.settings.backupPasswordEnabled
            ? latestSnapshot.settings.backupPassword
            : adoptedPassword;

      const uploadRes = await upsertCanonicalSyncFile({
        accessToken: token,
        snapshot: latestSnapshot,
        lang: activeLang,
        encryptionPassword: uploadPassword,
        deviceId: latestSnapshot.settings.deviceId,
        mergedSourceIds,
      });

      const syncedAt =
        uploadRes.uploaded.modifiedTime ||
        uploadRes.uploaded.createdTime ||
        new Date().toISOString();

      const savedSettings = await updateSyncMetaAfterUpload({
        lastBackupAt: syncedAt,
        googleAccountEmail: accountInfo?.email,
        googleAccountName: accountInfo?.name,
        syncedEntriesCount,
      });
      setSnapshot((prev) => ({ ...prev, settings: savedSettings }));

      setSyncError(null);
      syncPasswordBlockedRef.current = false;
      autoSyncRef.current?.resetError();
      showToast(
        uploadRes.encrypted
          ? tr.toasts.backupEncryptedSuccess
          : tr.toasts.backupSuccess
      );
    },
    [showToast]
  );

  const executeDriveRestoreWithToken = useCallback(
    async (token: string, activeLang: Language) => {
      const tr = getTranslations(activeLang);
      setSyncError(null);

      const [files, canonicalRes, accountInfo] = await Promise.all([
        listDriveBackups(token, activeLang),
        findCanonicalSyncFilesWithServerTime(token, activeLang),
        fetchDriveAccountInfo(token),
      ]);

      const clockCheck = await verifyDriveServerClockWithFallback({
        serverDateHeader: canonicalRes.serverDateHeader,
        accessToken: token,
        lang: activeLang,
      });
      if (!clockCheck.ok) {
        throw new Error(clockCheck.errorMessage);
      }

      const canonicalFiles = canonicalRes.files;
      const current = await getAllData();
      if (accountInfo?.email || accountInfo?.name) {
        const updatedSettings: AppSettings = {
          ...current.settings,
          googleAccountEmail: accountInfo.email ?? current.settings.googleAccountEmail,
          googleAccountName: accountInfo.name ?? current.settings.googleAccountName,
        };
        const savedSettings = await saveSettings(updatedSettings);
        setSnapshot((prev) => ({ ...prev, settings: savedSettings }));
      }

      const hasLocalBusiness = current.businesses.some((b) => !b.deletedAt);
      if (!hasLocalBusiness && canonicalFiles.length > 0) {
        await executeDriveBackupWithToken(token, activeLang);
        return;
      }

      if (files.length === 0) {
        showToast(tr.toasts.noBackupFound);
        return;
      }

      setDriveBackupsList({ token, files });
      setSelectedBackupToRestore(files[0]);
    },
    [executeDriveBackupWithToken, showToast]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [data, persistResult, startupLicense] = await Promise.all([
          getAllData(),
          requestPersistentStorage(),
          checkDeviceLicenseOnStartup().catch(async (): Promise<LicenseStartupState> => {
            const enabled = isLicenseLockEnabled();
            if (!enabled) {
              return { enabled: false, activated: true, deviceCode: '' };
            }
            const deviceCode = await getOrCreateLicenseDeviceCode().catch(() => '');
            return { enabled: true, activated: false, deviceCode };
          }),
        ]);
        if (!mounted) return;
        setLicenseState(startupLicense);
        setSnapshot(data);
        setStoragePersisted(persistResult.supported ? persistResult.persisted : null);
        if (!data.settings.pinEnabled) {
          setUnlocked(true);
        }

        const lockedByLicense = startupLicense.enabled && !startupLicense.activated;
        if (!lockedByLicense) {
          // Check if returning from an iOS standalone full-page Google OAuth redirect
          const activeLang: Language = data.settings.language || 'ur';
          const redirectRes = await checkOAuthRedirectCallback(activeLang);
          if (!mounted) return;

          if (redirectRes.status === 'success') {
            showToast(getTranslations(activeLang).toasts.driveRedirectResume);
            setBackupBusy(true);
            try {
              if (redirectRes.action === 'backup') {
                await executeDriveBackupWithToken(redirectRes.accessToken, activeLang);
              } else {
                await executeDriveRestoreWithToken(redirectRes.accessToken, activeLang);
              }
            } catch (err) {
              if (mounted) {
                const errMsg =
                  err instanceof Error
                    ? err.message
                    : getTranslations(activeLang).toasts.driveConnectError;
                setSyncError(errMsg);
                setDriveFallbackModal({
                  message: errMsg,
                  action: redirectRes.action,
                });
              }
            } finally {
              if (mounted) setBackupBusy(false);
            }
          } else if (redirectRes.status === 'error') {
            setSyncError(redirectRes.message);
            setDriveFallbackModal({
              message: redirectRes.message,
              action: 'backup',
            });
          }
          if (mounted) {
            lastEntriesSinceBackupRef.current = data.settings.entriesSinceLastBackup;
            autoSyncReadyRef.current = true;
            autoSyncRef.current?.triggerImmediate();
          }
        }
      } catch {
        if (mounted) {
          showToast(getTranslations('ur').toasts.dbLoadError, true);
          setUnlocked(true);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [showToast, executeDriveBackupWithToken, executeDriveRestoreWithToken]);

  useEffect(() => {
    const controller = createAutoSyncController({
      canRun: () => {
        const s = latestSettingsRef.current;
        return (
          Boolean(s.autoSyncEnabled) &&
          latestIsOnlineRef.current &&
          (typeof navigator === 'undefined' || navigator.onLine !== false) &&
          Boolean(getActiveDriveToken()) &&
          Boolean(s.lastBackupAt) &&
          !manualSyncBusyRef.current &&
          !syncPasswordBlockedRef.current &&
          !encryptedRestorePromptRef.current &&
          !isSwUpdateWaitingOrApplying() &&
          !latestLicenseLockedRef.current
        );
      },
      runSync: async () => {
        const token = getActiveDriveToken();
        if (!token) return;
        const activeLang = latestLangRef.current;
        setBackupBusy(true);
        try {
          await executeDriveBackupWithToken(token, activeLang, undefined, 0, true);
        } finally {
          setBackupBusy(false);
        }
      },
      onError: (err) => {
        const activeLang = latestLangRef.current;
        const errMsg =
          err instanceof Error
            ? err.message
            : getTranslations(activeLang).toasts.backupError;
        setSyncError(errMsg);
      },
    });
    autoSyncRef.current = controller;
    return () => {
      controller.dispose();
      autoSyncRef.current = null;
    };
  }, [executeDriveBackupWithToken]);

  useEffect(() => {
    const wasOnline = wasOnlineRef.current;
    wasOnlineRef.current = isOnline;
    if (!wasOnline && isOnline && autoSyncReadyRef.current) {
      autoSyncRef.current?.triggerImmediate();
    }
  }, [isOnline]);

  useEffect(() => {
    const count = snapshot.settings.entriesSinceLastBackup;
    const prev = lastEntriesSinceBackupRef.current;
    lastEntriesSinceBackupRef.current = count;
    if (!autoSyncReadyRef.current || prev === null) return;
    if (count > prev) {
      autoSyncRef.current?.notifyChange();
    }
  }, [snapshot.settings.entriesSinceLastBackup]);

  // Core IndexedDB mutations
  const handleSaveSettings = async (next: AppSettings) => {
    const prevAutoSync = Boolean(snapshot.settings.autoSyncEnabled);
    const prevBackupPass = snapshot.settings.backupPassword || '';
    const prevBackupPassEnabled = Boolean(snapshot.settings.backupPasswordEnabled);
    const saved = await saveSettings(next);
    setSnapshot((prev) => ({ ...prev, settings: saved }));
    const nextAutoSync = Boolean(saved.autoSyncEnabled);
    const passwordChanged =
      (saved.backupPassword || '') !== prevBackupPass ||
      Boolean(saved.backupPasswordEnabled) !== prevBackupPassEnabled;
    if (prevAutoSync && !nextAutoSync) {
      autoSyncRef.current?.cancelPending();
    } else if ((!prevAutoSync && nextAutoSync) || passwordChanged) {
      syncPasswordBlockedRef.current = false;
      autoSyncRef.current?.resetError();
    }
  };

  const handleChangeLanguage = async (nextLang: Language) => {
    if (nextLang === lang) return;
    const nextSettings: AppSettings = {
      ...snapshot.settings,
      language: nextLang,
    };
    const saved = await saveSettings(nextSettings);
    setSnapshot((prev) => ({ ...prev, settings: saved }));
    showToast(getTranslations(nextLang).toasts.languageSaved);
  };

  // Business management handlers
  const handleCreateFirstBusiness = async (name: string) => {
    const now = new Date().toISOString();
    const biz: Business = {
      id: generateId('biz'),
      name: name.trim(),
      phone: '',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    const nextSettings = await saveBusiness(biz, true);
    setSnapshot((prev) => ({
      ...prev,
      businesses: [biz, ...prev.businesses],
      settings: nextSettings,
    }));
    showToast(t.toasts.businessCreated);
  };

  const handleSaveBusiness = async (business: Business, isNew: boolean) => {
    const nextSettings = await saveBusiness(business, isNew);
    setSnapshot((prev) => {
      const exists = prev.businesses.some((b) => b.id === business.id);
      const businesses = exists
        ? prev.businesses.map((b) => (b.id === business.id ? business : b))
        : [...prev.businesses, business];
      return { ...prev, businesses, settings: nextSettings };
    });
    if (isNew) {
      setLedgerCustomerId(null);
      setLedgerSupplierId(null);
      setActiveTab('dashboard');
    }
    showToast(isNew ? t.toasts.businessCreated : t.toasts.businessUpdated);
  };

  const handleSaveBusinessShopType = async (business: Business, shopType: ShopType) => {
    const updatedBiz: Business = {
      ...business,
      shopType,
      updatedAt: new Date().toISOString(),
      deletedAt: business.deletedAt ?? null,
    };
    const nextSettings = await saveBusiness(updatedBiz, false);
    setSnapshot((prev) => ({
      ...prev,
      businesses: prev.businesses.map((b) =>
        b.id === updatedBiz.id ? updatedBiz : b
      ),
      settings: nextSettings,
    }));
    showToast(t.simpleCash.shopTypeSavedToast);
  };

  const handleSelectBusiness = async (businessId: string) => {
    const target = activeSnapshot.businesses.find((b) => b.id === businessId);
    if (!target || target.id === activeBusiness?.id) return;
    const nextSettings: AppSettings = {
      ...snapshot.settings,
      activeBusinessId: target.id,
      shopName: target.name,
      shopPhone: target.phone,
    };
    const saved = await saveSettings(nextSettings);
    setSnapshot((prev) => ({ ...prev, settings: saved }));
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    setCalculatorCustomerId(null);
    showToast(t.toasts.businessSwitched(target.name));
  };

  const handleDeleteBusiness = async (businessId: string) => {
    const remaining = activeSnapshot.businesses.filter((b) => b.id !== businessId);
    if (remaining.length === 0) return;
    const fallback =
      activeBusiness?.id === businessId ? remaining[0] : activeBusiness || remaining[0];
    await deleteBusinessCascade(businessId, fallback);
    await reloadData();
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    setCalculatorCustomerId(null);
    showToast(t.toasts.businessDeleted);
  };

  // Customer management handlers
  const handleSaveCustomer = async (customer: Customer, isNew: boolean) => {
    const nextSettings = await saveCustomer(customer, isNew);
    setSnapshot((prev) => {
      const exists = prev.customers.some((c) => c.id === customer.id);
      const customers = exists
        ? prev.customers.map((c) => (c.id === customer.id ? customer : c))
        : [customer, ...prev.customers];
      return { ...prev, customers, settings: nextSettings };
    });
    if (isNew) {
      if (returnToSimpleBillRef.current && simpleCashBillOpen) {
        returnToSimpleBillRef.current = false;
        setSimpleBillReturnCustomerId(customer.id);
      } else {
        setLedgerCustomerId(customer.id);
      }
    }
    showToast(isNew ? t.toasts.customerAdded : t.toasts.customerUpdated);
  };

  const handleUpdateCustomerPlan = async (
    customer: Customer,
    monthlyInstallment: number | undefined,
    nextDueDate: string | undefined,
    targetPlanId?: string
  ) => {
    const { updatedCustomer, updatedEntry } = computeUpdatedPlanState({
      customer,
      entries: businessEntries,
      targetPlanId,
      monthlyInstallment,
      nextDueDate,
    });
    const nextSettings = await saveCustomerPlanUpdate(updatedCustomer, updatedEntry);
    setSnapshot((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === updatedCustomer.id ? updatedCustomer : c
      ),
      ledgerEntries: updatedEntry
        ? prev.ledgerEntries.map((e) =>
            e.id === updatedEntry.id ? updatedEntry : e
          )
        : prev.ledgerEntries,
      settings: nextSettings,
    }));
    showToast(t.toasts.planUpdated);
  };

  const handleSaveSavedInstallmentPlan = async (
    customer: Customer,
    monthlyAmount: number,
    firstDueDate: string
  ) => {
    const nowISO = new Date().toISOString();
    const updated: Customer = {
      ...customer,
      savedPlanMonthly: Math.round(monthlyAmount),
      savedPlanFirstDueDate: firstDueDate,
      savedPlanSetAt: nowISO,
      updatedAt: nowISO,
      deletedAt: customer.deletedAt ?? null,
    };
    const nextSettings = await saveCustomer(updated, false);
    setSnapshot((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === updated.id ? updated : c)),
      settings: nextSettings,
    }));
    showToast(t.toasts.planUpdated);
  };

  const handleDeleteCustomer = async (customerId: string) => {
    if (isCashCustomerId(customerId)) return;
    await deleteCustomerCascade(customerId);
    await reloadData();
    setLedgerCustomerId(null);
    showToast(t.toasts.customerDeleted);
  };

  // Ledger entry handlers (I GAVE / I GOT)
  const handleSaveLedgerEntries = async (params: {
    entries: LedgerEntry[];
    updatedCustomer: Customer;
    receiptCountDelta: number;
    billSummary: BillSummaryParams;
    walletAccountId?: string | null;
  }) => {
    const resolvedWalletAccountId =
      params.walletAccountId === undefined
        ? defaultBusinessWalletAccountId
        : params.walletAccountId;
    await saveLedgerEntriesTransaction({
      entries: params.entries,
      updatedCustomer: params.updatedCustomer,
      receiptCountDelta: params.receiptCountDelta,
      walletSync: {
        enabled: walletLinkEnabled && resolvedWalletAccountId !== null,
        accountId: resolvedWalletAccountId,
        customerName: getCustomerDisplayName(params.updatedCustomer, lang),
      },
    });
    await reloadData();
    const fresh = await getAllData();
    const freshCustomer =
      fresh.customers.find((c) => c.id === params.updatedCustomer.id && !c.deletedAt) ||
      params.updatedCustomer;
    const freshEntries = fresh.ledgerEntries.filter(
      (e) => e.customerId === params.updatedCustomer.id && !e.deletedAt
    );
    const freshSummary = computeCustomerLedger(freshCustomer, freshEntries);
    const enrichedBill: BillSummaryParams = {
      ...params.billSummary,
      activePlans: freshSummary.activePlans,
      monthlyInstallment: freshSummary.effectiveMonthlyInstallment,
      remainingMonths: freshSummary.remainingMonths,
      lastInstallment: freshSummary.lastInstallment,
      nextDueDate: freshSummary.computedNextDueDate,
      nextPaymentAmount: freshSummary.dueAmount,
    };
    setGaveTargetCustomerId(null);
    setGotTargetCustomerId(null);
    setSimpleCashBillOpen(false);
    showToast(t.toasts.entrySaved);
    setBillPreview({ bill: enrichedBill, isFreshSave: true });
  };

  const reconcileCustomerPlanAfterMutation = async (customerId: string) => {
    const fresh = await getAllData();
    const customer = fresh.customers.find((c) => c.id === customerId && !c.deletedAt);
    if (!customer) return;
    const custEntries = fresh.ledgerEntries.filter(
      (e) => e.customerId === customerId && !e.deletedAt
    );
    const summary = computeCustomerLedger(customer, custEntries);

    let nextDueDate = customer.nextDueDate;
    let firstDueDate = customer.firstDueDate;
    let changed = false;

    if (summary.receivable <= 0) {
      if (customer.nextDueDate || customer.firstDueDate) {
        nextDueDate = undefined;
        firstDueDate = undefined;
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

    if (changed) {
      await saveCustomer(
        {
          ...customer,
          firstDueDate,
          nextDueDate,
          updatedAt: customer.updatedAt,
          deletedAt: customer.deletedAt ?? null,
        },
        false
      );
    }
  };

  const handleUpdateEntry = async (updatedEntry: LedgerEntry) => {
    const customerName =
      activeSnapshot.customers.find((c) => c.id === updatedEntry.customerId)?.name || '';
    await updateLedgerEntry(updatedEntry, {
      linkEnabled: walletLinkEnabled,
      defaultAccountId: defaultBusinessWalletAccountId,
      customerName,
    });
    await reconcileCustomerPlanAfterMutation(updatedEntry.customerId);
    await reloadData();
    showToast(t.toasts.entryUpdated);
  };

  const handleOpenEditSale = (
    customerId: string,
    entry: LedgerEntry & { balanceBefore?: number },
    linkedAdvanceEntry: LedgerEntry | null
  ) => {
    const linkedSourceId =
      entry.type === 'gave_cash'
        ? entry.id
        : linkedAdvanceEntry?.id || null;
    const existingWalletEntry = linkedSourceId
      ? activeSnapshot.walletEntries.find(
          (we) =>
            !we.deletedAt &&
            we.linkedType === 'ledgerEntry' &&
            we.linkedId === linkedSourceId
        ) || null
      : null;
    const isImported =
      entry.source === 'digikhata_import' || entry.id.startsWith('le_dk_');
    const initialWalletAccountId = isImported
      ? null
      : existingWalletEntry
        ? existingWalletEntry.accountId
        : walletLinkEnabled
          ? defaultBusinessWalletAccountId || null
          : null;
    setEditingSaleContext({
      customerId,
      entry,
      linkedAdvanceEntry,
      initialWalletAccountId,
    });
  };

  const handleSaveEditedSale = async (params: {
    entry: LedgerEntry;
    linkedAdvanceToUpsert?: LedgerEntry;
    linkedAdvanceIdsToDelete?: string[];
    receiptCountDelta: number;
    walletAccountId?: string | null;
  }) => {
    const customerName =
      activeSnapshot.customers.find((c) => c.id === params.entry.customerId)?.name || '';
    await updateSaleLedgerEntryTransaction({
      entry: params.entry,
      linkedAdvanceToUpsert: params.linkedAdvanceToUpsert,
      linkedAdvanceIdsToDelete: params.linkedAdvanceIdsToDelete,
      receiptCountDelta: params.receiptCountDelta,
      walletSync: {
        linkEnabled: walletLinkEnabled && params.walletAccountId !== null,
        accountId: params.walletAccountId,
        defaultAccountId: defaultBusinessWalletAccountId,
        customerName,
      },
    });
    await reconcileCustomerPlanAfterMutation(params.entry.customerId);
    await reloadData();
    setEditingSaleContext(null);
    showToast(t.toasts.entryUpdated);
  };

  const handleDeleteEntry = async (entryIds: string[]) => {
    const firstEntry = activeSnapshot.ledgerEntries.find((e) => entryIds.includes(e.id));
    await deleteLedgerEntry(entryIds);
    if (firstEntry) {
      await reconcileCustomerPlanAfterMutation(firstEntry.customerId);
    }
    await reloadData();
    showToast(t.toasts.entryDeleted);
  };

  // Supplier & Supplier Entry handlers
  const handleSaveSupplier = async (supplier: Supplier, isNew: boolean) => {
    const nextSettings = await saveSupplier(supplier, isNew);
    setSnapshot((prev) => {
      const exists = prev.suppliers.some((s) => s.id === supplier.id);
      const suppliers = exists
        ? prev.suppliers.map((s) => (s.id === supplier.id ? supplier : s))
        : [supplier, ...prev.suppliers];
      return { ...prev, suppliers, settings: nextSettings };
    });
    if (isNew) {
      setLedgerSupplierId(supplier.id);
    }
    showToast(isNew ? t.toasts.supplierAdded : t.toasts.supplierUpdated);
  };

  const handleDeleteSupplier = async (supplierId: string) => {
    await deleteSupplierCascade(supplierId);
    await reloadData();
    setLedgerSupplierId(null);
    showToast(t.toasts.supplierDeleted);
  };

  // Stock item handlers
  const handleSaveStockItem = async (item: StockItem, isNew: boolean) => {
    const saved = await saveStockItem(item, isNew);
    setSnapshot((prev) => {
      const prevItems = prev.stockItems || [];
      const exists = prevItems.some((s) => s.id === saved.id);
      const stockItems = exists
        ? prevItems.map((s) => (s.id === saved.id ? saved : s))
        : [saved, ...prevItems];
      return { ...prev, stockItems };
    });
    showToast(t.stock.itemSavedToast);
  };

  const handleDeleteStockItem = async (itemId: string) => {
    await deleteStockItem(itemId);
    setSnapshot((prev) => {
      const prevItems = prev.stockItems || [];
      const now = new Date().toISOString();
      const stockItems = prevItems.map((s) =>
        s.id === itemId ? { ...s, deletedAt: now, updatedAt: now } : s
      );
      return { ...prev, stockItems };
    });
    showToast(t.stock.itemDeletedToast);
  };

  const handleSaveSupplierEntry = async (
    entry: SupplierEntry,
    walletAccountId?: string | null,
    stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
    newStockItems?: StockItem[]
  ) => {
    const supplierName =
      activeSnapshot.suppliers.find((s) => s.id === entry.supplierId)?.name || '';
    const resolvedWalletAccountId =
      walletAccountId === undefined ? defaultBusinessWalletAccountId : walletAccountId;
    await saveSupplierEntry(
      entry,
      {
        enabled: walletLinkEnabled && resolvedWalletAccountId !== null,
        accountId: resolvedWalletAccountId,
        supplierName,
      },
      stockPriceUpdates,
      newStockItems
    );
    await reloadData();
    setSupplierEntrySheet((prev) => ({
      ...prev,
      open: false,
      supplierId: null,
      editingEntry: null,
    }));
    showToast(t.toasts.supplierEntrySaved);
  };

  const handleUpdateSupplierEntry = async (
    entry: SupplierEntry,
    stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
    newStockItems?: StockItem[]
  ) => {
    const supplierName =
      activeSnapshot.suppliers.find((s) => s.id === entry.supplierId)?.name || '';
    await updateSupplierEntry(
      entry,
      {
        linkEnabled: walletLinkEnabled,
        defaultAccountId: defaultBusinessWalletAccountId,
        supplierName,
      },
      stockPriceUpdates,
      newStockItems
    );
    await reloadData();
    setSupplierEntrySheet((prev) => ({
      ...prev,
      open: false,
      supplierId: null,
      editingEntry: null,
    }));
    showToast(t.toasts.supplierEntryUpdated);
  };

  const handleDeleteSupplierEntry = async (entryId: string) => {
    await deleteSupplierEntry(entryId);
    await reloadData();
    showToast(t.toasts.supplierEntryDeleted);
  };

  // Personal Wallet handlers (account-wide, independent of business)
  const handleEnsureWalletDefaults = useCallback(async () => {
    const { walletAccounts, walletCategories } = await ensureWalletDefaults();
    setSnapshot((prev) => ({
      ...prev,
      walletAccounts,
      walletCategories,
    }));
  }, []);

  const handleSaveWalletAccount = async (account: WalletAccount, isNew: boolean) => {
    const nextSettings = await saveWalletAccount(account, isNew);
    setSnapshot((prev) => {
      const exists = prev.walletAccounts.some((a) => a.id === account.id);
      const walletAccounts = exists
        ? prev.walletAccounts.map((a) => (a.id === account.id ? account : a))
        : [...prev.walletAccounts, account];
      return { ...prev, walletAccounts, settings: nextSettings };
    });
  };

  const handleDeleteWalletAccount = async (accountId: string) => {
    const res = await deleteWalletAccount(accountId);
    if (!res) return;
    setSnapshot((prev) => ({
      ...prev,
      walletAccounts: prev.walletAccounts.map((a) =>
        a.id === accountId ? { ...a, ...res } : a
      ),
    }));
  };

  const handleSaveWalletCategory = async (category: WalletCategory) => {
    await saveWalletCategory(category);
    setSnapshot((prev) => {
      const exists = prev.walletCategories.some((c) => c.id === category.id);
      const walletCategories = exists
        ? prev.walletCategories.map((c) => (c.id === category.id ? category : c))
        : [...prev.walletCategories, category];
      return { ...prev, walletCategories };
    });
  };

  const handleDeleteWalletCategory = async (categoryId: string) => {
    const res = await deleteWalletCategory(categoryId);
    if (!res) return;
    setSnapshot((prev) => ({
      ...prev,
      walletCategories: prev.walletCategories.map((c) =>
        c.id === categoryId ? { ...c, ...res } : c
      ),
    }));
  };

  const handleSaveWalletEntry = async (entry: WalletEntry) => {
    const nextSettings = await saveWalletEntry(entry);
    setSnapshot((prev) => {
      const exists = prev.walletEntries.some((e) => e.id === entry.id);
      const walletEntries = exists
        ? prev.walletEntries.map((e) => (e.id === entry.id ? entry : e))
        : [entry, ...prev.walletEntries];
      return { ...prev, walletEntries, settings: nextSettings };
    });
  };

  const handleDeleteWalletEntry = async (entryId: string) => {
    const res = await deleteWalletEntry(entryId);
    if (!res) return;
    setSnapshot((prev) => ({
      ...prev,
      walletEntries: prev.walletEntries.map((e) =>
        e.id === entryId ? { ...e, ...res } : e
      ),
    }));
  };

  const handleResetAllData = async () => {
    clearDriveSession();
    await resetAllLocalData();
    await reloadData();
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    setCalculatorCustomerId(null);
    setGaveTargetCustomerId(null);
    setGotTargetCustomerId(null);
    setBillPreview(null);
    setDriveBackupsList(null);
    setSelectedBackupToRestore(null);
    setEncryptedRestorePrompt(null);
    setDecryptPassword('');
    setDecryptError('');
    syncPasswordBlockedRef.current = false;
    setSyncError(null);
    setPrunePrompt(null);
    setUnlocked(true);
    setActiveTab('dashboard');
    showToast(t.toasts.allDataReset);
  };

  // Google Drive Two-Way Sync Now
  const handleBackupNow = async () => {
    setSyncError(null);
    syncPasswordBlockedRef.current = false;
    manualSyncBusyRef.current = true;
    setBackupBusy(true);
    try {
      const token = await requestDriveAccessToken(lang, {
        action: 'backup',
        hasKnownAccount: Boolean(snapshot.settings.googleAccountEmail),
      });
      await executeDriveBackupWithToken(token, lang);
    } catch (err) {
      if (err instanceof OAuthRedirectInitiatedError) {
        return;
      }
      const errMsg = err instanceof Error ? err.message : t.toasts.backupError;
      setSyncError(errMsg);
      setDriveFallbackModal({
        message: errMsg,
        action: 'backup',
      });
    } finally {
      manualSyncBusyRef.current = false;
      setBackupBusy(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    setSyncError(null);
    setBackupBusy(true);
    try {
      clearDriveSession();
      const token = await requestDriveAccessToken(lang, {
        forcePrompt: true,
        action: 'backup',
      });
      const accountInfo = await fetchDriveAccountInfo(token);
      const current = await getAllData();
      const updatedSettings: AppSettings = {
        ...current.settings,
        googleAccountEmail: accountInfo?.email,
        googleAccountName: accountInfo?.name,
      };
      const savedSettings = await saveSettings(updatedSettings);
      setSnapshot((prev) => ({ ...prev, settings: savedSettings }));
      const label = accountInfo?.email || accountInfo?.name || 'Google Drive';
      showToast(t.toasts.driveAccountConnected(label));
    } catch (err) {
      if (err instanceof OAuthRedirectInitiatedError) {
        return;
      }
      const errMsg = err instanceof Error ? err.message : t.toasts.driveConnectError;
      setSyncError(errMsg);
      setDriveFallbackModal({
        message: errMsg,
        action: 'backup',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleDisconnectGoogleAccount = async () => {
    clearDriveSession();
    setSyncError(null);
    const updatedSettings: AppSettings = {
      ...snapshot.settings,
      googleAccountEmail: undefined,
      googleAccountName: undefined,
    };
    const savedSettings = await saveSettings(updatedSettings);
    setSnapshot((prev) => ({ ...prev, settings: savedSettings }));
    showToast(t.toasts.driveSignedOut);
  };

  const handleConfirmPruneOldBackups = async () => {
    if (!prunePrompt) return;
    setBackupBusy(true);
    try {
      await deleteDriveBackupFiles(
        prunePrompt.token,
        prunePrompt.files.map((f) => f.id)
      );
      showToast(t.toasts.prunedSuccess(prunePrompt.files.length));
      setPrunePrompt(null);
    } catch {
      showToast(t.toasts.pruneError, true);
    } finally {
      setBackupBusy(false);
    }
  };

  // Google Drive Restore / Merge Flow
  const handleStartGoogleRestore = async () => {
    setSyncError(null);
    setBackupBusy(true);
    try {
      const token = await requestDriveAccessToken(lang, {
        action: 'restore',
        hasKnownAccount: Boolean(snapshot.settings.googleAccountEmail),
      });
      await executeDriveRestoreWithToken(token, lang);
    } catch (err) {
      if (err instanceof OAuthRedirectInitiatedError) {
        return;
      }
      const errMsg = err instanceof Error ? err.message : t.toasts.driveConnectError;
      setSyncError(errMsg);
      setDriveFallbackModal({
        message: errMsg,
        action: 'restore',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleQuickCsvBackupFallback = () => {
    const csv = exportSnapshotToCsv(activeSnapshot);
    const filename = `qistkhata-backup-${getTodayISO()}.csv`;
    downloadCsvFile(csv, filename);
    setDriveFallbackModal(null);
    showToast(t.toasts.csvExported);
  };

  const applyRestoredPayload = async (
    payload: BackupPayload,
    backupTime: string,
    adoptedPassword?: string
  ) => {
    const normalized = normalizeBackupPayload(payload);
    const fresh = await mergeAndSaveSyncSnapshot(
      (latestLocal, localDeviceId, nowISO) => {
        const { merged } = mergeSyncData(latestLocal, normalized, {
          localDeviceId,
          nowISO,
        });

        const nextSettings: AppSettings = {
          ...merged.settings,
          ...(adoptedPassword && !latestLocal.settings.backupPasswordEnabled
            ? { backupPasswordEnabled: true, backupPassword: adoptedPassword }
            : {}),
          lastBackupAt: backupTime || nowISO,
          onboardingCompleted:
            merged.businesses.some((b) => !b.deletedAt) ||
            Boolean(latestLocal.settings.onboardingCompleted),
          entriesSinceLastBackup: 0,
        };

        return { ...merged, settings: nextSettings };
      }
    );
    setSnapshot(fresh);
    setSyncError(null);
    setDriveBackupsList(null);
    setSelectedBackupToRestore(null);
    setEncryptedRestorePrompt(null);
    setDecryptPassword('');
    setDecryptError('');
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    setActiveTab('dashboard');
    showToast(getTranslations(fresh.settings.language || 'ur').toasts.restoreSuccess);
  };

  const handleConfirmDriveRestore = async () => {
    if (!driveBackupsList || !selectedBackupToRestore) return;
    setSyncError(null);
    setBackupBusy(true);
    try {
      if (selectedBackupToRestore.isCanonical) {
        setDriveBackupsList(null);
        setSelectedBackupToRestore(null);
        await executeDriveBackupWithToken(driveBackupsList.token, lang);
        return;
      }

      const downloaded = await downloadDriveBackup(
        driveBackupsList.token,
        selectedBackupToRestore.id,
        lang
      );
      if (downloaded.encrypted) {
        const localPass = snapshot.settings.backupPasswordEnabled
          ? snapshot.settings.backupPassword
          : undefined;
        if (localPass) {
          try {
            const payload = await unlockEncryptedBackup(
              downloaded.envelope,
              localPass,
              lang
            );
            await applyRestoredPayload(
              payload,
              selectedBackupToRestore.modifiedTime || selectedBackupToRestore.createdTime
            );
            return;
          } catch {
            // Fall through to prompt if password differs from local encryption password
          }
        }
        setEncryptedRestorePrompt({
          envelope: downloaded.envelope,
          file: selectedBackupToRestore,
          mode: 'restore',
          token: driveBackupsList.token,
        });
        setDecryptPassword('');
        setDecryptError('');
      } else {
        await applyRestoredPayload(
          downloaded.payload,
          selectedBackupToRestore.modifiedTime || selectedBackupToRestore.createdTime
        );
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t.toasts.restoreError;
      setSyncError(errMsg);
      showToast(errMsg, true);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleDecryptAndRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encryptedRestorePrompt) return;
    setDecryptError('');
    setBackupBusy(true);
    manualSyncBusyRef.current = true;
    try {
      const payload = await unlockEncryptedBackup(
        encryptedRestorePrompt.envelope,
        decryptPassword,
        lang
      );
      const enteredPass = decryptPassword;
      if (encryptedRestorePrompt.mode === 'sync') {
        const syncToken = encryptedRestorePrompt.token;
        setEncryptedRestorePrompt(null);
        setDecryptPassword('');
        await executeDriveBackupWithToken(syncToken, lang, enteredPass);
      } else {
        await applyRestoredPayload(
          payload,
          encryptedRestorePrompt.file.modifiedTime ||
            encryptedRestorePrompt.file.createdTime,
          enteredPass
        );
      }
    } catch (err) {
      if (encryptedRestorePrompt.mode === 'sync') {
        syncPasswordBlockedRef.current = true;
        autoSyncRef.current?.pauseError();
      }
      const errMsg =
        err instanceof Error ? err.message : t.toasts.wrongDecryptPassword;
      setDecryptError(errMsg);
      setSyncError(errMsg);
    } finally {
      manualSyncBusyRef.current = false;
      setBackupBusy(false);
    }
  };

  const handleImportCsvData = async (data: ParsedCsvBackup) => {
    const existingStock = snapshot.stockItems || [];
    const stockToImport = data.hasStockItems ? (data.stockItems || []) : existingStock;
    await replaceAllData({
      businesses: data.businesses,
      customers: data.customers,
      ledgerEntries: data.ledgerEntries,
      suppliers: data.suppliers,
      supplierEntries: data.supplierEntries,
      stockItems: stockToImport,
      walletAccounts: data.walletAccounts,
      walletCategories: data.walletCategories,
      walletEntries: data.walletEntries,
      settingsPatch: {
        activeBusinessId: data.businesses[0]?.id,
        shopName: data.businesses[0]?.name || snapshot.settings.shopName,
        shopPhone: data.businesses[0]?.phone || '',
        onboardingCompleted: true,
      },
    });
    await reloadData();
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    setActiveTab('dashboard');
    showToast(t.toasts.csvRestored);
  };

  const handleImportDigiKhataJson = async (data: ParsedDigiKhataImport) => {
    const result = await mergeReconciledDigiKhataImport(
      data,
      activeBusiness?.id ?? snapshot.settings.activeBusinessId
    );
    await reloadData();
    showToast(
      t.toasts.digiKhataImported(
        result.targetBusinessName,
        result.verifiedCustomerCount,
        formatPKR(result.verifiedCustomerNetReceivable),
        result.verifiedSupplierCount,
        formatPKR(result.verifiedSupplierNetPayable)
      )
    );
  };

  useEffect(() => {
    if (!loading) {
      dismissStartupSplash();
    }
  }, [loading]);

  const ledgerCustomer = ledgerCustomerId
    ? businessCustomers.find((c) => c.id === ledgerCustomerId) || null
    : null;

  const ledgerSupplier = ledgerSupplierId
    ? businessSuppliers.find((s) => s.id === ledgerSupplierId) || null
    : null;

  const isAnyOverlayOpen =
    hasOpenDialog ||
    Boolean(billPreview) ||
    Boolean(gaveTargetCustomerId) ||
    Boolean(editingSaleContext) ||
    Boolean(gotTargetCustomerId) ||
    supplierEntrySheet.open ||
    simpleCashBillOpen ||
    customerModal.open ||
    supplierModal.open ||
    stockModal.open ||
    businessFormModal.open ||
    businessSwitcherOpen ||
    Boolean(driveBackupsList) ||
    Boolean(selectedBackupToRestore) ||
    Boolean(encryptedRestorePrompt) ||
    Boolean(prunePrompt) ||
    Boolean(driveFallbackModal) ||
    shortcutsHelpOpen;

  const isCalculatorViewTop =
    Boolean(activeBusiness) &&
    !ledgerCustomer &&
    !ledgerSupplier &&
    activeTab === 'calculator';

  const shortcutCtxRef = useRef({
    isPinLocked: loading || isPinLocked || isLicenseLocked,
    isAnyOverlayOpen,
    activeBusiness,
    activeTab,
    ledgerCustomer,
    ledgerSupplier,
    isCalculatorView: isCalculatorViewTop,
  });
  shortcutCtxRef.current = {
    isPinLocked: loading || isPinLocked || isLicenseLocked,
    isAnyOverlayOpen,
    activeBusiness,
    activeTab,
    ledgerCustomer,
    ledgerSupplier,
    isCalculatorView: isCalculatorViewTop,
  };

  // Global desktop keyboard handler (declared above early returns to satisfy Rules of Hooks):
  // 1) Tab / Shift+Tab focus trap inside the topmost open dialog.
  // 2) Single-key shortcuts (H, C, S, W, K, P, T, /, Numpad/, N, G, R, ?) via event.code.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shortcutCtxRef.current.isPinLocked) {
        return;
      }
      if (handleDialogFocusTrapKeyDown(e)) {
        return;
      }

      const ctx = shortcutCtxRef.current;
      // Compute typing state live from the DOM so unmounted inputs (after clicking
      // a button or sidebar item) never leave shortcuts stuck disabled.
      const liveIsTyping =
        isTypingTargetForShortcut(document.activeElement) ||
        isTypingTargetForShortcut(e.target);
      const action = resolveDesktopShortcut(e, {
        isPinLocked: ctx.isPinLocked,
        hasOpenDialog: ctx.isAnyOverlayOpen || Boolean(getTopOpenDialog()),
        isTyping: liveIsTyping,
        hasActiveBusiness: Boolean(ctx.activeBusiness),
        isCustomerLedgerOpen: Boolean(ctx.ledgerCustomer),
        isCashCustomerLedger: Boolean(
          ctx.ledgerCustomer && isCashCustomerId(ctx.ledgerCustomer.id)
        ),
        isCalculatorView: ctx.isCalculatorView,
      });
      if (!action) return;

      e.preventDefault();
      const targetTab = NAV_SHORTCUT_ACTION_TO_TAB[action];
      if (targetTab) {
        setIsUserTyping(false);
        setLedgerCustomerId(null);
        setLedgerSupplierId(null);
        if (targetTab === 'calculator' && ctx.activeTab !== 'calculator') {
          setPreviousTab(ctx.activeTab);
        } else if (targetTab !== 'calculator') {
          setPreviousTab(targetTab);
          setCalculatorCustomerId(null);
        }
        setActiveTab(targetTab);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      } else if (action === 'open_help') {
        setShortcutsHelpOpen(true);
      } else if (action === 'focus_search') {
        setIsUserTyping(false);
        if (ctx.activeTab === 'suppliers' && !ctx.ledgerSupplier && !ctx.ledgerCustomer) {
          setFocusSupplierSearchTrigger((n) => n + 1);
        } else if (ctx.activeTab === 'stock' && !ctx.ledgerSupplier && !ctx.ledgerCustomer) {
          setFocusStockSearchTrigger((n) => n + 1);
        } else {
          setLedgerCustomerId(null);
          setLedgerSupplierId(null);
          setPreviousTab('customers');
          setActiveTab('customers');
          setFocusSearchTrigger((n) => n + 1);
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }
      } else if (action === 'primary_new') {
        if (getBusinessShopType(ctx.activeBusiness) === 'cash_simple') {
          setSimpleCashBillOpen(true);
        } else {
          setCustomerModal({ open: true, editing: null });
        }
      } else if (action === 'customer_gave' && ctx.ledgerCustomer) {
        setGaveTargetCustomerId(ctx.ledgerCustomer.id);
      } else if (action === 'customer_got' && ctx.ledgerCustomer) {
        setGotTargetCustomerId(ctx.ledgerCustomer.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (loading) {
    if (hasStartupSplash()) {
      return null;
    }
    return (
      <div className="min-h-screen bg-[#0B5D46] flex flex-col items-center justify-center p-6 text-center">
        <Logo size={96} label={t.logoAriaLabel} />
        <div className="mt-4 text-3xl font-bold text-[#F7F3E8]" lang="ur" dir="rtl">
          قسط کھاتہ
        </div>
      </div>
    );
  }

  // Offline per-device activation lock gate (active only when PUBLIC_KEY is set)
  if (isLicenseLocked) {
    return (
      <LicenseLockScreen
        lang={lang}
        deviceCode={licenseState.deviceCode}
        onChangeLanguage={(nextLang) => {
          if (nextLang === lang) return;
          setSnapshot((prev) => ({
            ...prev,
            settings: { ...prev.settings, language: nextLang },
          }));
        }}
        onDownloadBackup={() => {
          const csv = exportSnapshotToCsv(activeSnapshot);
          const filename = `qistkhata-backup-${getTodayISO()}.csv`;
          downloadCsvFile(csv, filename);
        }}
        onActivated={() => {
          setLicenseState((prev) => ({ ...prev, activated: true }));
          lastEntriesSinceBackupRef.current = snapshot.settings.entriesSinceLastBackup;
          autoSyncReadyRef.current = true;
        }}
      />
    );
  }

  // Optional 4-digit PIN Lock Gate
  if (
    !unlocked &&
    snapshot.settings.pinEnabled &&
    snapshot.settings.pinHash &&
    snapshot.settings.pinSalt
  ) {
    return (
      <PinLockScreen
        lang={lang}
        shopName={activeBusiness?.name || snapshot.settings.shopName}
        pinHash={snapshot.settings.pinHash}
        pinSalt={snapshot.settings.pinSalt}
        onUnlock={() => setUnlocked(true)}
      />
    );
  }

  const supplierEntryTarget = supplierEntrySheet.supplierId
    ? businessSuppliers.find((s) => s.id === supplierEntrySheet.supplierId) || null
    : null;
  const supplierEntryTargetSummary = supplierEntryTarget
    ? computeSupplierLedger(supplierEntryTarget, businessSupplierEntries)
    : null;

  const gaveTargetCustomer = gaveTargetCustomerId
    ? businessCustomers.find((c) => c.id === gaveTargetCustomerId) || null
    : null;
  const gaveTargetSummary = gaveTargetCustomer
    ? computeCustomerLedger(gaveTargetCustomer, businessEntries)
    : null;

  const editingSaleCustomer = editingSaleContext
    ? businessCustomers.find((c) => c.id === editingSaleContext.customerId) || null
    : null;
  const editingSaleSummary = editingSaleCustomer
    ? computeCustomerLedger(editingSaleCustomer, businessEntries)
    : null;

  const gotTargetCustomer = gotTargetCustomerId
    ? businessCustomers.find((c) => c.id === gotTargetCustomerId) || null
    : null;
  const gotTargetSummary = gotTargetCustomer
    ? computeCustomerLedger(gotTargetCustomer, businessEntries)
    : null;

  const desktopNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: Home },
    { id: 'customers', label: t.nav.customers, icon: Users },
    { id: 'suppliers', label: t.nav.suppliers, icon: Truck },
    { id: 'stock', label: t.nav.stock, icon: Package },
    { id: 'wallet', label: t.nav.wallet, icon: Wallet },
    { id: 'calculator', label: t.nav.calculator, icon: Calculator },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  // Clean 5-tab mobile bottom nav (unchanged: Home, Customers, Suppliers, Reports, Settings)
  const mobileNavItems = desktopNavItems.filter(
    (item) => item.id !== 'calculator' && item.id !== 'wallet' && item.id !== 'stock'
  );

  const handleSelectTab = (tab: ActiveTab) => {
    setIsUserTyping(false);
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    if (tab === 'calculator' && activeTab !== 'calculator') {
      setPreviousTab(activeTab);
    } else if (tab !== 'calculator') {
      setPreviousTab(tab);
      setCalculatorCustomerId(null);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenCustomersSearch = () => {
    setLedgerCustomerId(null);
    setLedgerSupplierId(null);
    setPreviousTab('customers');
    setActiveTab('customers');
    setFocusSearchTrigger((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const currentScreenTitle = ledgerCustomer
    ? ledgerCustomer.name
    : ledgerSupplier
      ? ledgerSupplier.name
      : desktopNavItems.find((n) => n.id === activeTab)?.label ||
        activeBusiness?.name ||
        t.appDefaultName;

  const isCalculatorView =
    Boolean(activeBusiness) &&
    !ledgerCustomer &&
    !ledgerSupplier &&
    activeTab === 'calculator';

  const showBottomNav =
    Boolean(activeBusiness) && !ledgerCustomer && !ledgerSupplier && !isCalculatorView;

  return (
    <div
      dir={dir}
      className="min-h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] flex flex-col lg:flex-row overflow-x-clip"
    >
      {/* Desktop Sidebar (Logical start side: Right in RTL Urdu, Left in LTR Roman/English) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:start-0 bg-white border-e border-[var(--theme-border)] z-30">
        <div className="h-16 px-3.5 border-b border-[var(--theme-divider)] flex items-center">
          {activeBusiness ? (
            <button
              type="button"
              onClick={() => setBusinessSwitcherOpen(true)}
              className="w-full min-h-[44px] px-2.5 rounded-xl flex items-center justify-between gap-2 hover:bg-[var(--theme-bg)] transition text-start"
              title={t.business.switcherTitle}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Logo size={36} label={t.logoAriaLabel} className="shrink-0" />
                <span className="text-base font-bold text-[var(--theme-text)] truncate">
                  <bdi className="bidi-plain">{activeBusiness.name}</bdi>
                </span>
              </span>
              <ChevronDown className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
            </button>
          ) : (
            <div className="px-2 flex items-center gap-2.5 min-w-0">
              <Logo size={36} label={t.logoAriaLabel} className="shrink-0" />
              <span className="text-base font-bold text-[var(--theme-text)] truncate">
                {t.appDefaultName}
              </span>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const shortcutKey = NAV_SHORTCUT_KEYS[item.id];
            const active =
              activeTab === item.id && !ledgerCustomer && !ledgerSupplier;
            return (
              <button
                key={item.id}
                type="button"
                title={`${item.label} (${shortcutKey})`}
                disabled={
                  !activeBusiness &&
                  item.id !== 'dashboard' &&
                  item.id !== 'settings' &&
                  item.id !== 'wallet'
                }
                onClick={() => handleSelectTab(item.id)}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-2 text-sm font-bold transition whitespace-nowrap disabled:opacity-40 ${
                  active
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'text-[#334155] hover:bg-[var(--theme-bg)] hover:text-[var(--theme-text)]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <kbd
                  dir="ltr"
                  aria-hidden="true"
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-num border shrink-0 leading-none ${
                    active
                      ? 'bg-white/20 border-white/30 text-white'
                      : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]'
                  }`}
                >
                  {shortcutKey}
                </kbd>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--theme-divider)] space-y-2">
          <PWAInstallButton lang={lang} variant="compact" />
          <button
            type="button"
            onClick={() => setShortcutsHelpOpen(true)}
            className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--theme-border)] bg-white hover:bg-[var(--theme-bg)] text-xs font-bold text-[#475569] flex items-center justify-between gap-2 transition"
          >
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <Keyboard className="w-4 h-4 shrink-0 text-[var(--theme-primary)]" />
              <span className="truncate">{t.shortcuts.title}</span>
            </span>
            <kbd
              dir="ltr"
              className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-bold font-num text-[#334155] shrink-0"
            >
              ?
            </kbd>
          </button>
        </div>
      </aside>

      {/* Main Content Area (Logical start padding matches sidebar width) */}
      <div className="flex-1 flex flex-col lg:ps-64 min-w-0">
        {/* Universal Top Bar on EVERY screen (fits cleanly down to 320px width) */}
        <header className="no-print sticky top-0 z-30 pt-safe bg-[var(--header-bg)] text-[var(--header-fg)] border-b border-[var(--header-border)] [box-shadow:var(--header-shadow)]">
          <div className="min-h-[54px] px-3 min-[360px]:px-4 sm:px-6 px-safe flex items-center justify-between gap-1.5 sm:gap-2">
            {/* Mobile: Single Business Switcher trigger; Desktop: Current Screen Title */}
            <div className="min-w-0 flex-1">
              {activeBusiness ? (
                <button
                  type="button"
                  onClick={() => setBusinessSwitcherOpen(true)}
                  className="lg:hidden inline-flex items-center gap-2 max-w-full min-w-0 min-h-[40px] px-1.5 -ms-1.5 rounded-xl hover:bg-[var(--header-hover-bg)] transition text-start"
                  aria-label={t.business.switcherTitle}
                >
                  <Logo size={36} label={t.logoAriaLabel} className="shrink-0" />
                  <span className="text-xs min-[360px]:text-sm sm:text-base font-bold text-[var(--header-fg)] truncate">
                    <bdi className="bidi-plain">{activeBusiness.name}</bdi>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 min-[360px]:w-4 min-[360px]:h-4 text-[var(--header-muted)] shrink-0" />
                </button>
              ) : (
                <span className="lg:hidden inline-flex items-center gap-2 max-w-full min-w-0 text-xs min-[360px]:text-sm sm:text-base font-bold text-[var(--header-fg)] truncate">
                  <Logo size={36} label={t.logoAriaLabel} className="shrink-0" />
                  <span className="truncate">{t.appDefaultName}</span>
                </span>
              )}

              <span className="hidden lg:inline text-base font-bold text-[var(--header-fg)] truncate">
                <bdi className="bidi-plain">{currentScreenTitle}</bdi>
              </span>
            </div>

            {/* Language Dropdown Button + Compact Install on Mobile */}
            <div className="flex items-center gap-1 min-[360px]:gap-1.5 sm:gap-2 shrink-0">
              <LanguageSwitcher
                value={lang}
                onChange={handleChangeLanguage}
                variant="dropdown"
              />
              <div className="lg:hidden">
                <PWAInstallButton lang={lang} variant="compact" />
              </div>
            </div>
          </div>
        </header>

        {/* Offline Banner */}
        {!isOnline && (
          <div className="no-print bg-[#FEF3C7] border-b border-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#92400E] flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {/* Full-screen PWA Update Prompt (replaces small banner; never opens/reloads while a form is open or user is typing) */}
        {(swUpdateState.status === 'applying' ||
          ((swUpdateState.status === 'ready' || swUpdateState.status === 'error') &&
            !swUpdateState.dismissed &&
            !isUserTyping &&
            !hasOpenDialog &&
            !billPreview &&
            !gaveTargetCustomerId &&
            !editingSaleContext &&
            !gotTargetCustomerId &&
            !supplierEntrySheet.open &&
            !simpleCashBillOpen &&
            !shortcutsHelpOpen &&
            !customerModal.open &&
            !supplierModal.open &&
            !businessFormModal.open &&
            !businessSwitcherOpen &&
            !driveBackupsList &&
            !selectedBackupToRestore &&
            !encryptedRestorePrompt &&
            !prunePrompt &&
            !driveFallbackModal &&
            !isCalculatorView)) && (
          <FullScreenUpdateOverlay
            lang={lang}
            status={swUpdateState.status}
            onUpdateNow={() => {
              void applySwUpdate();
            }}
            onContinue={() => {
              dismissSwUpdate();
            }}
          />
        )}

        {/* Toast Notification */}
        {toast && (
          <div className="no-print fixed top-safe-toast left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)]">
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm font-semibold shadow-lg flex items-center justify-between gap-3 ${
                toast.isError ? 'bg-[#B91C1C] text-white' : 'bg-[#0F1F1A] text-white'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="shrink-0 opacity-80 hover:opacity-100"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active Screen Container */}
        <main
          className={
            isCalculatorView
              ? 'flex-1 w-full max-w-full min-w-0 lg:max-w-5xl lg:mx-auto p-0 lg:px-6 lg:py-4'
              : `flex-1 w-full max-w-5xl min-w-0 mx-auto px-page-safe py-3.5 sm:py-5 space-y-4 overflow-y-visible ${
                  showBottomNav ? 'pb-24 pb-nav-safe lg:pb-12' : 'pb-24 lg:pb-12'
                }`
          }
        >
          {/* iPhone/Safari non-standalone install & storage reminder banner */}
          {!isCalculatorView && <IOSInstallBanner lang={lang} />}

          {ledgerCustomer && activeBusiness ? (
            <CustomerLedgerScreen
              lang={lang}
              business={activeBusiness}
              customer={ledgerCustomer}
              ledgerEntries={businessEntries}
              onBack={() => setLedgerCustomerId(null)}
              onOpenEditCustomer={(cust) => {
                if (isCashCustomerId(cust.id)) return;
                setCustomerModal({ open: true, editing: cust });
              }}
              onUpdateCustomerPlan={handleUpdateCustomerPlan}
              onOpenGave={() => setGaveTargetCustomerId(ledgerCustomer.id)}
              onOpenGot={() => setGotTargetCustomerId(ledgerCustomer.id)}
              onOpenBillPreview={(bill) =>
                setBillPreview({ bill, isFreshSave: false })
              }
              onUpdateEntry={handleUpdateEntry}
              onOpenEditSale={handleOpenEditSale}
              onDeleteEntry={handleDeleteEntry}
              onDeleteCustomer={handleDeleteCustomer}
              onRefreshData={async () => {
                await reloadData();
              }}
              onShowToast={showToast}
            />
          ) : ledgerSupplier && activeBusiness ? (
            <SupplierLedgerScreen
              lang={lang}
              business={activeBusiness}
              supplier={ledgerSupplier}
              supplierEntries={businessSupplierEntries}
              onBack={() => setLedgerSupplierId(null)}
              onOpenEditSupplier={(sup) =>
                setSupplierModal({ open: true, editing: sup })
              }
              onOpenEntrySheet={(type) =>
                setSupplierEntrySheet({
                  open: true,
                  supplierId: ledgerSupplier.id,
                  type,
                  editingEntry: null,
                })
              }
              onOpenEditPurchase={(entry) =>
                setSupplierEntrySheet({
                  open: true,
                  supplierId: ledgerSupplier.id,
                  type: 'purchase',
                  editingEntry: entry,
                })
              }
              onUpdateEntry={handleUpdateSupplierEntry}
              onDeleteEntry={handleDeleteSupplierEntry}
              onDeleteSupplier={handleDeleteSupplier}
              onShowToast={showToast}
            />
          ) : activeTab === 'wallet' ? (
            <WalletScreen
              lang={lang}
              settings={activeSnapshot.settings}
              walletAccounts={activeSnapshot.walletAccounts}
              walletCategories={activeSnapshot.walletCategories}
              walletEntries={activeSnapshot.walletEntries}
              onSaveSettings={handleSaveSettings}
              onEnsureWalletDefaults={handleEnsureWalletDefaults}
              onSaveAccount={handleSaveWalletAccount}
              onDeleteAccount={handleDeleteWalletAccount}
              onSaveCategory={handleSaveWalletCategory}
              onDeleteCategory={handleDeleteWalletCategory}
              onSaveEntry={handleSaveWalletEntry}
              onDeleteEntry={handleDeleteWalletEntry}
              onShowToast={showToast}
            />
          ) : !activeBusiness || activeTab === 'dashboard' ? (
            <>
              {(swUpdateState.status === 'ready' || swUpdateState.status === 'error') &&
                swUpdateState.dismissed && (
                  <div
                    role="status"
                    data-update-banner="true"
                    className="no-print rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <RefreshCw className="w-4 h-4 shrink-0 text-[var(--theme-primary)]" />
                      <span className="text-xs sm:text-sm font-bold text-[#0F1F1A] truncate">
                        {swUpdateState.status === 'error'
                          ? t.pwa.updateFailedTitle
                          : t.pwa.updateReadyText}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void applySwUpdate();
                      }}
                      className="shrink-0 min-h-[34px] px-3 rounded-lg bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white text-xs font-bold transition whitespace-nowrap"
                    >
                      {swUpdateState.status === 'error'
                        ? t.pwa.tryAgainBtn
                        : t.pwa.updateNowBtn}
                    </button>
                  </div>
                )}
              <DashboardScreen
              lang={lang}
              activeBusiness={activeBusiness}
              allBusinesses={activeSnapshot.businesses}
              customers={businessCustomers}
              ledgerEntries={businessEntries}
              suppliers={businessSuppliers}
              supplierEntries={businessSupplierEntries}
              allCustomers={activeSnapshot.customers}
              allLedgerEntries={activeSnapshot.ledgerEntries}
              allSuppliers={activeSnapshot.suppliers}
              allSupplierEntries={activeSnapshot.supplierEntries}
              allStockItems={activeSnapshot.stockItems || []}
              showAllBusinesses={showAllBusinesses}
              onToggleAllBusinesses={setShowAllBusinesses}
              settings={activeSnapshot.settings}
              backupBusy={backupBusy}
              isOnline={isOnline}
              syncError={syncError}
              onCreateFirstBusiness={handleCreateFirstBusiness}
              onBackupNow={handleBackupNow}
              onStartGoogleRestore={handleStartGoogleRestore}
              onOpenAddCustomer={() =>
                setCustomerModal({ open: true, editing: null })
              }
              onOpenNewBill={() => setSimpleCashBillOpen(true)}
              onOpenCustomersSearch={handleOpenCustomersSearch}
              onOpenCustomers={() => handleSelectTab('customers')}
              onOpenSuppliers={() => handleSelectTab('suppliers')}
              onOpenStock={() => handleSelectTab('stock')}
              stockItems={businessStockItems}
              onOpenCalculator={() => handleSelectTab('calculator')}
              onOpenWallet={() => handleSelectTab('wallet')}
              onOpenReports={() => handleSelectTab('reports')}
              onOpenLedger={(custId) => setLedgerCustomerId(custId)}
              onQuickGotForCustomer={(custId) => setGotTargetCustomerId(custId)}
            />
            </>
          ) : activeTab === 'customers' ? (
            <CustomersScreen
              lang={lang}
              business={activeBusiness}
              customers={businessCustomers}
              ledgerEntries={businessEntries}
              focusSearchTrigger={focusSearchTrigger}
              hasOpenDialog={isAnyOverlayOpen}
              onOpenAddCustomer={(initialName) =>
                setCustomerModal({
                  open: true,
                  editing: null,
                  initialName,
                })
              }
              onOpenLedger={(custId) => setLedgerCustomerId(custId)}
              onOpenCalculator={() => handleSelectTab('calculator')}
            />
          ) : activeTab === 'suppliers' ? (
            <SuppliersScreen
              lang={lang}
              business={activeBusiness}
              suppliers={businessSuppliers}
              supplierEntries={businessSupplierEntries}
              focusSearchTrigger={focusSupplierSearchTrigger}
              hasOpenDialog={isAnyOverlayOpen}
              onOpenAddSupplier={(initialName) =>
                setSupplierModal({
                  open: true,
                  editing: null,
                  initialName,
                })
              }
              onOpenSupplierLedger={(supId) => setLedgerSupplierId(supId)}
            />
          ) : activeTab === 'stock' ? (
            <StockScreen
              lang={lang}
              business={activeBusiness}
              stockItems={businessStockItems}
              ledgerEntries={businessEntries}
              supplierEntries={businessSupplierEntries}
              allBusinesses={activeSnapshot.businesses}
              allStockItems={activeSnapshot.stockItems || []}
              allLedgerEntries={activeSnapshot.ledgerEntries}
              allSupplierEntries={activeSnapshot.supplierEntries}
              showAllBusinesses={showAllBusinesses}
              onToggleAllBusinesses={setShowAllBusinesses}
              focusSearchTrigger={focusStockSearchTrigger}
              hasOpenDialog={isAnyOverlayOpen}
              onOpenAddItem={() =>
                setStockModal({
                  open: true,
                  editing: null,
                })
              }
              onOpenEditItem={(item) =>
                setStockModal({
                  open: true,
                  editing: item,
                })
              }
            />
          ) : activeTab === 'calculator' ? (
            <CalculatorScreen
              lang={lang}
              business={activeBusiness}
              customers={businessCustomers}
              ledgerEntries={businessEntries}
              nextReceiptSeq={snapshot.settings.nextReceiptSeq}
              deviceId={snapshot.settings.deviceId}
              initialCustomerId={calculatorCustomerId}
              onBack={() => handleSelectTab('dashboard')}
              onSaveEntries={handleSaveLedgerEntries}
              onShowToast={showToast}
            />
          ) : activeTab === 'reports' ? (
            <ReportsScreen
              lang={lang}
              business={activeBusiness}
              customers={businessCustomers}
              ledgerEntries={businessEntries}
              suppliers={businessSuppliers}
              supplierEntries={businessSupplierEntries}
              allBusinesses={activeSnapshot.businesses}
              allCustomers={activeSnapshot.customers}
              allLedgerEntries={activeSnapshot.ledgerEntries}
              allSuppliers={activeSnapshot.suppliers}
              allSupplierEntries={activeSnapshot.supplierEntries}
              showAllBusinesses={showAllBusinesses}
              onToggleAllBusinesses={setShowAllBusinesses}
              onOpenLedger={(custId) => setLedgerCustomerId(custId)}
              onOpenSupplierLedger={(supId) => setLedgerSupplierId(supId)}
              onShowToast={showToast}
            />
          ) : (
            <SettingsScreen
              lang={lang}
              snapshot={activeSnapshot}
              activeBusiness={activeBusiness}
              storagePersisted={storagePersisted}
              backupBusy={backupBusy}
              isOnline={isOnline}
              syncError={syncError}
              onChangeLanguage={handleChangeLanguage}
              onSaveSettings={handleSaveSettings}
              onAddBusiness={() =>
                setBusinessFormModal({ open: true, editing: null })
              }
              onEditBusiness={(biz) =>
                setBusinessFormModal({ open: true, editing: biz })
              }
              onDeleteBusiness={handleDeleteBusiness}
              onSelectBusiness={handleSelectBusiness}
              onSaveBusinessShopType={handleSaveBusinessShopType}
              onBackupNow={handleBackupNow}
              onOpenDriveRestore={handleStartGoogleRestore}
              onSwitchGoogleAccount={handleSwitchGoogleAccount}
              onDisconnectGoogleAccount={handleDisconnectGoogleAccount}
              onImportCsvData={handleImportCsvData}
              onImportDigiKhataJson={handleImportDigiKhataJson}
              onSaveCustomerSavedPlan={handleSaveSavedInstallmentPlan}
              onRefreshData={async () => {
                await reloadData();
              }}
              onResetAllData={handleResetAllData}
              onShowToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar (hidden on Customer & Supplier Ledger Pages) */}
      {showBottomNav && (
        <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 fixed-bottom-nav bg-white border-t border-[var(--theme-border)] px-safe shadow-[0_-2px_10px_rgba(15,31,26,0.05)]">
          <div className="grid grid-cols-5 h-16">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 transition ${
                    active
                      ? 'text-[var(--theme-primary)] font-bold'
                      : 'text-[var(--theme-text-muted)] font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[11px] leading-none whitespace-nowrap truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Business Switcher Modal */}
      {activeBusiness && (
        <BusinessSwitcherModal
          open={businessSwitcherOpen}
          lang={lang}
          businesses={activeSnapshot.businesses}
          activeBusinessId={activeBusiness.id}
          customers={activeSnapshot.customers}
          ledgerEntries={activeSnapshot.ledgerEntries}
          onSelectBusiness={handleSelectBusiness}
          onAddBusinessClick={() =>
            setBusinessFormModal({ open: true, editing: null })
          }
          onClose={() => setBusinessSwitcherOpen(false)}
        />
      )}

      {/* Add / Edit Business Modal */}
      <BusinessFormModal
        open={businessFormModal.open}
        lang={lang}
        editingBusiness={businessFormModal.editing}
        onSave={handleSaveBusiness}
        onClose={() => setBusinessFormModal({ open: false, editing: null })}
      />

      {/* Global Add / Edit Customer Modal (ONLY Name is required) */}
      {activeBusiness && (
        <CustomerFormModal
          open={customerModal.open}
          lang={lang}
          businessId={activeBusiness.id}
          editingCustomer={customerModal.editing}
          initialName={customerModal.initialName}
          existingCustomers={businessCustomers}
          onOpenExistingCustomer={(customerId) => {
            setCustomerModal({ open: false, editing: null });
            setLedgerCustomerId(customerId);
          }}
          onSave={handleSaveCustomer}
          onClose={() => {
            returnToSimpleBillRef.current = false;
            setCustomerModal({ open: false, editing: null });
          }}
        />
      )}

      {/* Global Add / Edit Supplier Modal */}
      {activeBusiness && (
        <SupplierFormModal
          open={supplierModal.open}
          lang={lang}
          businessId={activeBusiness.id}
          editingSupplier={supplierModal.editing}
          initialName={supplierModal.initialName}
          onSave={handleSaveSupplier}
          onClose={() => setSupplierModal({ open: false, editing: null })}
        />
      )}

      {/* Global Add / Edit Stock Item Modal */}
      {activeBusiness && (
        <StockItemModal
          open={stockModal.open}
          lang={lang}
          businessId={activeBusiness.id}
          stockItems={businessStockItems}
          ledgerEntries={businessEntries}
          supplierEntries={businessSupplierEntries}
          editingItem={stockModal.editing}
          onSave={handleSaveStockItem}
          onDelete={handleDeleteStockItem}
          onClose={() => setStockModal({ open: false, editing: null })}
        />
      )}

      {/* Supplier Purchase / Payment Bottom Sheet */}
      {activeBusiness && supplierEntryTarget && supplierEntryTargetSummary && (
        <SupplierEntrySheet
          open={supplierEntrySheet.open}
          type={supplierEntrySheet.type}
          lang={lang}
          business={activeBusiness}
          supplier={supplierEntryTarget}
          currentPayable={supplierEntryTargetSummary.payable}
          walletLinkEnabled={walletLinkEnabled}
          walletAccounts={activeSnapshot.walletAccounts}
          defaultWalletAccountId={defaultBusinessWalletAccountId}
          stockItems={businessStockItems}
          ledgerEntries={businessEntries}
          supplierEntries={businessSupplierEntries}
          editingEntry={supplierEntrySheet.editingEntry ?? null}
          onSaveEntry={handleSaveSupplierEntry}
          onUpdateEntry={handleUpdateSupplierEntry}
          onClose={() =>
            setSupplierEntrySheet((prev) => ({
              ...prev,
              open: false,
              supplierId: null,
              editingEntry: null,
            }))
          }
        />
      )}

      {/* DigiKhata Red "I GAVE" Bottom Sheet */}
      {activeBusiness && gaveTargetCustomer && gaveTargetSummary && (
        <IGaveSheet
          open={Boolean(gaveTargetCustomer)}
          lang={lang}
          business={activeBusiness}
          customer={gaveTargetCustomer}
          currentBalance={gaveTargetSummary.balance}
          existingSalesCount={gaveTargetSummary.salesCount}
          nextReceiptSeq={snapshot.settings.nextReceiptSeq}
          deviceId={snapshot.settings.deviceId}
          walletLinkEnabled={walletLinkEnabled}
          walletAccounts={activeSnapshot.walletAccounts}
          defaultWalletAccountId={defaultBusinessWalletAccountId}
          itemSuggestions={businessItemSuggestions}
          stockItems={businessStockItems}
          ledgerEntries={businessEntries}
          supplierEntries={businessSupplierEntries}
          onSaveEntries={handleSaveLedgerEntries}
          onClose={() => setGaveTargetCustomerId(null)}
        />
      )}

      {/* Full Bill Edit Sheet (reuses IGaveSheet with locked sale type & pre-filled items/details) */}
      {activeBusiness && editingSaleContext && editingSaleCustomer && editingSaleSummary && (
        <IGaveSheet
          open={Boolean(editingSaleContext)}
          lang={lang}
          business={activeBusiness}
          customer={editingSaleCustomer}
          currentBalance={editingSaleContext.entry.balanceBefore ?? 0}
          existingSalesCount={editingSaleSummary.salesCount}
          nextReceiptSeq={snapshot.settings.nextReceiptSeq}
          deviceId={snapshot.settings.deviceId}
          walletLinkEnabled={walletLinkEnabled}
          walletAccounts={activeSnapshot.walletAccounts}
          defaultWalletAccountId={defaultBusinessWalletAccountId}
          itemSuggestions={businessItemSuggestions}
          stockItems={businessStockItems}
          ledgerEntries={businessEntries}
          supplierEntries={businessSupplierEntries}
          editingEntry={editingSaleContext.entry}
          linkedAdvanceEntry={editingSaleContext.linkedAdvanceEntry}
          initialWalletAccountId={editingSaleContext.initialWalletAccountId}
          onSaveEntries={handleSaveLedgerEntries}
          onSaveEdit={handleSaveEditedSale}
          onClose={() => setEditingSaleContext(null)}
        />
      )}

      {/* DigiKhata Green "I GOT" Bottom Sheet */}
      {activeBusiness && gotTargetCustomer && gotTargetSummary && (
        <IGotSheet
          open={Boolean(gotTargetCustomer)}
          lang={lang}
          business={activeBusiness}
          customer={gotTargetCustomer}
          currentBalance={gotTargetSummary.balance}
          existingSalesCount={gotTargetSummary.salesCount}
          firstDueDate={gotTargetSummary.firstDueDate}
          nonAdvancePaidInCycle={gotTargetSummary.nonAdvancePaidInCycle}
          nextReceiptSeq={snapshot.settings.nextReceiptSeq}
          deviceId={snapshot.settings.deviceId}
          walletLinkEnabled={walletLinkEnabled}
          walletAccounts={activeSnapshot.walletAccounts}
          defaultWalletAccountId={defaultBusinessWalletAccountId}
          onSaveEntries={handleSaveLedgerEntries}
          onClose={() => setGotTargetCustomerId(null)}
        />
      )}

      {/* Simple Cash Shop "New Bill" Sheet */}
      {activeBusiness && (
        <SimpleCashBillSheet
          open={simpleCashBillOpen}
          lang={lang}
          business={activeBusiness}
          customers={businessCustomers}
          ledgerEntries={businessEntries}
          nextReceiptSeq={snapshot.settings.nextReceiptSeq}
          deviceId={snapshot.settings.deviceId}
          walletLinkEnabled={walletLinkEnabled}
          walletAccounts={activeSnapshot.walletAccounts}
          defaultWalletAccountId={defaultBusinessWalletAccountId}
          itemSuggestions={businessItemSuggestions}
          stockItems={businessStockItems}
          supplierEntries={businessSupplierEntries}
          externallySelectedCustomerId={simpleBillReturnCustomerId}
          onConsumeExternalCustomer={() => setSimpleBillReturnCustomerId(null)}
          externalModalOpen={customerModal.open}
          onRequestCreateCustomer={(initialName) => {
            returnToSimpleBillRef.current = true;
            setCustomerModal({ open: true, editing: null, initialName });
          }}
          onSaveEntries={handleSaveLedgerEntries}
          onClose={() => {
            returnToSimpleBillRef.current = false;
            setSimpleBillReturnCustomerId(null);
            setSimpleCashBillOpen(false);
          }}
        />
      )}

      {/* Bill / Receipt Share Modal (Previous balance / This sale / Payment received / Total due now) */}
      <BillReceiptModal
        bill={billPreview?.bill || null}
        appLang={lang}
        isFreshSave={Boolean(billPreview?.isFreshSave)}
        onClose={() => setBillPreview(null)}
      />

      {/* Desktop Keyboard Shortcuts Help Window */}
      <KeyboardShortcutsModal
        open={shortcutsHelpOpen}
        lang={lang}
        isSimpleCashShop={
          Boolean(activeBusiness) && getBusinessShopType(activeBusiness) === 'cash_simple'
        }
        onClose={() => setShortcutsHelpOpen(false)}
      />

      {/* Drive Restore Selection & Confirmation Modal */}
      {driveBackupsList && selectedBackupToRestore && !encryptedRestorePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F1F1A]">
                {t.modals.restoreTitle}
              </h3>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => {
                  setDriveBackupsList(null);
                  setSelectedBackupToRestore(null);
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] p-4 text-sm space-y-1">
              <p className="font-bold text-[var(--theme-primary-text)]">{t.modals.latestFound}</p>
              <p className="text-xs font-mono text-[var(--theme-primary-text)] truncate" dir="ltr">
                {selectedBackupToRestore.name}
              </p>
              <p className="text-[var(--theme-text)]">
                {t.modals.dateLabel}{' '}
                <strong>
                  {formatDateTime(
                    selectedBackupToRestore.modifiedTime ||
                      selectedBackupToRestore.createdTime,
                    lang
                  )}
                </strong>
              </p>
              <p className="text-[var(--theme-text)]">
                {t.modals.sizeLabel}{' '}
                <strong className="font-num">
                  {formatBytes(selectedBackupToRestore.size)}
                </strong>
              </p>
            </div>

            {driveBackupsList.files.length > 1 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--theme-text-muted)]">
                  {t.modals.availableBackups(driveBackupsList.files.length)}
                </p>
                <div className="max-h-40 overflow-y-auto divide-y divide-[var(--theme-divider)] border border-[var(--theme-border)] rounded-xl">
                  {driveBackupsList.files.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedBackupToRestore(f)}
                      className={`w-full px-3 py-2.5 text-start text-xs flex items-center justify-between gap-2 ${
                        selectedBackupToRestore.id === f.id
                          ? 'bg-[var(--theme-primary-soft)] font-bold text-[var(--theme-primary-text)]'
                          : 'bg-white text-[#334155] hover:bg-[var(--theme-bg)]'
                      }`}
                    >
                      <span className="truncate">
                        {formatDateTime(f.modifiedTime || f.createdTime, lang)}
                      </span>
                      <span className="font-num shrink-0">{formatBytes(f.size)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-[#B45309]">{t.modals.overwriteWarning}</p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={backupBusy}
                onClick={handleConfirmDriveRestore}
                className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] disabled:opacity-60"
              >
                {backupBusy ? t.modals.restoringBtn : t.modals.confirmRestoreBtn}
              </button>
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => {
                  setDriveBackupsList(null);
                  setSelectedBackupToRestore(null);
                }}
                className="min-h-[48px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155]"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Encrypted Backup Password Unlock Modal */}
      {encryptedRestorePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            noValidate
            onSubmit={handleDecryptAndRestore}
            className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] p-6 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold text-[#0F1F1A]">
              {t.modals.decryptTitle}
            </h3>
            <p className="text-xs text-[#4A5D56] leading-6">{t.modals.decryptBody}</p>
            <input
              type="password"
              autoFocus
              value={decryptPassword}
              onChange={(e) => setDecryptPassword(e.target.value)}
              placeholder={t.modals.decryptPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base"
            />
            {decryptError && (
              <p className="text-sm font-semibold text-[#B91C1C]" role="alert">
                {decryptError}
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={backupBusy}
                className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] disabled:opacity-60"
              >
                {backupBusy ? t.modals.decryptingBtn : t.modals.decryptSubmitBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (encryptedRestorePrompt.mode === 'sync') {
                    syncPasswordBlockedRef.current = true;
                    autoSyncRef.current?.pauseError();
                  }
                  setEncryptedRestorePrompt(null);
                  setDecryptPassword('');
                  setDecryptError('');
                }}
                className="min-h-[48px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155]"
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Google Sign-In Failed -> Clear Explanation & One-Tap CSV Backup Fallback Modal */}
      {driveFallbackModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-6 pb-safe-modal shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#B45309]">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-base sm:text-lg font-bold text-[#0F1F1A]">
                  {t.modals.driveFallbackTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDriveFallbackModal(null)}
                aria-label={t.close}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B] leading-relaxed">
              {driveFallbackModal.message}
            </div>

            <p className="text-sm text-[#334155] leading-relaxed">
              {t.modals.driveFallbackSuggestion}
            </p>

            {isIOS && (
              <p className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs text-[#92400E] leading-relaxed">
                {t.modals.driveFallbackIosHint}
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              {driveFallbackModal.action === 'backup' ? (
                <button
                  type="button"
                  onClick={handleQuickCsvBackupFallback}
                  className="w-full min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>{t.modals.driveFallbackCsvBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDriveFallbackModal(null);
                    handleSelectTab('settings');
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>{t.modals.driveFallbackOpenSettingsBtn}</span>
                </button>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const retryAction = driveFallbackModal.action;
                    setDriveFallbackModal(null);
                    if (retryAction === 'backup') {
                      void handleBackupNow();
                    } else {
                      void handleStartGoogleRestore();
                    }
                  }}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-bg)]"
                >
                  {t.modals.driveFallbackTryAgainBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setDriveFallbackModal(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[var(--theme-text-muted)] hover:bg-[var(--theme-bg)]"
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation before pruning >5 older Drive backups */}
      <ConfirmModal
        lang={lang}
        open={Boolean(prunePrompt)}
        title={t.modals.pruneTitle}
        message={prunePrompt ? t.modals.pruneBody(prunePrompt.files.length) : ''}
        confirmLabel={t.modals.pruneConfirmBtn}
        cancelLabel={t.modals.pruneKeepBtn}
        busy={backupBusy}
        onConfirm={handleConfirmPruneOldBackups}
        onCancel={() => setPrunePrompt(null)}
      />
    </div>
  );
}
