import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Calculator,
  CloudUpload,
  MessageCircle,
  Package,
  Receipt,
  RefreshCw,
  Search,
  Truck,
  UserPlus,
  Wallet,
  WifiOff,
} from 'lucide-react';
import {
  BACKUP_REMINDER_DAYS,
  BACKUP_REMINDER_ENTRIES,
  isGoogleClientConfigured,
} from '../config';
import { Logo } from '../components/Logo';
import { getTranslations } from '../i18n/translations';
import type {
  AppSettings,
  Business,
  Customer,
  Language,
  LedgerEntry,
  StockItem,
  Supplier,
  SupplierEntry,
} from '../types/models';
import {
  buildWhatsAppReminderMessage,
  buildWhatsAppUrl,
  computeCustomerLedger,
  computeFinancialSummary,
  daysSinceTimestamp,
  formatDate,
  formatDateTime,
  formatMonthLabel,
  formatPKR,
  getCustomerWhatsAppPhone,
  useLocalTodayISO,
} from '../utils/formatters';
import {
  buildAvailableQtyMap,
  computeBusinessTotalStockValue,
  computeExpectedStockProfit,
} from '../utils/stock';
import { getBusinessShopType, isCashCustomerId } from '../utils/cashCustomer';

interface DashboardScreenProps {
  lang: Language;
  activeBusiness: Business | null;
  allBusinesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems?: StockItem[];
  allCustomers: Customer[];
  allLedgerEntries: LedgerEntry[];
  allSuppliers?: Supplier[];
  allSupplierEntries?: SupplierEntry[];
  allStockItems?: StockItem[];
  showAllBusinesses?: boolean;
  onToggleAllBusinesses?: (value: boolean) => void;
  settings: AppSettings;
  backupBusy: boolean;
  isOnline: boolean;
  syncError?: string | null;
  onCreateFirstBusiness: (name: string) => Promise<void>;
  onBackupNow: () => void;
  onStartGoogleRestore: () => void;
  onOpenAddCustomer: () => void;
  onOpenNewBill?: () => void;
  onOpenCustomersSearch: () => void;
  onOpenCustomers: () => void;
  onOpenSuppliers: () => void;
  onOpenStock?: () => void;
  onOpenCalculator: () => void;
  onOpenWallet: () => void;
  onOpenReports?: () => void;
  onOpenLedger: (customerId: string) => void;
  onQuickGotForCustomer: (customerId: string) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  lang,
  activeBusiness,
  allBusinesses,
  customers,
  ledgerEntries,
  suppliers,
  supplierEntries,
  stockItems = [],
  allCustomers,
  allLedgerEntries,
  allSuppliers,
  allSupplierEntries,
  allStockItems,
  showAllBusinesses,
  onToggleAllBusinesses,
  settings,
  backupBusy,
  isOnline,
  syncError,
  onCreateFirstBusiness,
  onBackupNow,
  onStartGoogleRestore,
  onOpenAddCustomer,
  onOpenNewBill,
  onOpenCustomersSearch,
  onOpenCustomers,
  onOpenSuppliers,
  onOpenStock,
  onOpenCalculator,
  onOpenWallet,
  onOpenReports,
  onOpenLedger,
  onQuickGotForCustomer,
}) => {
  const t = getTranslations(lang);
  const td = t.dashboard;
  const tb = t.business;
  const today = useLocalTodayISO();
  const currentMonth = today.slice(0, 7);
  const clientConfigured = isGoogleClientConfigured();

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [profitPeriod, setProfitPeriod] = useState<'month' | 'all'>('month');
  const [firstBizName, setFirstBizName] = useState('');
  const [firstBizError, setFirstBizError] = useState('');
  const [creatingBiz, setCreatingBiz] = useState(false);
  const [localShowAllBusinesses, setLocalShowAllBusinesses] = useState(false);

  const showAllBusinessesTotal =
    typeof showAllBusinesses === 'boolean' ? showAllBusinesses : localShowAllBusinesses;
  const setShowAllBusinessesTotal = (val: boolean) => {
    if (onToggleAllBusinesses) onToggleAllBusinesses(val);
    else setLocalShowAllBusinesses(val);
  };
  const isAllBusinessesScope = allBusinesses.length > 1 && showAllBusinessesTotal;

  const scopedCustomers = isAllBusinessesScope ? allCustomers : customers;
  const scopedLedgerEntries = isAllBusinessesScope ? allLedgerEntries : ledgerEntries;
  const scopedSuppliers =
    isAllBusinessesScope && allSuppliers ? allSuppliers : suppliers;
  const scopedSupplierEntries =
    isAllBusinessesScope && allSupplierEntries ? allSupplierEntries : supplierEntries;
  const scopedStockItems =
    isAllBusinessesScope && allStockItems ? allStockItems : stockItems;

  const enrichedCustomers = useMemo(
    () =>
      customers.map((customer) => ({
        customer,
        summary: computeCustomerLedger(customer, ledgerEntries, today),
      })),
    [customers, ledgerEntries, today]
  );

  const financial = useMemo(
    () =>
      computeFinancialSummary({
        customers: scopedCustomers,
        ledgerEntries: scopedLedgerEntries,
        suppliers: scopedSuppliers,
        supplierEntries: scopedSupplierEntries,
        selectedMonth,
        todayISO: today,
      }),
    [
      scopedCustomers,
      scopedLedgerEntries,
      scopedSuppliers,
      scopedSupplierEntries,
      selectedMonth,
      today,
    ]
  );

  const activeBizFinancial = useMemo(() => {
    if (!isAllBusinessesScope) return financial;
    return computeFinancialSummary({
      customers,
      ledgerEntries,
      suppliers,
      supplierEntries,
      selectedMonth,
      todayISO: today,
    });
  }, [
    isAllBusinessesScope,
    financial,
    customers,
    ledgerEntries,
    suppliers,
    supplierEntries,
    selectedMonth,
    today,
  ]);

  const metrics = useMemo(() => {
    const dueToday = enrichedCustomers
      .filter((x) => !isCashCustomerId(x.customer.id) && x.summary.isDueToday)
      .sort((a, b) => b.summary.dueTodayAmount - a.summary.dueTodayAmount);

    const overdue = enrichedCustomers
      .filter((x) => !isCashCustomerId(x.customer.id) && x.summary.isOverdue)
      .sort((a, b) => b.summary.overdueDays - a.summary.overdueDays);

    return {
      dueToday,
      overdue,
      dueTodayTotal: activeBizFinancial.dueTodayTotal,
      overdueTotal: activeBizFinancial.overdueTotal,
    };
  }, [enrichedCustomers, activeBizFinancial.dueTodayTotal, activeBizFinancial.overdueTotal]);

  const { totalStockValue, activeStockItemsCount, expectedProfitSummary } = useMemo(() => {
    const active = scopedStockItems.filter((i) => !i.deletedAt);
    const availMap = buildAvailableQtyMap(active, scopedLedgerEntries, {
      supplierEntries: scopedSupplierEntries,
    });
    return {
      totalStockValue: computeBusinessTotalStockValue(
        active,
        scopedLedgerEntries,
        scopedSupplierEntries
      ),
      activeStockItemsCount: active.length,
      expectedProfitSummary: computeExpectedStockProfit(active, availMap),
    };
  }, [scopedStockItems, scopedLedgerEntries, scopedSupplierEntries]);

  const [selectedYear, selectedMonthNum] = selectedMonth.split('-');
  const currentYearNum = Number(today.slice(0, 4));
  const yearOptions = Array.from({ length: 7 }, (_, idx) =>
    String(currentYearNum - 4 + idx)
  );

  const combinedAllBusinesses = useMemo(() => {
    if (!isAllBusinessesScope) return null;
    return {
      totalReceivable: financial.totalReceivable,
      monthCollection: financial.monthCollection,
    };
  }, [isAllBusinessesScope, financial.totalReceivable, financial.monthCollection]);

  // FIRST LAUNCH: Ask ONLY for the business name (+ Restore from Google Drive or Try sample)
  if (!activeBusiness) {
    const handleFirstLaunchSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!firstBizName.trim()) {
        setFirstBizError(tb.errNameRequired);
        return;
      }
      setCreatingBiz(true);
      try {
        await onCreateFirstBusiness(firstBizName.trim());
      } finally {
        setCreatingBiz(false);
      }
    };

    return (
      <div className="py-4">
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-6 sm:p-8 max-w-lg mx-auto space-y-5">
          <div className="text-center space-y-2">
            <Logo size={56} label={t.logoAriaLabel} className="mx-auto" />
            <h1 className="text-2xl font-bold text-[#0F1F1A]">{tb.firstLaunchTitle}</h1>
            <p className="text-sm text-[#4A5D56] leading-relaxed">
              {tb.firstLaunchSubtitle}
            </p>
          </div>

          <form noValidate onSubmit={handleFirstLaunchSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#0F1F1A] mb-1.5">
                {tb.businessNameLabel}
              </label>
              <input
                type="text"
                autoFocus
                value={firstBizName}
                onChange={(e) => {
                  setFirstBizName(e.target.value);
                  if (firstBizError) setFirstBizError('');
                }}
                placeholder={tb.businessNamePlaceholder}
                className="w-full min-h-[50px] rounded-xl border border-[#CBD5E1] px-4 text-base focus:outline-none focus:border-[var(--theme-primary)] focus:ring-2 focus:ring-[var(--theme-primary)]/15"
              />
              {firstBizError && (
                <p className="mt-1.5 text-sm font-semibold text-[#B91C1C]" role="alert">
                  {firstBizError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={creatingBiz}
              className="w-full min-h-[52px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-base hover:bg-[var(--theme-primary-dark)] active:scale-[0.99] transition disabled:opacity-60"
            >
              {creatingBiz ? t.saving : tb.startBtn}
            </button>
          </form>

          <div className="pt-4 border-t border-[var(--theme-divider)] space-y-2">
            <button
              type="button"
              disabled={backupBusy || !clientConfigured}
              onClick={onStartGoogleRestore}
              className="w-full min-h-[48px] flex items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-bold text-[var(--theme-text)] hover:bg-[var(--theme-bg)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{backupBusy ? td.checkingDrive : td.restoreFromGoogleBtn}</span>
            </button>
            {syncError && (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{syncError}</span>
              </div>
            )}
            {!isOnline && !syncError && (
              <div className="rounded-xl border border-[#F59E0B]/60 bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E] flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>{td.syncStatusOffline}</span>
              </div>
            )}
            {!clientConfigured && (
              <p className="text-xs text-[#64748B] text-center leading-relaxed">
                {t.settings.clientIdMissingNote}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  const hasData =
    customers.length > 0 ||
    ledgerEntries.length > 0 ||
    suppliers.length > 0 ||
    supplierEntries.length > 0;
  const daysSinceBackup = daysSinceTimestamp(settings.lastBackupAt);
  const needsSevenDayBackup =
    clientConfigured &&
    hasData &&
    (daysSinceBackup === null || daysSinceBackup >= BACKUP_REMINDER_DAYS);
  const needsEntryCountBackup =
    clientConfigured &&
    hasData &&
    !needsSevenDayBackup &&
    settings.remindEvery20Entries &&
    settings.entriesSinceLastBackup >= BACKUP_REMINDER_ENTRIES;

  return (
    <div className="space-y-4">
      {/* Unified Top Summary Card */}
      <section className="rounded-2xl [background:var(--hero-bg)] border border-[var(--hero-border)] text-[var(--hero-fg)] p-3.5 sm:p-4 [box-shadow:var(--hero-shadow)] space-y-3">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pb-3 border-b border-[var(--hero-divider)]">
          <button
            type="button"
            onClick={onOpenCustomers}
            className="text-start min-w-0 group"
          >
            <p className="text-[11px] sm:text-xs font-semibold text-[var(--hero-label)] leading-snug break-words">
              {td.kpiOutstanding}
            </p>
            <p
              className="mt-1 text-[17px] min-[360px]:text-xl sm:text-2xl font-extrabold font-num tracking-tight leading-tight text-[var(--hero-fg)] break-words group-hover:underline"
              dir="ltr"
            >
              {formatPKR(financial.totalReceivable)}
            </p>
            <p className="text-[11px] text-[var(--hero-sub)] leading-snug break-words mt-0.5">
              {td.customersWithBalance(financial.customersWithBalanceCount)}
            </p>
          </button>

          <div className="min-w-0 border-s border-[var(--hero-divider)] ps-2.5 sm:ps-3">
            <p className="text-[11px] sm:text-xs font-semibold text-[var(--hero-label)] leading-snug break-words">
              {td.kpiMonthCollection}
            </p>
            <p
              className="mt-1 text-[17px] min-[360px]:text-xl sm:text-2xl font-extrabold font-num tracking-tight leading-tight text-[var(--hero-fg)] break-words"
              dir="ltr"
            >
              {formatPKR(financial.monthCollection)}
            </p>
            <p className="text-[11px] text-[var(--hero-sub)] leading-snug break-words mt-0.5">
              {td.paymentsCount(financial.monthPaymentsCount)}
            </p>
          </div>
        </div>

        {/* Quick Action Icon Cards Grid: New Bill, Add Customer, Calculator, Suppliers, Wallet, Reports */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenNewBill}
            className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
          >
            <kbd
              dir="ltr"
              aria-hidden="true"
              className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
            >
              N
            </kbd>
            <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
              <Receipt className="w-4 h-4 text-[var(--theme-primary)]" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
              {t.simpleCash.newBillBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAddCustomer}
            className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
          >
            <kbd
              dir="ltr"
              aria-hidden="true"
              className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
            >
              N
            </kbd>
            <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
              <UserPlus className="w-4 h-4 text-[var(--theme-primary)]" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
              {td.addNewCustomer}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCalculator}
            className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
          >
            <kbd
              dir="ltr"
              aria-hidden="true"
              className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
            >
              K
            </kbd>
            <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
              <Calculator className="w-4 h-4 text-[var(--theme-primary)]" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
              {t.nav.calculator}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSuppliers}
            className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
          >
            <kbd
              dir="ltr"
              aria-hidden="true"
              className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
            >
              S
            </kbd>
            <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
              <Truck className="w-4 h-4 text-[var(--theme-primary)]" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
              {t.nav.suppliers}
            </span>
          </button>

          {onOpenStock && (
            <button
              type="button"
              onClick={onOpenStock}
              className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
            >
              <kbd
                dir="ltr"
                aria-hidden="true"
                className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
              >
                I
              </kbd>
              <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
                <Package className="w-4 h-4 text-[var(--theme-primary)]" />
              </div>
              <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
                {t.nav.stock}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenWallet}
            className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
          >
            <kbd
              dir="ltr"
              aria-hidden="true"
              className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
            >
              W
            </kbd>
            <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
              <Wallet className="w-4 h-4 text-[var(--theme-primary)]" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
              {t.nav.wallet}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenReports}
            className="relative flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-[var(--hero-btn-sec-bg)] hover:bg-[var(--hero-btn-sec-hover)] border border-[var(--hero-btn-sec-border)] text-[var(--hero-btn-sec-fg)] active:scale-[0.97] transition text-center group min-h-[74px] sm:min-h-[82px] shadow-2xs cursor-pointer"
          >
            <kbd
              dir="ltr"
              aria-hidden="true"
              className="hidden lg:inline-flex absolute top-1.5 end-1.5 px-1 py-0.2 text-[9px] font-bold font-num rounded border border-[var(--hero-btn-sec-border)] text-[var(--hero-label)] bg-white/70 leading-none"
            >
              P
            </kbd>
            <div className="w-8 h-8 rounded-full bg-[var(--hero-bg)] flex items-center justify-center mb-1 group-hover:scale-105 transition shrink-0">
              <BarChart3 className="w-4 h-4 text-[var(--theme-primary)]" />
            </div>
            <span className="text-[11px] sm:text-xs font-bold leading-tight line-clamp-1">
              {t.nav.reports}
            </span>
          </button>
        </div>
      </section>

      {/* Compact Quick Search + Backup Status Row */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={onOpenCustomersSearch}
          className="w-full h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 flex items-center gap-2.5 text-sm text-[#64748B] hover:border-[var(--theme-primary)] transition text-start shadow-2xs"
        >
          <Search className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
          <span className="truncate">{td.searchCustomersLabel}</span>
        </button>

        <div className="space-y-1.5 px-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--theme-text-muted)]">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="shrink-0">{td.lastBackupLabel}</span>
                <span className="font-semibold text-[var(--theme-text)] truncate">
                  {formatDateTime(settings.lastBackupAt, lang)}
                </span>
              </div>
              {(settings.googleAccountEmail || settings.googleAccountName) && (
                <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[var(--theme-primary)]">
                  <span className="shrink-0">{td.connectedAsLabel}</span>
                  <span className="font-semibold truncate" dir="ltr">
                    {settings.googleAccountEmail || settings.googleAccountName}
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onBackupNow}
              disabled={backupBusy || !clientConfigured}
              className="min-h-[32px] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--theme-primary)] hover:underline disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${backupBusy ? 'animate-spin' : ''}`} />
              <span>{backupBusy ? td.backupRunning : td.backupNow}</span>
            </button>
          </div>

          {syncError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B] flex items-start gap-2"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B91C1C]" />
              <span>{syncError}</span>
            </div>
          ) : !isOnline ? (
            <div className="rounded-xl border border-[#F59E0B]/60 bg-[#FFFBEB] px-3 py-1.5 text-[11px] font-semibold text-[#92400E] flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#B45309]" />
              <span>{td.syncStatusOffline}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Optional "All businesses" combined total toggle when > 1 business */}
      {allBusinesses.length > 1 && (
        <div className="rounded-2xl bg-white border border-[var(--theme-border)] p-4 space-y-3">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[var(--theme-text)]">
                {tb.allBusinessesToggle}
              </span>
            </div>
            <input
              type="checkbox"
              checked={showAllBusinessesTotal}
              onChange={(e) => setShowAllBusinessesTotal(e.target.checked)}
              className="w-5 h-5 accent-[var(--theme-primary)] shrink-0"
            />
          </label>

          {combinedAllBusinesses && (
            <div className="pt-3 border-t border-[var(--theme-divider)] grid grid-cols-2 gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[var(--theme-text-muted)] leading-snug break-words">{tb.allBusinessesReceivable}</p>
                <p className="text-[15px] min-[360px]:text-lg font-bold font-num leading-tight text-[#DC2626] mt-0.5 break-words" dir="ltr">
                  {formatPKR(combinedAllBusinesses.totalReceivable)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[var(--theme-text-muted)] leading-snug break-words">{tb.allBusinessesMonthCollection}</p>
                <p className="text-[15px] min-[360px]:text-lg font-bold font-num leading-tight text-[#1C5E36] mt-0.5 break-words" dir="ltr">
                  {formatPKR(combinedAllBusinesses.monthCollection)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7-Day Backup Overdue Banner */}
      {needsSevenDayBackup && (
        <div className="rounded-2xl border border-[#F59E0B] bg-[#FFFBEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#78350F]">
                {daysSinceBackup === null
                  ? td.noBackupYetTitle
                  : td.daysSinceBackupTitle(daysSinceBackup)}
              </p>
              <p className="text-xs text-[#92400E] mt-0.5">{td.backupWarningBody}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={backupBusy}
            onClick={onBackupNow}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B45309] text-white text-sm font-bold hover:bg-[#92400E] whitespace-nowrap shrink-0 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CloudUpload className="w-4 h-4" />
            <span>{backupBusy ? td.savingBackup : td.backupNow}</span>
          </button>
        </div>
      )}

      {/* 20 New Entries Backup Reminder */}
      {needsEntryCountBackup && (
        <div className="rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--theme-primary-text)]">
              {td.entriesReminderTitle(settings.entriesSinceLastBackup)}
            </p>
            <p className="text-xs text-[var(--theme-primary-text)]/85 mt-0.5">{td.entriesReminderBody}</p>
          </div>
          <button
            type="button"
            disabled={backupBusy}
            onClick={onBackupNow}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] whitespace-nowrap shrink-0"
          >
            {td.backupNow}
          </button>
        </div>
      )}

      {/* Profit & Financial Summary Header + Period Switch + Month Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--theme-text)]">
            {td.financialOverviewHeading}
          </h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            {profitPeriod === 'month'
              ? `${td.selectedMonthLabel} ${formatMonthLabel(selectedMonth, lang)}`
              : td.periodAllTime}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Period switch: This month / All time */}
          <div
            role="group"
            aria-label={td.financialOverviewHeading}
            className="inline-flex rounded-xl border border-[#CBD5E1] bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setProfitPeriod('month')}
              aria-pressed={profitPeriod === 'month'}
              data-testid="profit-period-month"
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                profitPeriod === 'month'
                  ? 'bg-[var(--theme-primary)] text-white'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              {td.periodThisMonth}
            </button>
            <button
              type="button"
              onClick={() => setProfitPeriod('all')}
              aria-pressed={profitPeriod === 'all'}
              data-testid="profit-period-all"
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                profitPeriod === 'all'
                  ? 'bg-[var(--theme-primary)] text-white'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              {td.periodAllTime}
            </button>
          </div>

          {profitPeriod === 'month' && (
            <>
              <select
                aria-label={t.reports.monthLabel}
                value={selectedMonthNum}
                onChange={(e) => setSelectedMonth(`${selectedYear}-${e.target.value}`)}
                className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
              >
                {t.months.map((mName, idx) => {
                  const mm = String(idx + 1).padStart(2, '0');
                  return (
                    <option key={mm} value={mm}>
                      {mName}
                    </option>
                  );
                })}
              </select>
              <select
                aria-label={t.reports.yearLabel}
                dir="ltr"
                value={selectedYear}
                onChange={(e) => setSelectedMonth(`${e.target.value}-${selectedMonthNum}`)}
                className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm font-num font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* Financial KPI Cards (Profit, Sales, Purchases, Collection, Receivables, Payables, Stock, Expected Profit, Due Today, Overdue) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Total Profit (before expenses) */}
        {(() => {
          const isMonth = profitPeriod === 'month';
          const periodProfit = isMonth ? financial.monthTotalProfit : financial.allTimeTotalProfit;
          const periodWithCost = isMonth
            ? financial.salesWithCostInMonth
            : financial.allTimeSalesWithCostCount;
          const periodWithoutCostAmount = isMonth
            ? financial.monthSalesWithoutCostAmount
            : financial.allTimeSalesWithoutCostAmount;
          const isLoss = periodWithCost > 0 && periodProfit < 0;
          const periodLabel = isMonth
            ? selectedMonth === currentMonth
              ? `${td.periodThisMonth} · ${formatMonthLabel(selectedMonth, lang)}`
              : formatMonthLabel(selectedMonth, lang)
            : td.periodAllTime;
          return (
            <div
              data-testid="dashboard-profit-card"
              className={`rounded-2xl border p-3 sm:p-4 min-w-0 ${
                isLoss
                  ? 'bg-[var(--card-overdue-bg)] border-[var(--card-overdue-border)] text-[var(--card-overdue-fg)]'
                  : 'bg-[var(--card-profit-bg)] border-[var(--card-profit-border)] text-[var(--card-profit-fg)]'
              }`}
            >
              <p className="text-xs font-bold leading-snug break-words opacity-90">
                {td.totalProfitBeforeExpensesLabel}
              </p>
              <p
                data-testid="dashboard-profit-period"
                className="mt-0.5 text-[11px] font-semibold leading-snug break-words opacity-80"
              >
                {periodLabel}
              </p>
              <p
                className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
                dir="ltr"
                data-testid="dashboard-profit-value"
              >
                {periodWithCost > 0 ? formatPKR(periodProfit) : '—'}
              </p>
              {isMonth && periodWithCost > 0 && (
                <p className="mt-1 text-[11px] leading-snug break-words opacity-85">
                  {td.kpiMarkupProfitSub(formatPKR(financial.monthlyProfit))}
                </p>
              )}
              {periodWithoutCostAmount > 0 ? (
                <p
                  data-testid="dashboard-sales-without-cost"
                  className="mt-1 text-[11px] leading-snug break-words font-semibold text-[#7A4B00]"
                >
                  {td.salesWithoutCostAmountLine(formatPKR(periodWithoutCostAmount))}
                </p>
              ) : periodWithCost === 0 ? (
                <p className="mt-1 text-[11px] leading-snug break-words opacity-80">
                  {td.noCostSalesPeriod}
                </p>
              ) : null}
            </div>
          );
        })()}

        {/* Total Sales */}
        <div
          data-testid="dashboard-sales-card"
          className="rounded-2xl bg-[var(--card-sales-bg)] border border-[var(--card-sales-border)] text-[var(--card-sales-fg)] p-3 sm:p-4 min-w-0"
        >
          <p className="text-xs font-bold leading-snug break-words opacity-90">
            {profitPeriod === 'month' ? td.kpiMonthSales : td.totalSalesPeriodLabel}
          </p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
            data-testid="dashboard-sales-value"
          >
            {formatPKR(profitPeriod === 'month' ? financial.monthSales : financial.allTimeSales)}
          </p>
          {profitPeriod === 'month' ? (
            <>
              <p className="mt-1 text-[11px] leading-snug break-words opacity-85">
                {td.kpiSalesExplain}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug break-words opacity-80">
                {td.kpiAllTimeSalesSub(formatPKR(financial.allTimeSales))}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[11px] leading-snug break-words opacity-85">
              {td.periodAllTime}
            </p>
          )}
        </div>

        {/* Total Purchases */}
        <div
          data-testid="dashboard-purchases-card"
          className="rounded-2xl bg-[var(--card-purchases-bg)] border border-[var(--card-purchases-border)] text-[var(--card-purchases-fg)] p-3 sm:p-4 min-w-0"
        >
          <p className="text-xs font-bold leading-snug break-words opacity-90">
            {profitPeriod === 'month' ? td.kpiMonthPurchases : td.totalPurchasesPeriodLabel}
          </p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
            data-testid="dashboard-purchases-value"
          >
            {formatPKR(
              profitPeriod === 'month' ? financial.monthPurchases : financial.allTimePurchases
            )}
          </p>
          <p className="mt-1 text-xs leading-snug break-words opacity-85">
            {profitPeriod === 'month'
              ? td.kpiAllTimePurchasesSub(formatPKR(financial.allTimePurchases))
              : td.periodAllTime}
          </p>
        </div>

        {/* Monthly Collection (Always green across themes) */}
        <div className="rounded-2xl bg-[var(--card-collection-bg)] border border-[var(--card-collection-border)] text-[var(--card-collection-fg)] p-3 sm:p-4 min-w-0">
          <p className="text-xs font-bold leading-snug break-words opacity-90">
            {td.kpiMonthCollection}
          </p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
          >
            {formatPKR(financial.monthCollection)}
          </p>
          <p className="mt-1 text-xs leading-snug break-words opacity-85">
            {td.paymentsCount(financial.monthPaymentsCount)}
          </p>
        </div>

        {/* Total Receivables / Balance (Customers) */}
        <button
          type="button"
          onClick={onOpenCustomers}
          className="text-start rounded-2xl bg-[var(--card-balance-bg)] border border-[var(--card-balance-border)] text-[var(--card-balance-fg)] hover:brightness-[0.98] transition p-3 sm:p-4 min-w-0 flex flex-col justify-start"
        >
          <p className="text-xs font-bold leading-snug break-words opacity-90">{td.kpiOutstanding}</p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
          >
            {formatPKR(financial.totalReceivable)}
          </p>
          <p className="mt-1 text-xs leading-snug break-words opacity-85">
            {td.customersWithBalance(financial.customersWithBalanceCount)}
          </p>
        </button>

        {/* Total Payables (Suppliers) */}
        <button
          type="button"
          onClick={onOpenSuppliers}
          className="text-start rounded-2xl bg-[var(--card-payable-bg)] border border-[var(--card-payable-border)] text-[var(--card-payable-fg)] hover:brightness-[0.98] transition p-3 sm:p-4 min-w-0 flex flex-col justify-start"
        >
          <p className="text-xs font-bold leading-snug break-words opacity-90">
            {td.kpiTotalPayables}
          </p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
          >
            {formatPKR(financial.totalPayable)}
          </p>
          <p className="mt-1 text-xs leading-snug break-words opacity-85">
            {td.suppliersWithBalance(financial.suppliersWithPayableCount)}
          </p>
        </button>

        {/* Stock (Inventory) Card */}
        {onOpenStock && (
          <button
            type="button"
            onClick={onOpenStock}
            data-testid="dashboard-stock-card"
            className="text-start rounded-2xl bg-[var(--card-balance-bg)] border border-[var(--card-balance-border)] text-[var(--card-balance-fg)] hover:brightness-[0.98] transition p-3 sm:p-4 min-w-0 flex flex-col justify-start"
          >
            <p className="text-xs font-bold leading-snug break-words opacity-90">
              {t.stock.title}
            </p>
            <p
              className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
              dir="ltr"
            >
              {formatPKR(totalStockValue)}
            </p>
            <p className="mt-1 text-xs leading-snug break-words opacity-85">
              {t.stock.itemsCount(activeStockItemsCount)}
            </p>
          </button>
        )}

        {/* Expected Profit Card (separate estimate, NEVER added to actual profit) */}
        {(() => {
          const isExpLoss =
            expectedProfitSummary.includedItemsCount > 0 &&
            expectedProfitSummary.expectedProfit < 0;
          const cardClasses = `text-start rounded-2xl border-2 border-dashed p-3 sm:p-4 min-w-0 flex flex-col justify-start ${
            isExpLoss
              ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
              : 'bg-[#EEF2FF] border-[#C7D2FE] text-[#1E1B4B]'
          }`;
          const cardContent = (
            <>
              <p className="text-xs font-bold leading-snug break-words opacity-95">
                {isExpLoss ? t.stock.expectedLossLabel : t.stock.expectedProfitLabel}
              </p>
              <p
                data-testid="dashboard-expected-profit-value"
                dir="ltr"
                className={`mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words ${
                  isExpLoss
                    ? 'text-[#B91C1C]'
                    : expectedProfitSummary.includedItemsCount > 0
                    ? 'text-[#312E81]'
                    : 'text-[#64748B]'
                }`}
              >
                {expectedProfitSummary.includedItemsCount > 0
                  ? formatPKR(expectedProfitSummary.expectedProfit)
                  : '—'}
              </p>
              <p
                data-testid="dashboard-expected-profit-sub"
                className="mt-1 text-[11px] leading-snug break-words opacity-85"
              >
                {td.expectedProfitCardSub}
              </p>
              {expectedProfitSummary.skippedMissingPriceCount > 0 && (
                <p
                  data-testid="dashboard-expected-profit-skipped"
                  className="mt-1 text-[11px] font-semibold leading-snug break-words text-[#92400E]"
                >
                  {t.stock.skippedMissingPriceNote(
                    expectedProfitSummary.skippedMissingPriceCount
                  )}
                </p>
              )}
            </>
          );
          return onOpenStock ? (
            <button
              type="button"
              onClick={onOpenStock}
              data-testid="dashboard-expected-profit-card"
              className={`${cardClasses} hover:brightness-[0.98] transition`}
            >
              {cardContent}
            </button>
          ) : (
            <div data-testid="dashboard-expected-profit-card" className={cardClasses}>
              {cardContent}
            </div>
          );
        })()}

        {/* Due Today (Always amber across themes) */}
        <div className="rounded-2xl bg-[var(--card-due-today-bg)] border border-[var(--card-due-today-border)] text-[var(--card-due-today-fg)] p-3 sm:p-4 min-w-0">
          <p className="text-xs font-bold leading-snug break-words opacity-90">{td.kpiDueToday}</p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
          >
            {formatPKR(metrics.dueTodayTotal)}
          </p>
          <p className="mt-1 text-xs leading-snug break-words opacity-85">
            {td.dueTodayCount(metrics.dueToday.length)}
          </p>
        </div>

        {/* Overdue (Always red across themes) */}
        <div className="rounded-2xl bg-[var(--card-overdue-bg)] border border-[var(--card-overdue-border)] text-[var(--card-overdue-fg)] p-3 sm:p-4 min-w-0">
          <p className="text-xs font-bold leading-snug break-words opacity-90">{td.kpiOverdue}</p>
          <p
            className="mt-1.5 text-[15px] min-[360px]:text-lg sm:text-2xl font-extrabold font-num leading-tight break-words"
            dir="ltr"
          >
            {formatPKR(metrics.overdueTotal)}
          </p>
          <p className="mt-1 text-xs leading-snug break-words opacity-85">
            {td.overdueCount(metrics.overdue.length)}
          </p>
        </div>
      </div>

      {/* Welcoming Empty Business State */}
      {!hasData && (
        <div className="rounded-2xl bg-white border border-[var(--theme-border)] p-7 sm:p-8 text-center space-y-3.5">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] flex items-center justify-center">
            <UserPlus className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-[var(--theme-text)]">{td.emptyTitle}</h3>
          <p className="text-sm text-[var(--theme-text-muted)] max-w-md mx-auto leading-relaxed">
            {td.emptyBody}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="min-h-[48px] px-6 rounded-full bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] active:scale-[0.98] transition inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>{td.emptyAddCustomerBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* Due Today & Overdue Lists (derived from each customer's nextDueDate & monthlyInstallment) */}
      {hasData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Due Today */}
          <section className="rounded-2xl bg-white border border-[var(--card-due-today-border)] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-[var(--card-due-today-bg)] border-b border-[var(--card-due-today-border)] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <h2 className="text-base font-bold leading-snug break-words text-[var(--card-due-today-fg)]">
                {td.todayDueHeading(metrics.dueToday.length)}
              </h2>
              <span className="text-xs font-semibold leading-snug break-words text-[var(--card-due-today-fg)] opacity-85">
                {formatDate(today, lang)}
              </span>
            </div>

            {metrics.dueToday.length === 0 ? (
              <div className="p-6 text-center text-sm text-[var(--theme-text-muted)]">{td.noDueToday}</div>
            ) : (
              <div className="divide-y divide-[var(--theme-divider)]">
                {metrics.dueToday.map(({ customer, summary }) => {
                  const waPhone = getCustomerWhatsAppPhone(customer);
                  const waMsg = buildWhatsAppReminderMessage(
                    {
                      phone: waPhone,
                      customerName: customer.name,
                      totalBalance: summary.receivable,
                      overdueAmount: summary.overdueAmount,
                      overdueSinceDate: summary.isOverdue ? summary.computedNextDueDate : undefined,
                      dueTodayAmount: summary.dueTodayAmount,
                      monthlyInstallment: summary.effectiveMonthlyInstallment,
                      nextDueDate: summary.nextFutureDueDate,
                      nextPaymentAmount: summary.nextFutureDueAmount,
                      activePlans: summary.activePlans,
                      shopName: activeBusiness.name,
                      shopPhone: activeBusiness.phone,
                      isOverdue: summary.isOverdue,
                      todayISO: today,
                    },
                    lang
                  );
                  const waHref = buildWhatsAppUrl(waPhone, waMsg);

                  return (
                    <div key={customer.id} className="p-3.5 sm:p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                        <button
                          type="button"
                          onClick={() => onOpenLedger(customer.id)}
                          className="text-start hover:underline min-w-[140px] flex-1"
                        >
                          <p className="font-bold text-[#0F1F1A] text-base leading-snug break-words">
                            <bdi className="bidi-plain">{customer.name}</bdi>
                          </p>
                          <p className="text-xs font-semibold text-[#B45309] leading-snug break-words mt-0.5">
                            {t.ledger.dueTodayAmountLine(formatPKR(summary.dueTodayAmount))}
                          </p>
                          {summary.isOverdue && summary.computedNextDueDate && (
                            <p className="text-xs font-semibold text-[#B91C1C] leading-snug break-words mt-0.5">
                              {t.ledger.overdueSinceLine(
                                formatPKR(summary.overdueAmount),
                                formatDate(summary.computedNextDueDate, lang)
                              )}
                            </p>
                          )}
                          <p className="text-xs text-[#4A5D56] leading-snug break-words mt-0.5">
                            {summary.effectiveMonthlyInstallment && summary.effectiveMonthlyInstallment > 0
                              ? td.monthlyPlanLine(
                                  formatPKR(summary.effectiveMonthlyInstallment),
                                  formatPKR(summary.receivable)
                                )
                              : `${t.ledger.planRemainingLabel} ${formatPKR(summary.receivable)}`}
                          </p>
                        </button>
                        <p
                          className="font-bold font-num text-base leading-tight break-words text-[#B45309] max-w-full"
                          dir="ltr"
                        >
                          {formatPKR(summary.dueTodayAmount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickGotForCustomer(customer.id)}
                          className="flex-1 min-w-[120px] min-h-[44px] px-3 py-1.5 rounded-xl bg-[#1C5E36] text-white text-sm font-bold hover:bg-[#164A2B] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
                        >
                          <Wallet className="w-4 h-4 shrink-0" />
                          <span>{td.gotBtn}</span>
                        </button>

                        {/* Always clickable WhatsApp reminder */}
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--card-due-today-border)] bg-[var(--card-due-today-bg)] text-[var(--card-due-today-fg)] text-sm font-bold hover:brightness-[0.97] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" />
                          <span>{td.reminderBtn}</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Overdue Customers */}
          <section className="rounded-2xl bg-white border border-[var(--card-overdue-border)] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-[var(--card-overdue-bg)] border-b border-[var(--card-overdue-border)] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <h2 className="text-base font-bold leading-snug break-words text-[var(--card-overdue-fg)]">
                {td.overdueHeading(metrics.overdue.length)}
              </h2>
              <span className="text-xs font-bold font-num leading-tight break-words text-[var(--card-overdue-fg)] max-w-full" dir="ltr">
                {formatPKR(metrics.overdueTotal)}
              </span>
            </div>

            {metrics.overdue.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#1C5E36] font-medium">
                {td.noOverdue}
              </div>
            ) : (
              <div className="divide-y divide-[var(--theme-divider)]">
                {metrics.overdue.map(({ customer, summary }) => {
                  const waPhone = getCustomerWhatsAppPhone(customer);
                  const waMsg = buildWhatsAppReminderMessage(
                    {
                      phone: waPhone,
                      customerName: customer.name,
                      totalBalance: summary.receivable,
                      overdueAmount: summary.overdueAmount,
                      overdueSinceDate: summary.isOverdue ? summary.computedNextDueDate : undefined,
                      dueTodayAmount: summary.dueTodayAmount,
                      monthlyInstallment: summary.effectiveMonthlyInstallment,
                      nextDueDate: summary.nextFutureDueDate,
                      nextPaymentAmount: summary.nextFutureDueAmount,
                      activePlans: summary.activePlans,
                      shopName: activeBusiness.name,
                      shopPhone: activeBusiness.phone,
                      isOverdue: summary.isOverdue,
                      todayISO: today,
                    },
                    lang
                  );
                  const waHref = buildWhatsAppUrl(waPhone, waMsg);

                  return (
                    <div key={customer.id} className="p-3.5 sm:p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                        <button
                          type="button"
                          onClick={() => onOpenLedger(customer.id)}
                          className="text-start hover:underline min-w-[140px] flex-1"
                        >
                          <p className="font-bold text-[#0F1F1A] text-base leading-snug break-words">
                            <bdi className="bidi-plain">{customer.name}</bdi>
                          </p>
                          <p className="text-xs font-semibold text-[#B91C1C] leading-snug break-words mt-0.5">
                            {summary.computedNextDueDate
                              ? t.ledger.overdueSinceLine(
                                  formatPKR(summary.overdueAmount),
                                  formatDate(summary.computedNextDueDate, lang)
                                )
                              : null}
                          </p>
                          {summary.isDueToday && (
                            <p className="text-xs font-semibold text-[#B45309] leading-snug break-words mt-0.5">
                              {t.ledger.dueTodayAmountLine(formatPKR(summary.dueTodayAmount))}
                            </p>
                          )}
                          {summary.nextFutureDueDate && (
                            <p className="text-xs text-[#4A5D56] leading-snug break-words mt-0.5">
                              {t.ledger.nextDueDateLabel}: {formatDate(summary.nextFutureDueDate, lang)}
                            </p>
                          )}
                          <p className="text-xs text-[#4A5D56] leading-snug break-words mt-0.5">
                            {summary.effectiveMonthlyInstallment && summary.effectiveMonthlyInstallment > 0
                              ? td.monthlyPlanLine(
                                  formatPKR(summary.effectiveMonthlyInstallment),
                                  formatPKR(summary.receivable)
                                )
                              : `${t.ledger.planRemainingLabel} ${formatPKR(summary.receivable)}`}
                          </p>
                        </button>
                        <p
                          className="font-bold font-num text-base leading-tight break-words text-[#DC2626] max-w-full"
                          dir="ltr"
                        >
                          {formatPKR(summary.overdueAmount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickGotForCustomer(customer.id)}
                          className="flex-1 min-w-[120px] min-h-[44px] px-3 py-1.5 rounded-xl bg-[#1C5E36] text-white text-sm font-bold hover:bg-[#164A2B] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
                        >
                          <Wallet className="w-4 h-4 shrink-0" />
                          <span>{td.gotBtn}</span>
                        </button>

                        {/* Always clickable WhatsApp reminder */}
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--card-overdue-border)] bg-[var(--card-overdue-bg)] text-[var(--card-overdue-fg)] text-sm font-bold hover:brightness-[0.97] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" />
                          <span>{td.reminderBtn}</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
