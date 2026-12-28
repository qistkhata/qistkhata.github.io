import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  ChevronDown,
  CloudDownload,
  CloudUpload,
  Edit3,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  Upload,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { PrivacyModal } from '../components/PrivacyModal';
import { DigiKhataPdfPreviewScreen } from './DigiKhataPdfPreviewScreen';
import { SetInstallmentPlansScreen } from './SetInstallmentPlansScreen';
import { classifyCustomerForPdfImport } from '../db/indexedDb';
import { isGoogleClientConfigured } from '../config';
import { usePWAInstall } from '../hooks/usePWA';
import { getTranslations } from '../i18n/translations';
import { hasActiveDriveToken } from '../services/googleDrive';
import type {
  AppDataSnapshot,
  AppSettings,
  Business,
  Customer,
  Language,
  ShopType,
  UrduFontStyle,
} from '../types/models';
import { getBusinessShopType } from '../utils/cashCustomer';
import { hashPin } from '../utils/crypto';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';
import {
  type ParsedCsvBackup,
  canShareCsvOnTouchDevice,
  downloadCsvFile,
  exportSnapshotToCsv,
  parseCsvBackup,
  shareCsvFile,
} from '../utils/csv';
import {
  type ParsedDigiKhataImport,
  parseReconciledDigiKhataJson,
  resolveDigiKhataTargetBusiness,
} from '../utils/digikhataImport';
import {
  computeCustomerLedger,
  formatDateTime,
  formatPKR,
  getTodayISO,
} from '../utils/formatters';
import { readFileAsText, supportsFilePicker } from '../utils/platform';
import {
  loadThermalPrinterOptionEnabled,
  saveThermalPrinterOptionEnabled,
} from '../utils/thermalPrinter';
import {
  type AppTheme,
  THEME_OPTIONS,
  applyTheme,
  loadSavedTheme,
  saveTheme,
} from '../utils/theme';

interface SettingsScreenProps {
  lang: Language;
  snapshot: AppDataSnapshot;
  activeBusiness: Business | null;
  storagePersisted: boolean | null;
  backupBusy: boolean;
  isOnline: boolean;
  syncError?: string | null;
  onChangeLanguage: (lang: Language) => void;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onAddBusiness: () => void;
  onEditBusiness: (business: Business) => void;
  onDeleteBusiness: (businessId: string) => Promise<void>;
  onSelectBusiness: (businessId: string) => void;
  onSaveBusinessShopType: (business: Business, shopType: ShopType) => Promise<void>;
  onBackupNow: () => void;
  onOpenDriveRestore: () => void;
  onSwitchGoogleAccount: () => void;
  onDisconnectGoogleAccount: () => Promise<void>;
  onImportCsvData: (data: ParsedCsvBackup) => Promise<void>;
  onImportDigiKhataJson: (data: ParsedDigiKhataImport) => Promise<void>;
  onSaveCustomerSavedPlan: (
    customer: Customer,
    monthlyAmount: number,
    firstDueDate: string
  ) => Promise<void>;
  onRefreshData?: () => Promise<void>;
  onResetAllData: () => Promise<void>;
  onShowToast: (msg: string, isError?: boolean) => void;
}

type SettingsSectionKey = 'backup' | 'security' | 'app' | 'danger';

