import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CloudUpload,
  MessageCircle,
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

interface DashboardScreenProps {
  lang: Language;
  activeBusiness: Business | null;
  allBusinesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  allCustomers: Customer[];
  allLedgerEntries: LedgerEntry[];
  settings: AppSettings;
  backupBusy: boolean;
  isOnline: boolean;
  syncError?: string | null;
  onCreateFirstBusiness: (name: string) => Promise<void>;
  onBackupNow: () => void;
  onStartGoogleRestore: () => void;
  onOpenAddCustomer: () => void;
  onOpenCustomersSearch: () => void;
  onOpenCustomers: () => void;
  onOpenSuppliers: () => void;
  onOpenCalculator: () => void;
  onOpenWallet: () => void;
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
  allCustomers,
  allLedgerEntries,
  settings,
  backupBusy,
  isOnline,
  syncError,
  onCreateFirstBusiness,
  onBackupNow,
  onStartGoogleRestore,
  onOpenAddCustomer,
  onOpenCustomersSearch,
  onOpenCustomers,
  onOpenSuppliers,
  onOpenCalculator,
  onOpenWallet,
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
  const [firstBizName, setFirstBizName] = useState('');
  const [firstBizError, setFirstBizError] = useState('');
  const [creatingBiz, setCreatingBiz] = useState(false);
  const [showAllBusinessesTotal, setShowAllBusinessesTotal] = useState(false);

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
        customers,
        ledgerEntries,
        suppliers,
        supplierEntries,
        selectedMonth,
        todayISO: today,
      }),
    [customers, ledgerEntries, suppliers, supplierEntries, selectedMonth, today]
  );

  const metrics = useMemo(() => {
    const dueToday = enrichedCustomers
      .filter((x) => x.summary.isDueToday)
      .sort((a, b) => b.summary.dueAmount - a.summary.dueAmount);

    const overdue = enrichedCustomers
      .filter((x) => x.summary.isOverdue)
      .sort((a, b) => b.summary.overdueDays - a.summary.overdueDays);

    return {
      dueToday,
      overdue,
      dueTodayTotal: financial.dueTodayTotal,
      overdueTotal: financial.overdueTotal,
    };
  }, [enrichedCustomers, financial.dueTodayTotal, financial.overdueTotal]);

  const [selectedYear, selectedMonthNum] = selectedMonth.split('-');
  const currentYearNum = Number(today.slice(0, 4));
  const yearOptions = Array.from({ length: 7 }, (_, idx) =>
    String(currentYearNum - 4 + idx)
  );

  const combinedAllBusinesses = useMemo(() => {
    if (allBusinesses.length <= 1 || !showAllBusinessesTotal) return null;
    const totalReceivable = allCustomers.reduce(
      (sum, c) => sum + computeCustomerLedger(c, allLedgerEntries, today).receivable,
      0
    );
    const monthCollection = allLedgerEntries
      .filter((e) => e.type === 'got' && e.date.startsWith(selectedMonth))
      .reduce((sum, e) => sum + e.amount, 0);
    return { totalReceivable, monthCollection };
  }, [allBusinesses.length, showAllBusinessesTotal, allCustomers, allLedgerEntries, today, selectedMonth]);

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
                className="w-full min-h-[50px] rounded-xl border border-[#CBD5E1] px-4 text-base focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-[#0B6B4F]/15"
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
              className="w-full min-h-[52px] rounded-xl bg-[#0B6B4F] text-white font-bold text-base hover:bg-[#08543D] active:scale-[0.99] transition disabled:opacity-60"
            >
              {creatingBiz ? t.saving : tb.startBtn}
            </button>
          </form>

          <div className="pt-4 border-t border-[#EBF0EE] space-y-2">
            <button
              type="button"
              disabled={backupBusy || !clientConfigured}
              onClick={onStartGoogleRestore}
              className="w-full min-h-[48px] flex items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] disabled:opacity-50 disabled:cursor-not-allowed"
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
      {/* Unified Elevated Emerald Top Summary Card (matches Customers screen DigiKhata style) */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0B6B4F] to-[#08543D] text-white p-4 shadow-md shadow-[#0B6B4F]/15 space-y-3">
        <div className="grid grid-cols-2 gap-3 pb-3 border-b border-white/15">
          <button
            type="button"
            onClick={onOpenCustomers}
            className="text-start min-w-0 group"
          >
            <p className="text-[11px] sm:text-xs font-semibold text-[#A7F3D0] truncate">
              {td.kpiOutstanding}
            </p>
            <p
              className="mt-1 text-xl sm:text-2xl font-extrabold font-num tracking-tight text-white truncate group-hover:underline"
              dir="ltr"
            >
              {formatPKR(financial.totalReceivable)}
            </p>
            <p className="text-[11px] text-white/75 truncate mt-0.5">
              {td.customersWithBalance(financial.customersWithBalanceCount)}
            </p>
          </button>

          <div className="min-w-0 border-s border-white/15 ps-3">
            <p className="text-[11px] sm:text-xs font-semibold text-[#A7F3D0] truncate">
              {td.kpiMonthCollection}
            </p>
            <p
              className="mt-1 text-xl sm:text-2xl font-extrabold font-num tracking-tight text-white truncate"
              dir="ltr"
            >
              {formatPKR(financial.monthCollection)}
            </p>
            <p className="text-[11px] text-white/75 truncate mt-0.5">
              {td.paymentsCount(financial.monthPaymentsCount)}
            </p>
          </div>
        </div>

        {/* Compact Pill Action Row inside Hero Card */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAddCustomer}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white text-[#0B6B4F] text-xs font-bold hover:bg-[#ECFDF5] active:scale-[0.98] transition inline-flex items-center gap-1.5 shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>{td.addNewCustomer}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCalculator}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold hover:bg-white/25 active:scale-[0.98] transition inline-flex items-center gap-1.5"
          >
            <Calculator className="w-3.5 h-3.5 shrink-0" />
            <span>{td.billCalculatorBtn}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSuppliers}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold hover:bg-white/25 active:scale-[0.98] transition inline-flex items-center gap-1.5"
          >
            <Truck className="w-3.5 h-3.5 shrink-0" />
            <span>{td.suppliersBtn}</span>
          </button>

          <button
            type="button"
            onClick={onOpenWallet}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold hover:bg-white/25 active:scale-[0.98] transition inline-flex items-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            <span>{t.nav.wallet}</span>
          </button>
        </div>
      </section>

      {/* Compact Quick Search + Backup Status Row */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={onOpenCustomersSearch}
          className="w-full h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 flex items-center gap-2.5 text-sm text-[#64748B] hover:border-[#0B6B4F] transition text-start shadow-2xs"
        >
          <Search className="w-4 h-4 text-[#0B6B4F] shrink-0" />
          <span className="truncate">{td.searchCustomersLabel}</span>
        </button>

        <div className="space-y-1.5 px-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5D56]">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="shrink-0">{td.lastBackupLabel}</span>
                <span className="font-semibold text-[#0F1F1A] truncate">
                  {formatDateTime(settings.lastBackupAt, lang)}
                </span>
              </div>
              {(settings.googleAccountEmail || settings.googleAccountName) && (
                <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#0B6B4F]">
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
              className="min-h-[32px] inline-flex items-center gap-1.5 text-xs font-bold text-[#0B6B4F] hover:underline disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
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
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-4 space-y-3">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#0B6B4F] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#0F1F1A]">
                {tb.allBusinessesToggle}
              </span>
            </div>
            <input
              type="checkbox"
              checked={showAllBusinessesTotal}
              onChange={(e) => setShowAllBusinessesTotal(e.target.checked)}
              className="w-5 h-5 accent-[#0B6B4F] shrink-0"
            />
          </label>

          {combinedAllBusinesses && (
            <div className="pt-3 border-t border-[#EBF0EE] grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-[#4A5D56]">{tb.allBusinessesReceivable}</p>
                <p className="text-lg font-bold font-num text-[#DC2626] mt-0.5" dir="ltr">
                  {formatPKR(combinedAllBusinesses.totalReceivable)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#4A5D56]">{tb.allBusinessesMonthCollection}</p>
                <p className="text-lg font-bold font-num text-[#0B6B4F] mt-0.5" dir="ltr">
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
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#065F46]">
              {td.entriesReminderTitle(settings.entriesSinceLastBackup)}
            </p>
            <p className="text-xs text-[#047857] mt-0.5">{td.entriesReminderBody}</p>
          </div>
          <button
            type="button"
            disabled={backupBusy}
            onClick={onBackupNow}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B6B4F] text-white text-sm font-bold hover:bg-[#08543D] whitespace-nowrap shrink-0"
          >
            {td.backupNow}
          </button>
        </div>
      )}

      {/* Monthly Profit & Financial Summary Header + Month Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[#0F1F1A]">
            {td.financialOverviewHeading}
          </h2>
          <p className="text-xs text-[#4A5D56]">
            {td.selectedMonthLabel} {formatMonthLabel(selectedMonth, lang)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label={t.reports.monthLabel}
            value={selectedMonthNum}
            onChange={(e) => setSelectedMonth(`${selectedYear}-${e.target.value}`)}
            className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm font-semibold text-[#0F1F1A] focus:outline-none focus:border-[#0B6B4F]"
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
            className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm font-num font-semibold text-[#0F1F1A] focus:outline-none focus:border-[#0B6B4F]"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 8 Financial KPI Cards (Profit, Sales, Purchases, Collection, Receivables, Payables, Due Today, Overdue) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Monthly Profit */}
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 min-w-0 ${
            financial.salesWithCostInMonth === 0
              ? 'bg-[#F8FAFC] border-[#DDE5E1]'
              : financial.monthlyProfit >= 0
                ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                : 'bg-[#FEF2F2] border-[#FECACA]'
          }`}
        >
          <p
            className={`text-xs font-semibold ${
              financial.salesWithCostInMonth === 0
                ? 'text-[#4A5D56]'
                : financial.monthlyProfit >= 0
                  ? 'text-[#065F46]'
                  : 'text-[#991B1B]'
            }`}
          >
            {td.kpiMonthlyProfit}
          </p>
          <p
            className={`mt-1.5 text-lg sm:text-2xl font-bold font-num truncate ${
              financial.salesWithCostInMonth === 0
                ? 'text-[#64748B]'
                : financial.monthlyProfit >= 0
                  ? 'text-[#0B6B4F]'
                  : 'text-[#B91C1C]'
            }`}
            dir="ltr"
          >
            {financial.salesWithCostInMonth > 0
              ? formatPKR(financial.monthlyProfit)
              : '—'}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[#4A5D56]">
            {td.kpiProfitExplain}
          </p>
          {financial.salesWithoutCostInMonth > 0 ? (
            <p className="mt-0.5 text-[11px] leading-snug font-semibold text-[#B45309]">
              {td.costNotEnteredForSales(financial.salesWithoutCostInMonth)}
            </p>
          ) : financial.salesWithCostInMonth === 0 ? (
            <p className="mt-0.5 text-[11px] leading-snug text-[#64748B]">
              {td.noCostSalesYet}
            </p>
          ) : null}
        </div>

        {/* Monthly Sales (+ All-Time Sales) */}
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-3.5 sm:p-4 min-w-0">
          <p className="text-xs font-medium text-[#4A5D56] truncate">{td.kpiMonthSales}</p>
          <p
            className="mt-1.5 text-lg sm:text-2xl font-bold font-num text-[#0F1F1A] truncate"
            dir="ltr"
          >
            {formatPKR(financial.monthSales)}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[#4A5D56]">
            {td.kpiSalesExplain}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B] truncate">
            {td.kpiAllTimeSalesSub(formatPKR(financial.allTimeSales))}
          </p>
        </div>

        {/* Monthly Purchases (+ All-Time Purchases) */}
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-3.5 sm:p-4 min-w-0">
          <p className="text-xs font-medium text-[#4A5D56] truncate">
            {td.kpiMonthPurchases}
          </p>
          <p
            className="mt-1.5 text-lg sm:text-2xl font-bold font-num text-[#B45309] truncate"
            dir="ltr"
          >
            {formatPKR(financial.monthPurchases)}
          </p>
          <p className="mt-1 text-xs text-[#4A5D56] truncate">
            {td.kpiAllTimePurchasesSub(formatPKR(financial.allTimePurchases))}
          </p>
        </div>

        {/* Monthly Collection */}
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-3.5 sm:p-4 min-w-0">
          <p className="text-xs font-medium text-[#4A5D56] truncate">
            {td.kpiMonthCollection}
          </p>
          <p
            className="mt-1.5 text-lg sm:text-2xl font-bold font-num text-[#0B6B4F] truncate"
            dir="ltr"
          >
            {formatPKR(financial.monthCollection)}
          </p>
          <p className="mt-1 text-xs text-[#4A5D56] truncate">
            {td.paymentsCount(financial.monthPaymentsCount)}
          </p>
        </div>

        {/* Total Receivables (Customers) */}
        <button
          type="button"
          onClick={onOpenCustomers}
          className="text-start rounded-2xl bg-white border border-[#DDE5E1] hover:border-[#0B6B4F] transition p-3.5 sm:p-4 min-w-0"
        >
          <p className="text-xs font-medium text-[#4A5D56] truncate">{td.kpiOutstanding}</p>
          <p
            className={`mt-1.5 text-lg sm:text-2xl font-bold font-num truncate ${
              financial.totalReceivable > 0 ? 'text-[#DC2626]' : 'text-[#0B6B4F]'
            }`}
            dir="ltr"
          >
            {formatPKR(financial.totalReceivable)}
          </p>
          <p className="mt-1 text-xs text-[#4A5D56] truncate">
            {td.customersWithBalance(financial.customersWithBalanceCount)}
          </p>
        </button>

        {/* Total Payables (Suppliers) */}
        <button
          type="button"
          onClick={onOpenSuppliers}
          className="text-start rounded-2xl bg-white border border-[#DDE5E1] hover:border-[#B45309] transition p-3.5 sm:p-4 min-w-0"
        >
          <p className="text-xs font-medium text-[#4A5D56] truncate">
            {td.kpiTotalPayables}
          </p>
          <p
            className={`mt-1.5 text-lg sm:text-2xl font-bold font-num truncate ${
              financial.totalPayable > 0 ? 'text-[#B45309]' : 'text-[#0B6B4F]'
            }`}
            dir="ltr"
          >
            {formatPKR(financial.totalPayable)}
          </p>
          <p className="mt-1 text-xs text-[#4A5D56] truncate">
            {td.suppliersWithBalance(financial.suppliersWithPayableCount)}
          </p>
        </button>

        {/* Due Today */}
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-3.5 sm:p-4 min-w-0">
          <p className="text-xs font-medium text-[#4A5D56] truncate">{td.kpiDueToday}</p>
          <p
            className="mt-1.5 text-lg sm:text-2xl font-bold font-num text-[#B45309] truncate"
            dir="ltr"
          >
            {formatPKR(metrics.dueTodayTotal)}
          </p>
          <p className="mt-1 text-xs text-[#4A5D56] truncate">
            {td.dueTodayCount(metrics.dueToday.length)}
          </p>
        </div>

        {/* Overdue */}
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-3.5 sm:p-4 min-w-0">
          <p className="text-xs font-medium text-[#4A5D56] truncate">{td.kpiOverdue}</p>
          <p
            className="mt-1.5 text-lg sm:text-2xl font-bold font-num text-[#B91C1C] truncate"
            dir="ltr"
          >
            {formatPKR(metrics.overdueTotal)}
          </p>
          <p className="mt-1 text-xs text-[#4A5D56] truncate">
            {td.overdueCount(metrics.overdue.length)}
          </p>
        </div>
      </div>

      {/* Welcoming Empty Business State */}
      {!hasData && (
        <div className="rounded-2xl bg-white border border-[#DDE5E1] p-7 sm:p-8 text-center space-y-3.5">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#0B6B4F] flex items-center justify-center">
            <UserPlus className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-[#0F1F1A]">{td.emptyTitle}</h3>
          <p className="text-sm text-[#4A5D56] max-w-md mx-auto leading-relaxed">
            {td.emptyBody}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="min-h-[48px] px-6 rounded-full bg-[#0B6B4F] text-white font-bold text-sm hover:bg-[#08543D] active:scale-[0.98] transition inline-flex items-center justify-center gap-2 shadow-sm shadow-[#0B6B4F]/20"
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
          <section className="rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F1F1A]">
                {td.todayDueHeading(metrics.dueToday.length)}
              </h2>
              <span className="text-xs font-medium text-[#4A5D56] whitespace-nowrap">
                {formatDate(today, lang)}
              </span>
            </div>

            {metrics.dueToday.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#4A5D56]">{td.noDueToday}</div>
            ) : (
              <div className="divide-y divide-[#EBF0EE]">
                {metrics.dueToday.map(({ customer, summary }) => {
                  const waPhone = getCustomerWhatsAppPhone(customer);
                  const waMsg = buildWhatsAppReminderMessage(
                    {
                      phone: waPhone,
                      customerName: customer.name,
                      totalBalance: summary.receivable,
                      monthlyInstallment: customer.monthlyInstallment,
                      nextDueDate: summary.computedNextDueDate,
                      shopName: activeBusiness.name,
                      shopPhone: activeBusiness.phone,
                      isOverdue: false,
                    },
                    lang
                  );
                  const waHref = buildWhatsAppUrl(waPhone, waMsg);

                  return (
                    <div key={customer.id} className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenLedger(customer.id)}
                          className="text-start hover:underline min-w-0 flex-1"
                        >
                          <p className="font-bold text-[#0F1F1A] text-base truncate">
                            <bdi className="bidi-plain">{customer.name}</bdi>
                          </p>
                          <p className="text-xs text-[#4A5D56] mt-0.5">
                            {td.monthlyPlanLine(
                              formatPKR(summary.dueAmount),
                              formatPKR(summary.receivable)
                            )}
                          </p>
                        </button>
                        <p
                          className="font-bold font-num text-base text-[#B45309] shrink-0"
                          dir="ltr"
                        >
                          {formatPKR(summary.dueAmount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickGotForCustomer(customer.id)}
                          className="flex-1 min-w-[120px] min-h-[44px] px-3 py-1.5 rounded-xl bg-[#0B6B4F] text-white text-sm font-bold hover:bg-[#08543D] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
                        >
                          <Wallet className="w-4 h-4 shrink-0" />
                          <span>{td.gotBtn}</span>
                        </button>

                        {/* Always clickable WhatsApp reminder */}
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0B6B4F] text-sm font-bold hover:bg-[#ECFDF5] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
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
          <section className="rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#B91C1C]">
                {td.overdueHeading(metrics.overdue.length)}
              </h2>
              <span className="text-xs font-bold font-num text-[#B91C1C]" dir="ltr">
                {formatPKR(metrics.overdueTotal)}
              </span>
            </div>

            {metrics.overdue.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#0B6B4F] font-medium">
                {td.noOverdue}
              </div>
            ) : (
              <div className="divide-y divide-[#EBF0EE]">
                {metrics.overdue.map(({ customer, summary }) => {
                  const waPhone = getCustomerWhatsAppPhone(customer);
                  const waMsg = buildWhatsAppReminderMessage(
                    {
                      phone: waPhone,
                      customerName: customer.name,
                      totalBalance: summary.receivable,
                      monthlyInstallment: customer.monthlyInstallment,
                      nextDueDate: summary.computedNextDueDate,
                      shopName: activeBusiness.name,
                      shopPhone: activeBusiness.phone,
                      isOverdue: true,
                    },
                    lang
                  );
                  const waHref = buildWhatsAppUrl(waPhone, waMsg);

                  return (
                    <div key={customer.id} className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenLedger(customer.id)}
                          className="text-start hover:underline min-w-0 flex-1"
                        >
                          <p className="font-bold text-[#0F1F1A] text-base truncate">
                            <bdi className="bidi-plain">{customer.name}</bdi>
                          </p>
                          <p className="text-xs font-semibold text-[#B91C1C] mt-0.5">
                            {td.overdueMissedLine(
                              summary.overdueDays,
                              summary.missedInstallments,
                              formatDate(summary.computedNextDueDate, lang)
                            )}
                          </p>
                          <p className="text-xs text-[#4A5D56] mt-0.5">
                            {td.monthlyPlanLine(
                              formatPKR(summary.dueAmount),
                              formatPKR(summary.receivable)
                            )}
                          </p>
                        </button>
                        <p
                          className="font-bold font-num text-base text-[#DC2626] shrink-0"
                          dir="ltr"
                        >
                          {formatPKR(summary.dueAmount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickGotForCustomer(customer.id)}
                          className="flex-1 min-w-[120px] min-h-[44px] px-3 py-1.5 rounded-xl bg-[#0B6B4F] text-white text-sm font-bold hover:bg-[#08543D] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
                        >
                          <Wallet className="w-4 h-4 shrink-0" />
                          <span>{td.gotBtn}</span>
                        </button>

                        {/* Always clickable WhatsApp reminder */}
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] text-sm font-bold hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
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