// Remember which accordion sections are open in memory only (never persisted to storage)
let rememberedOpenSections: Record<SettingsSectionKey, boolean> = {
  backup: true,
  security: false,
  app: false,
  danger: false,
};

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  lang,
  snapshot,
  activeBusiness,
  storagePersisted,
  backupBusy,
  isOnline,
  syncError,
  onChangeLanguage,
  onSaveSettings,
  onAddBusiness,
  onEditBusiness,
  onDeleteBusiness,
  onSelectBusiness,
  onSaveBusinessShopType,
  onBackupNow,
  onOpenDriveRestore,
  onSwitchGoogleAccount,
  onDisconnectGoogleAccount,
  onImportCsvData,
  onImportDigiKhataJson,
  onSaveCustomerSavedPlan,
  onRefreshData,
  onResetAllData,
  onShowToast,
}) => {
  const t = getTranslations(lang);
  const ts = t.settings;
  const tb = t.business;
  const { settings } = snapshot;

  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');

  const [backupPassInput, setBackupPassInput] = useState('');
  const [backupPassConfirm, setBackupPassConfirm] = useState('');

  const [businessToDelete, setBusinessToDelete] = useState<Business | null>(null);
  const [deletingBiz, setDeletingBiz] = useState(false);

  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resettingData, setResettingData] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingCsvImport, setPendingCsvImport] = useState<ParsedCsvBackup | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const digiKhataInputRef = useRef<HTMLInputElement | null>(null);
  const [digiKhataPasteOpen, setDigiKhataPasteOpen] = useState(false);
  const [digiKhataPasteText, setDigiKhataPasteText] = useState('');
  const [digiKhataPasteError, setDigiKhataPasteError] = useState('');
  const [pendingDigiKhataImport, setPendingDigiKhataImport] =
    useState<ParsedDigiKhataImport | null>(null);
  const [importingDigiKhata, setImportingDigiKhata] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [plansScreenOpen, setPlansScreenOpen] = useState(false);

  useBackHandler(digiKhataPasteOpen, BACK_PRIORITY.DIALOG, () =>
    setDigiKhataPasteOpen(false)
  );

  useBackHandler(
    Boolean(pendingDigiKhataImport),
    BACK_PRIORITY.CONFIRM_DIALOG,
    () => {
      if (!importingDigiKhata) {
        setPendingDigiKhataImport(null);
      }
    }
  );

  const activeBizCustomers = useMemo(() => {
    const bizId = activeBusiness?.id;
    if (!bizId) return [];
    return snapshot.customers.filter((c) => c.businessId === bizId && !c.deletedAt);
  }, [activeBusiness?.id, snapshot.customers]);

  const activeBizEntries = useMemo(() => {
    const bizId = activeBusiness?.id;
    if (!bizId) return [];
    return snapshot.ledgerEntries.filter((e) => e.businessId === bizId && !e.deletedAt);
  }, [activeBusiness?.id, snapshot.ledgerEntries]);

  const pdfPreviewCustomers = useMemo(() => {
    if (!activeBusiness?.id) return [];
    return activeBizCustomers
      .map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        currentBalance: computeCustomerLedger(c, activeBizEntries).balance,
        importMode: classifyCustomerForPdfImport(c.id, activeBizEntries),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeBusiness?.id, activeBizCustomers, activeBizEntries]);

  const [thermalOptionEnabled, setThermalOptionEnabled] = useState<boolean>(() =>
    loadThermalPrinterOptionEnabled()
  );
  const [colorTheme, setColorTheme] = useState<AppTheme>(() => loadSavedTheme());

  const handleSelectColorTheme = (nextTheme: AppTheme) => {
    setColorTheme(nextTheme);
    saveTheme(nextTheme);
    applyTheme(nextTheme);
  };

  const [openSections, setOpenSections] = useState<Record<SettingsSectionKey, boolean>>(
    () => ({ ...rememberedOpenSections })
  );

  const toggleSection = (key: SettingsSectionKey) => {
    setOpenSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      rememberedOpenSections = next;
      return next;
    });
  };

  const { isIOS, isInstalled } = usePWAInstall();
  const isRunningInstalled =
    isInstalled ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' &&
      (navigator as unknown as { standalone?: boolean }).standalone === true);

  const canPickFile = supportsFilePicker();
  const [canShareCsv, setCanShareCsv] = useState<boolean>(() => canShareCsvOnTouchDevice());
  const clientConfigured = isGoogleClientConfigured();
  const hasConnectedGoogleAccount = Boolean(
    settings.googleAccountEmail || settings.googleAccountName || hasActiveDriveToken()
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(pointer: coarse)');
    const update = () => setCanShareCsv(canShareCsvOnTouchDevice());
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    return undefined;
  }, []);

  const handleConfirmResetAllData = async () => {
    setResettingData(true);
    try {
      await onResetAllData();
      setResetStep(0);
    } finally {
      setResettingData(false);
    }
  };

  const handleConfirmDeleteBusiness = async () => {
    if (!businessToDelete) return;
    setDeletingBiz(true);
    try {
      await onDeleteBusiness(businessToDelete.id);
      setBusinessToDelete(null);
    } finally {
      setDeletingBiz(false);
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      onShowToast(t.toasts.pinMustBe4, true);
      return;
    }
    if (pinInput !== pinConfirm) {
      onShowToast(t.toasts.pinMismatch, true);
      return;
    }
    const { hash, salt } = await hashPin(pinInput);
    await onSaveSettings({
      ...settings,
      pinEnabled: true,
      pinHash: hash,
      pinSalt: salt,
    });
    setPinInput('');
    setPinConfirm('');
    onShowToast(t.toasts.pinEnabled);
  };

  const handleDisablePin = async () => {
    await onSaveSettings({
      ...settings,
      pinEnabled: false,
      pinHash: undefined,
      pinSalt: undefined,
    });
    onShowToast(t.toasts.pinDisabled);
  };

  const handleSetBackupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (backupPassInput.trim().length < 4) {
      onShowToast(t.toasts.passMin4, true);
      return;
    }
    if (backupPassInput !== backupPassConfirm) {
      onShowToast(t.toasts.passMismatch, true);
      return;
    }
    await onSaveSettings({
      ...settings,
      backupPasswordEnabled: true,
      backupPassword: backupPassInput,
    });
    setBackupPassInput('');
    setBackupPassConfirm('');
    onShowToast(t.toasts.passSaved);
  };

  const handleRemoveBackupPassword = async () => {
    await onSaveSettings({
      ...settings,
      backupPasswordEnabled: false,
      backupPassword: undefined,
    });
    onShowToast(t.toasts.passRemoved);
  };

  const handleExportCsv = () => {
    const csv = exportSnapshotToCsv(snapshot);
    const filename = `qistkhata-backup-${getTodayISO()}.csv`;
    downloadCsvFile(csv, filename);
    onShowToast(t.toasts.csvExported);
  };

  const handleShareCsv = async () => {
    const csv = exportSnapshotToCsv(snapshot);
    const filename = `qistkhata-backup-${getTodayISO()}.csv`;
    const outcome = await shareCsvFile(
      csv,
      filename,
      activeBusiness?.name || settings.shopName
    );
    if (outcome === 'shared') {
      onShowToast(t.toasts.csvShared);
    }
  };

  const handleCsvFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = parseCsvBackup(
        text,
        lang,
        activeBusiness?.name || settings.shopName
      );
      setPendingCsvImport(parsed);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : t.toasts.csvReadError,
        true
      );
    }
  };

  const confirmCsvImport = async () => {
    if (!pendingCsvImport) return;
    setImportingCsv(true);
    try {
      await onImportCsvData(pendingCsvImport);
      setPendingCsvImport(null);
    } finally {
      setImportingCsv(false);
    }
  };

  const digiKhataTargetPreview = pendingDigiKhataImport
    ? resolveDigiKhataTargetBusiness(
        snapshot.businesses,
        activeBusiness?.id ?? settings.activeBusinessId,
        pendingDigiKhataImport.targetBusinessHint
      )
    : null;

  const handleDigiKhataFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = parseReconciledDigiKhataJson(text);
      setPendingDigiKhataImport(parsed);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : t.toasts.digiKhataError,
        true
      );
    }
  };

  const handleDigiKhataPasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDigiKhataPasteError('');
    try {
      const parsed = parseReconciledDigiKhataJson(digiKhataPasteText);
      setDigiKhataPasteOpen(false);
      setDigiKhataPasteText('');
      setPendingDigiKhataImport(parsed);
    } catch (err) {
      setDigiKhataPasteError(
        err instanceof Error ? err.message : t.toasts.digiKhataError
      );
    }
  };

  const confirmDigiKhataImport = async () => {
    if (!pendingDigiKhataImport || !digiKhataTargetPreview) return;
    setImportingDigiKhata(true);
    try {
      await onImportDigiKhataJson(pendingDigiKhataImport);
      setPendingDigiKhataImport(null);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : t.toasts.digiKhataError,
        true
      );
    } finally {
      setImportingDigiKhata(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#0F1F1A]">{ts.title}</h1>
        <p className="text-xs text-[#4A5D56]">{ts.subtitle}</p>
      </div>

      {/* SECTION 1: BACKUP (open by default) — Google Drive Backup, Backup Password, Excel (CSV) Backup */}
      <div className="rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden shadow-2xs">
        <button
          type="button"
          aria-expanded={openSections.backup}
          onClick={() => toggleSection('backup')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-[#F7F9F8] transition"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <CloudUpload className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
            <span className="text-base font-bold text-[#0F1F1A] truncate">
              {ts.sectionBackup}
            </span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-[#4A5D56] shrink-0 transition-transform ${
              openSections.backup ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openSections.backup && (
          <div className="border-t border-[#EBF0EE] bg-[#F7F9F8]/60 p-3.5 sm:p-4 space-y-4">
            {/* Google Drive Backup & Restore */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CloudUpload className="w-5 h-5 text-[var(--theme-primary)]" />
                  <h2 className="text-base font-bold text-[#0F1F1A]">{ts.driveTitle}</h2>
                </div>
                {hasConnectedGoogleAccount && clientConfigured && (
                  <button
                    type="button"
                    disabled={backupBusy || !clientConfigured}
                    onClick={onDisconnectGoogleAccount}
                    className="text-xs font-semibold text-[#4A5D56] hover:text-[#B91C1C] inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{ts.signOutBtn}</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-[#4A5D56] leading-6">{ts.driveDesc}</p>

              {/* Connected Google Account Status Card */}
              <div
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  settings.googleAccountEmail || settings.googleAccountName
                    ? 'border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)]/70'
                    : 'border-[#DDE5E1] bg-[#F7F9F8]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <UserCheck
                    className={`w-4 h-4 shrink-0 ${
                      settings.googleAccountEmail || settings.googleAccountName
                        ? 'text-[var(--theme-primary)]'
                        : 'text-[#64748B]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#4A5D56]">
                      {ts.connectedAccountLabel}
                    </p>
                    {settings.googleAccountEmail || settings.googleAccountName ? (
                      <div className="mt-0.5">
                        {settings.googleAccountName && (
                          <p className="text-sm font-bold text-[#0F1F1A] truncate">
                            <bdi className="bidi-plain">{settings.googleAccountName}</bdi>
                          </p>
                        )}
                        {settings.googleAccountEmail && (
                          <p className="text-xs font-semibold text-[var(--theme-primary)] truncate" dir="ltr">
                            {settings.googleAccountEmail}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs font-medium text-[#64748B] mt-0.5">
                        {ts.notConnectedAccount}
                      </p>
                    )}
                  </div>
                </div>

                {clientConfigured && (
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={onSwitchGoogleAccount}
                    className="min-h-[36px] px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--theme-primary)] shrink-0" />
                    <span>{ts.switchAccountBtn}</span>
                  </button>
                )}
              </div>

              {isIOS && !isRunningInstalled && (
                <div className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E] leading-6">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                  <div>
                    <p className="font-bold text-[#78350F]">{ts.iosStorageWarningTitle}</p>
                    <p className="mt-0.5">{ts.iosStorageWarningBody}</p>
                  </div>
                </div>
              )}

              {isIOS && isRunningInstalled && (
                <div className="rounded-xl border border-[#CBD5E1] bg-[#F7F9F8] p-3 text-xs text-[#4A5D56] leading-6">
                  {ts.iosStandaloneDriveNote}
                </div>
              )}

              {!clientConfigured && (
                <div className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] leading-6">
                  {ts.clientIdMissingNote}
                </div>
              )}

              <div className="rounded-xl bg-[#F7F9F8] p-3.5 text-sm space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{ts.syncStatusLabel}</span>
                  {backupBusy ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--theme-primary)]">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>{t.dashboard.backupRunning}</span>
                    </span>
                  ) : syncError ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C] text-end">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[180px] sm:max-w-[260px]">
                        {syncError}
                      </span>
                    </span>
                  ) : !isOnline ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#B45309] text-end">
                      <WifiOff className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.dashboard.syncStatusOffline}</span>
                    </span>
                  ) : (
                    <span className="font-semibold text-[var(--theme-primary)] text-end">
                      {settings.lastBackupAt
                        ? t.dashboard.syncStatusSynced
                        : ts.syncStatusReady}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{ts.lastBackupLabel}</span>
                  <span className="font-semibold text-[#0F1F1A] text-end">
                    {formatDateTime(settings.lastBackupAt, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{ts.entriesSinceLabel}</span>
                  <span className="font-bold font-num text-[#0F1F1A]">
                    {settings.entriesSinceLastBackup}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{ts.persistentStorageLabel}</span>
                  <span className="font-semibold text-[var(--theme-primary)] text-end">
                    {storagePersisted === true
                      ? ts.storageGranted
                      : storagePersisted === false
                        ? ts.storageStandard
                        : ts.storageUnsupported}
                  </span>
                </div>
              </div>

              {syncError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#991B1B] flex items-start gap-2 leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                  <span>{syncError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={backupBusy || !clientConfigured}
                  onClick={onBackupNow}
                  className="min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {backupBusy ? (
                    <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <CloudUpload className="w-4 h-4 shrink-0" />
                  )}
                  <span>{backupBusy ? t.dashboard.backupRunning : ts.backupNowBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={backupBusy || !clientConfigured}
                  onClick={onOpenDriveRestore}
                  className="min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CloudDownload className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                  <span>{ts.restoreDriveBtn}</span>
                </button>
              </div>

              <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#EBF0EE] cursor-pointer">
                <span className="text-sm font-medium text-[#0F1F1A]">{ts.remind20Label}</span>
                <input
                  type="checkbox"
                  checked={settings.remindEvery20Entries}
                  onChange={(e) =>
                    onSaveSettings({ ...settings, remindEvery20Entries: e.target.checked })
                  }
                  className="w-5 h-5 accent-[var(--theme-primary)] shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 pt-2 border-t border-[#EBF0EE] cursor-pointer">
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-[#0F1F1A]">
                    {ts.autoSyncLabel}
                  </span>
                  <span className="block text-xs text-[#5B6B65] leading-5">
                    {ts.autoSyncDesc}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.autoSyncEnabled)}
                  onChange={(e) =>
                    onSaveSettings({ ...settings, autoSyncEnabled: e.target.checked })
                  }
                  className="w-5 h-5 mt-0.5 accent-[var(--theme-primary)] shrink-0"
                />
              </label>
            </section>

            {/* Backup Encryption Password */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[var(--theme-primary)]" />
                <h2 className="text-base font-bold text-[#0F1F1A]">{ts.encryptionTitle}</h2>
              </div>

              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B] leading-6">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                <p>{ts.encryptionWarning}</p>
              </div>

              {settings.backupPasswordEnabled ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] p-3 text-sm font-semibold text-[var(--theme-primary-text)] flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <span>{ts.encryptionActive}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveBackupPassword}
                    className="min-h-[44px] w-full rounded-xl border border-[#FCA5A5] bg-white text-[#B91C1C] font-semibold text-sm hover:bg-[#FEF2F2]"
                  >
                    {ts.removePasswordBtn}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSetBackupPassword} className="space-y-3">
                  <input
                    type="password"
                    value={backupPassInput}
                    onChange={(e) => setBackupPassInput(e.target.value)}
                    placeholder={ts.newPasswordPlaceholder}
                    className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base"
                  />
                  <input
                    type="password"
                    value={backupPassConfirm}
                    onChange={(e) => setBackupPassConfirm(e.target.value)}
                    placeholder={ts.confirmPasswordPlaceholder}
                    className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[46px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)]"
                  >
                    {ts.savePasswordBtn}
                  </button>
                </form>
              )}
            </section>

            {/* Excel CSV Backup */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[var(--theme-primary)]" />
                <h2 className="text-base font-bold text-[#0F1F1A]">{ts.csvTitle}</h2>
              </div>
              <p className="text-xs text-[#4A5D56] leading-6">{ts.csvDesc}</p>
              <p className="text-xs text-[var(--theme-primary)] leading-5">{ts.exportCsvShareHint}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>{ts.exportCsvBtn}</span>
                </button>

                {canShareCsv && (
                  <button
                    type="button"
                    onClick={handleShareCsv}
                    className="min-h-[48px] rounded-xl border border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] font-bold text-sm hover:bg-[var(--theme-primary-border)]/50 inline-flex items-center justify-center gap-2"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>{ts.shareCsvBtn}</span>
                  </button>
                )}

                {canPickFile && (
                  <>
                    <button
                      type="button"
                      onClick={() => csvInputRef.current?.click()}
                      className="min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                      <span>{ts.importCsvBtn}</span>
                    </button>
                    <input
                      ref={csvInputRef}
                      type="file"
                      accept=".csv,text/csv,text/plain"
                      onChange={handleCsvFileSelected}
                      className="hidden"
                    />
                  </>
                )}
              </div>
            </section>

            {/* Safe One-Time Reconciled DigiKhata JSON Merge */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <FileJson className="w-5 h-5 text-[var(--theme-primary)]" />
                <h2 className="text-base font-bold text-[#0F1F1A]">{ts.digiKhataTitle}</h2>
              </div>
              <p className="text-xs text-[#4A5D56] leading-6">{ts.digiKhataDesc}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {canPickFile && (
                  <>
                    <button
                      type="button"
                      onClick={() => digiKhataInputRef.current?.click()}
                      className="min-h-[48px] rounded-xl border border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] font-bold text-sm hover:bg-[var(--theme-primary-border)]/50 inline-flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>{ts.digiKhataPickFileBtn}</span>
                    </button>
                    <input
                      ref={digiKhataInputRef}
                      type="file"
                      accept=".json,application/json,text/plain"
                      onChange={handleDigiKhataFileSelected}
                      className="hidden"
                    />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setDigiKhataPasteError('');
                    setDigiKhataPasteOpen(true);
                  }}
                  className="min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-2"
                >
                  <FileJson className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                  <span>{ts.digiKhataPasteBtn}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPdfPreviewOpen(true)}
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1F1A] font-bold text-sm hover:bg-[#F1F5F9] inline-flex items-center justify-center gap-2"
              >
                <FileText className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                <span>
                  {lang === 'ur'
                    ? 'DigiKhata PDF سے درآمد (صرف پیش نظارہ)'
                    : lang === 'ps'
                      ? 'د DigiKhata PDF څخه راوړل (یوازې کتنه)'
                      : lang === 'roman'
                        ? 'DigiKhata PDF se import (sirf preview)'
                        : 'Import from DigiKhata PDF (preview only)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPlansScreenOpen(true)}
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1F1A] font-bold text-sm hover:bg-[#F1F5F9] inline-flex items-center justify-center gap-2"
              >
                <Calendar className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                <span>
                  {lang === 'ur'
                    ? 'قسط کے منصوبے مقرر کریں'
                    : lang === 'ps'
                      ? 'د قسطونو پلانونه وټاکئ'
                      : lang === 'roman'
                        ? 'Qist ke plan muqarrar karein'
                        : 'Set installment plans'}
                </span>
              </button>
            </section>
          </div>
        )}
      </div>

      {/* SECTION 2: SECURITY (closed by default) — 4-Digit App PIN Lock */}
      <div className="rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden shadow-2xs">
        <button
          type="button"
          aria-expanded={openSections.security}
          onClick={() => toggleSection('security')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-[#F7F9F8] transition"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Lock className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
            <span className="text-base font-bold text-[#0F1F1A] truncate">
              {ts.sectionSecurity}
            </span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-[#4A5D56] shrink-0 transition-transform ${
              openSections.security ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openSections.security && (
          <div className="border-t border-[#EBF0EE] bg-[#F7F9F8]/60 p-3.5 sm:p-4">
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-[var(--theme-primary)]" />
                <h2 className="text-base font-bold text-[#0F1F1A]">{ts.pinTitle}</h2>
              </div>
              <p className="text-xs text-[#4A5D56]">{ts.pinDesc}</p>

              {settings.pinEnabled ? (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[var(--theme-primary)]">{ts.pinActiveText}</p>
                  <button
                    type="button"
                    onClick={handleDisablePin}
                    className="w-full min-h-[46px] rounded-xl border border-[#FCA5A5] bg-white text-[#B91C1C] font-bold text-sm hover:bg-[#FEF2F2]"
                  >
                    {ts.disablePinBtn}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSetPin} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3" dir="ltr">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinInput}
                      onChange={(e) =>
                        setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder={ts.pinPlaceholder}
                      className="min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-center font-num text-base tracking-widest"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinConfirm}
                      onChange={(e) =>
                        setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder={ts.pinConfirmPlaceholder}
                      className="min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-center font-num text-base tracking-widest"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[46px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)]"
                  >
                    {ts.enablePinBtn}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </div>

      {/* SECTION 3: APP (closed by default) — Businesses, Language & Urdu Font, Privacy (+ PWA Install if not already installed) */}
      <div className="rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden shadow-2xs">
        <button
          type="button"
          aria-expanded={openSections.app}
          onClick={() => toggleSection('app')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-[#F7F9F8] transition"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
            <span className="text-base font-bold text-[#0F1F1A] truncate">
              {ts.sectionApp}
            </span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-[#4A5D56] shrink-0 transition-transform ${
              openSections.app ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openSections.app && (
          <div className="border-t border-[#EBF0EE] bg-[#F7F9F8]/60 p-3.5 sm:p-4 space-y-4">
            {/* Multiple Businesses Management Card */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[var(--theme-primary)]" />
                  <h2 className="text-base font-bold text-[#0F1F1A]">{tb.manageTitle}</h2>
                </div>
                <button
                  type="button"
                  onClick={onAddBusiness}
                  className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-[var(--theme-primary)] text-white text-xs sm:text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{tb.addNewBusinessBtn}</span>
                </button>
              </div>

              <p className="text-xs text-[#4A5D56] leading-6">{tb.manageDesc}</p>

              <div className="divide-y divide-[#EBF0EE] border border-[#DDE5E1] rounded-xl overflow-hidden">
                {snapshot.businesses.map((biz) => {
                  const isActive = biz.id === activeBusiness?.id;
                  const custCount = snapshot.customers.filter(
                    (c) => c.businessId === biz.id
                  ).length;

                  return (
                    <div
                      key={biz.id}
                      className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        isActive ? 'bg-[var(--theme-primary-soft)]/60' : 'bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectBusiness(biz.id)}
                        className="text-start min-w-0 flex-1"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                          <span className="text-sm sm:text-base font-bold text-[#0F1F1A] break-words min-w-0">
                            <bdi className="bidi-plain">{biz.name}</bdi>
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--theme-primary)]/10 text-xs font-bold text-[var(--theme-primary)] whitespace-nowrap shrink-0">
                              {tb.activeBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#4A5D56] mt-0.5">
                          {tb.customersCount(custCount)}
                          {biz.phone ? ` · ${biz.phone}` : ''}
                        </p>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditBusiness(biz)}
                          className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5 shrink-0" />
                          <span>{tb.renameBtn}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (snapshot.businesses.length <= 1) {
                              onShowToast(tb.cannotDeleteLast, true);
                              return;
                            }
                            setBusinessToDelete(biz);
                          }}
                          className="min-h-[40px] px-3 rounded-xl border border-[#FCA5A5] bg-white text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{tb.deleteBtn}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Per-business Shop Type Selector */}
            {activeBusiness && (
              <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Store className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
                    <h2 className="text-base font-bold text-[#0F1F1A]">
                      {t.simpleCash.shopTypeLabel}
                    </h2>
                  </div>
                  <p className="text-xs font-semibold text-[var(--theme-primary)]">
                    <bdi className="bidi-plain">
                      {t.simpleCash.shopTypeActiveBusiness(activeBusiness.name)}
                    </bdi>
                  </p>
                  <p className="text-xs text-[#4A5D56] leading-relaxed">
                    {t.simpleCash.shopTypeHelp}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      [
                        'installment',
                        t.simpleCash.shopTypeInstallment,
                        t.simpleCash.shopTypeInstallmentDesc,
                      ],
                      [
                        'cash_simple',
                        t.simpleCash.shopTypeCashSimple,
                        t.simpleCash.shopTypeCashSimpleDesc,
                      ],
                    ] as Array<[ShopType, string, string]>
                  ).map(([mode, label, desc]) => {
                    const active = getBusinessShopType(activeBusiness) === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (!active) {
                            void onSaveBusinessShopType(activeBusiness, mode);
                          }
                        }}
                        className={`p-3.5 rounded-xl border text-start transition space-y-1 ${
                          active
                            ? 'bg-[var(--theme-primary-soft)] border-2 border-[var(--theme-primary)] text-[var(--theme-primary-text)]'
                            : 'bg-white border-[#CBD5E1] text-[#0F1F1A] hover:bg-[#F7F9F8]'
                        }`}
                      >
                        <div className="text-sm font-bold leading-snug">{label}</div>
                        <p className="text-xs text-[#4A5D56] leading-relaxed">{desc}</p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Dedicated Language, Urdu Font & Color Theme Card */}
            <section className="rounded-2xl bg-white border border-[var(--theme-border)] p-4 sm:p-5 space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[var(--theme-primary)]" />
                  <h2 className="text-base font-bold text-[var(--theme-text)]">{ts.languageTitle}</h2>
                </div>
                <p className="text-xs text-[var(--theme-text-muted)] leading-6">{ts.languageDesc}</p>
                <LanguageSwitcher value={lang} onChange={onChangeLanguage} variant="full" />
              </div>

              <div className="pt-4 border-t border-[var(--theme-divider)] space-y-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[var(--theme-text)]">{ts.urduFontTitle}</h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 leading-relaxed">
                    {ts.urduFontDesc}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ['nastaliq', ts.urduFontNastaliq],
                      ['simple', ts.urduFontSimple],
                    ] as Array<[UrduFontStyle, string]>
                  ).map(([fontMode, label]) => {
                    const active = (settings.urduFont || 'nastaliq') === fontMode;
                    return (
                      <button
                        key={fontMode}
                        type="button"
                        onClick={() => onSaveSettings({ ...settings, urduFont: fontMode })}
                        aria-pressed={active}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-bold transition text-center leading-snug ${
                          active
                            ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                            : 'bg-white text-[var(--theme-text)] border-[#CBD5E1] hover:bg-[var(--theme-bg)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--theme-divider)] space-y-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[var(--theme-text)]">{ts.colorThemeTitle}</h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 leading-relaxed">
                    {ts.colorThemeDesc}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = colorTheme === opt.id;
                    const label =
                      opt.id === 'multicolor'
                        ? ts.themeMulticolor
                        : opt.id === 'calm_blue'
                          ? ts.themeCalmBlue
                          : ts.themeSoftGreen;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectColorTheme(opt.id)}
                        aria-pressed={active}
                        className={`min-h-[56px] px-3 py-2.5 rounded-xl border text-sm font-bold transition flex flex-col items-center justify-center gap-2 text-center leading-snug ${
                          active
                            ? 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)] border-2 border-[var(--theme-primary)]'
                            : 'bg-white text-[var(--theme-text)] border-[#CBD5E1] hover:bg-[var(--theme-bg)]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1" aria-hidden="true">
                          <span
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: opt.primarySwatch }}
                          />
                          {opt.accentSwatches.slice(0, 3).map((sw, idx) => (
                            <span
                              key={idx}
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: sw }}
                            />
                          ))}
                        </span>
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[var(--theme-text-muted)]">
                  {ts.themeLocalOnlyNote}
                </p>
              </div>
            </section>

            {/* Thermal Printer Connection visibility on receipts */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-[var(--theme-primary)]" />
                <h2 className="text-base font-bold text-[#0F1F1A]">{ts.thermalOptionTitle}</h2>
              </div>
              <p className="text-xs text-[#4A5D56] leading-relaxed">{ts.thermalOptionDesc}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    [false, ts.thermalOptionOff],
                    [true, ts.thermalOptionOn],
                  ] as Array<[boolean, string]>
                ).map(([optVal, label]) => {
                  const active = thermalOptionEnabled === optVal;
                  return (
                    <button
                      key={String(optVal)}
                      type="button"
                      onClick={() => {
                        setThermalOptionEnabled(optVal);
                        saveThermalPrinterOptionEnabled(optVal);
                      }}
                      aria-pressed={active}
                      className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-bold transition text-center leading-snug ${
                        active
                          ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                          : 'bg-white text-[#0F1F1A] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Privacy Page */}
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--theme-primary)]" />
                <h2 className="text-base font-bold text-[#0F1F1A]">{t.privacy.cardTitle}</h2>
              </div>
              <p className="text-xs text-[#4A5D56] leading-6">{t.privacy.cardDesc}</p>
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                <span>{t.privacy.openBtn}</span>
              </button>
            </section>

            {/* PWA Install — hidden automatically when already running installed / standalone */}
            {!isRunningInstalled && (
              <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
                <h2 className="text-base font-bold text-[#0F1F1A]">{ts.pwaTitle}</h2>
                <p className="text-xs text-[#4A5D56] leading-6">{ts.pwaDesc}</p>
                <PWAInstallButton lang={lang} variant="card" />
              </section>
            )}
          </div>
        )}
      </div>

      {/* SECTION 4: DANGER ZONE (red, closed by default, always at the bottom) */}
      <div className="rounded-2xl bg-white border border-[#FECACA] overflow-hidden shadow-2xs">
        <button
          type="button"
          aria-expanded={openSections.danger}
          onClick={() => toggleSection('danger')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-start bg-[#FEF2F2]/70 hover:bg-[#FEE2E2]/70 transition"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0" />
            <span className="text-base font-bold text-[#991B1B] truncate">
              {ts.sectionDangerZone}
            </span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-[#B91C1C] shrink-0 transition-transform ${
              openSections.danger ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openSections.danger && (
          <div className="border-t border-[#FECACA] bg-[#FEF2F2]/30 p-3.5 sm:p-4">
            <section className="rounded-2xl bg-white border border-[#FECACA] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-[#B91C1C]" />
                <h2 className="text-base font-bold text-[#991B1B]">{ts.resetTitle}</h2>
              </div>
              <p className="text-xs text-[#4A5D56] leading-6">{ts.resetDesc}</p>
              <button
                type="button"
                onClick={() => setResetStep(1)}
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] font-bold text-sm hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{ts.resetBtn}</span>
              </button>
            </section>
          </div>
        )}
      </div>

      {/* Confirm Delete Business */}
      <ConfirmModal
        lang={lang}
        open={Boolean(businessToDelete)}
        title={tb.deleteTitle}
        message={
          businessToDelete
            ? tb.deleteMessage(
                businessToDelete.name,
                snapshot.customers.filter((c) => c.businessId === businessToDelete.id).length
              )
            : ''
        }
        confirmLabel={tb.deleteConfirmBtn}
        danger
        busy={deletingBiz}
        onConfirm={handleConfirmDeleteBusiness}
        onCancel={() => setBusinessToDelete(null)}
      />

      {/* Confirm CSV Restore */}
      <ConfirmModal
        lang={lang}
        open={Boolean(pendingCsvImport)}
        title={ts.csvConfirmTitle}
        message={
          pendingCsvImport
            ? ts.csvConfirmBody(
                pendingCsvImport.businesses.length,
                pendingCsvImport.customers.length,
                pendingCsvImport.ledgerEntries.length
              )
            : ''
        }
        confirmLabel={ts.csvConfirmBtn}
        busy={importingCsv}
        onConfirm={confirmCsvImport}
        onCancel={() => setPendingCsvImport(null)}
      />

      {/* Start Fresh / Reset All Data — Double Confirmation Step 1 */}
      <ConfirmModal
        lang={lang}
        open={resetStep === 1}
        title={ts.resetStep1Title}
        message={ts.resetStep1Body(
          snapshot.businesses.length,
          snapshot.customers.length,
          snapshot.suppliers.length
        )}
        confirmLabel={ts.resetStep1ContinueBtn}
        danger
        onConfirm={() => setResetStep(2)}
        onCancel={() => setResetStep(0)}
      />

      {/* Start Fresh / Reset All Data — Double Confirmation Step 2 (must type RESET) */}
      <ConfirmModal
        lang={lang}
        open={resetStep === 2}
        title={ts.resetStep2Title}
        message={ts.resetStep2Body}
        confirmLabel={ts.resetStep2ConfirmBtn}
        danger
        busy={resettingData}
        requireConfirmWord="RESET"
        confirmWordPrompt={ts.resetStep2TypePrompt}
        confirmWordPlaceholder={ts.resetStep2Placeholder}
        onConfirm={handleConfirmResetAllData}
        onCancel={() => setResetStep(0)}
      />
      {/* Paste Reconciled DigiKhata JSON Modal */}
      {digiKhataPasteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={handleDigiKhataPasteSubmit}
            className="w-full max-w-lg rounded-2xl bg-white border border-[#DDE5E1] p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-[#0F1F1A]">
                {ts.digiKhataPasteTitle}
              </h3>
              <button
                type="button"
                onClick={() => setDigiKhataPasteOpen(false)}
                className="min-h-[40px] min-w-[40px] -m-2 flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              dir="ltr"
              rows={8}
              value={digiKhataPasteText}
              onChange={(e) => {
                setDigiKhataPasteText(e.target.value);
                if (digiKhataPasteError) setDigiKhataPasteError('');
              }}
              placeholder={ts.digiKhataPastePlaceholder}
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs font-mono text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
            />
            {digiKhataPasteError && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {digiKhataPasteError}
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={!digiKhataPasteText.trim()}
                className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] disabled:opacity-45"
              >
                {ts.digiKhataParseBtn}
              </button>
              <button
                type="button"
                onClick={() => setDigiKhataPasteOpen(false)}
                className="min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F3]"
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Reconciled DigiKhata JSON Safe Merge Modal */}
      {pendingDigiKhataImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] p-5 sm:p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-[#0F1F1A]">
                {ts.digiKhataConfirmTitle}
              </h3>
              <button
                type="button"
                disabled={importingDigiKhata}
                onClick={() => setPendingDigiKhataImport(null)}
                className="min-h-[40px] min-w-[40px] -m-2 flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!digiKhataTargetPreview ? (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-xs font-semibold text-[#991B1B] leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                <span>{ts.digiKhataNoTargetError}</span>
              </div>
            ) : (
              <>
                <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-3.5 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataTargetLabel}</span>
                    <span className="font-bold text-[var(--theme-primary)]">
                      <bdi className="bidi-plain">{digiKhataTargetPreview.name}</bdi>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataCustomersLabel}</span>
                    <span className="font-bold font-num text-[#0F1F1A]">
                      {pendingDigiKhataImport.summary.customersCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataDebitLabel}</span>
                    <span className="font-bold font-num text-[#B91C1C]" dir="ltr">
                      {formatPKR(pendingDigiKhataImport.summary.customerTotalDebit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataCreditLabel}</span>
                    <span className="font-bold font-num text-[var(--theme-primary)]" dir="ltr">
                      {formatPKR(pendingDigiKhataImport.summary.customerTotalCredit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataReceivableLabel}</span>
                    <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                      {formatPKR(pendingDigiKhataImport.summary.customerNetReceivable)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataSuppliersLabel}</span>
                    <span className="font-bold font-num text-[#0F1F1A]">
                      {pendingDigiKhataImport.summary.suppliersCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#4A5D56] text-xs">{ts.digiKhataPayableLabel}</span>
                    <span className="font-bold font-num text-[#B45309]" dir="ltr">
                      {formatPKR(pendingDigiKhataImport.summary.supplierNetPayable)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A5D56] pt-1">
                    {ts.digiKhataSettledNote(
                      pendingDigiKhataImport.summary.settledCustomersCount,
                      pendingDigiKhataImport.summary.settledSuppliersCount
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                  <span>{ts.digiKhataMatchDiff}</span>
                </div>

                <p className="text-xs text-[#4A5D56] leading-relaxed">
                  {ts.digiKhataSafeNote}
                </p>
              </>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={importingDigiKhata || !digiKhataTargetPreview}
                onClick={confirmDigiKhataImport}
                className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {importingDigiKhata ? t.pleaseWait : ts.digiKhataConfirmBtn}
              </button>
              <button
                type="button"
                disabled={importingDigiKhata}
                onClick={() => setPendingDigiKhataImport(null)}
                className="min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F3]"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Full-Screen Sheet */}
      <PrivacyModal
        open={privacyOpen}
        lang={lang}
        onClose={() => setPrivacyOpen(false)}
      />

      {/* DigiKhata PDF Import Screen */}
      <DigiKhataPdfPreviewScreen
        open={pdfPreviewOpen}
        lang={lang}
        activeBusinessId={activeBusiness?.id ?? null}
        activeBusinessName={activeBusiness?.name ?? null}
        existingCustomers={pdfPreviewCustomers}
        onDataChanged={onRefreshData}
        onClose={() => setPdfPreviewOpen(false)}
      />

      {/* Set Installment Plans Screen */}
      <SetInstallmentPlansScreen
        open={plansScreenOpen}
        lang={lang}
        customers={activeBizCustomers}
        ledgerEntries={activeBizEntries}
        onSavePlan={onSaveCustomerSavedPlan}
        onClose={() => setPlansScreenOpen(false)}
      />
    </div>
  );
};
