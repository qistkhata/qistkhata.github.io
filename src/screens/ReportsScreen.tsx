import React, { useMemo, useState } from 'react';
import {
  Building2,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type {
  Business,
  Customer,
  Language,
  LedgerEntry,
  PaymentMethod,
  Supplier,
  SupplierEntry,
} from '../types/models';
import {
  addMonthsISO,
  buildWhatsAppMonthlyReportMessage,
  buildWhatsAppReminderMessage,
  buildWhatsAppSupplierSummaryMessage,
  buildWhatsAppUrl,
  computeCustomerLedger,
  computeFinancialSummary,
  computeSupplierLedger,
  formatDate,
  formatMonthLabel,
  formatPKR,
  getCustomerWhatsAppPhone,
  useLocalTodayISO,
} from '../utils/formatters';
import {
  ensureUrduFontsLoaded,
  generateMonthlySummaryImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';

interface ReportsScreenProps {
  lang: Language;
  business: Business;
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  allBusinesses?: Business[];
  allCustomers?: Customer[];
  allLedgerEntries?: LedgerEntry[];
  allSuppliers?: Supplier[];
  allSupplierEntries?: SupplierEntry[];
  showAllBusinesses?: boolean;
  onToggleAllBusinesses?: (value: boolean) => void;
  onOpenLedger: (customerId: string) => void;
  onOpenSupplierLedger: (supplierId: string) => void;
  onShowToast: (text: string, isError?: boolean) => void;
}

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  lang,
  business,
  customers,
  ledgerEntries,
  suppliers,
  supplierEntries,
  allBusinesses = [],
  allCustomers,
  allLedgerEntries,
  allSuppliers,
  allSupplierEntries,
  showAllBusinesses,
  onToggleAllBusinesses,
  onOpenLedger,
  onOpenSupplierLedger,
  onShowToast,
}) => {
  const t = getTranslations(lang);
  const tr = t.reports;
  const tb = t.business;

  const today = useLocalTodayISO();
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [profitPeriod, setProfitPeriod] = useState<'month' | 'all'>('month');
  const [localShowAllBusinesses, setLocalShowAllBusinesses] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);

  const isAllChecked =
    typeof showAllBusinesses === 'boolean' ? showAllBusinesses : localShowAllBusinesses;
  const setAllChecked = (val: boolean) => {
    if (onToggleAllBusinesses) onToggleAllBusinesses(val);
    else setLocalShowAllBusinesses(val);
  };
  const isAllBusinessesScope = allBusinesses.length > 1 && isAllChecked;

  const scopedCustomers =
    isAllBusinessesScope && allCustomers ? allCustomers : customers;
  const scopedLedgerEntries =
    isAllBusinessesScope && allLedgerEntries ? allLedgerEntries : ledgerEntries;
  const scopedSuppliers =
    isAllBusinessesScope && allSuppliers ? allSuppliers : suppliers;
  const scopedSupplierEntries =
    isAllBusinessesScope && allSupplierEntries ? allSupplierEntries : supplierEntries;

  const enrichedCustomers = useMemo(
    () =>
      customers.map((customer) => ({
        customer,
        summary: computeCustomerLedger(customer, ledgerEntries, today),
      })),
    [customers, ledgerEntries, today]
  );

  const enrichedSuppliers = useMemo(
    () =>
      suppliers.map((supplier) => ({
        supplier,
        summary: computeSupplierLedger(supplier, supplierEntries),
      })),
    [suppliers, supplierEntries]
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

  const monthlyStats = useMemo(() => {
    const monthPayments = ledgerEntries.filter(
      (e) => e.type === 'got' && e.date.startsWith(selectedMonth)
    );
    const byMethod: Record<PaymentMethod, number> = {
      cash: 0,
      jazzcash: 0,
      easypaisa: 0,
      bank: 0,
    };
    for (const p of monthPayments) {
      const m = p.method || 'cash';
      byMethod[m] = (byMethod[m] || 0) + p.amount;
    }

    const rate =
      financial.expectedMonthlyDue > 0
        ? Math.min(
            100,
            Math.round((financial.monthCollection / financial.expectedMonthlyDue) * 100)
          )
        : 0;

    return {
      collected: financial.monthCollection,
      expectedMonthly: financial.expectedMonthlyDue,
      rate,
      paymentCount: financial.monthPaymentsCount,
      byMethod,
    };
  }, [ledgerEntries, selectedMonth, financial]);

  const sixMonthSeries = useMemo(() => {
    const baseDate = `${today.slice(0, 7)}-01`;
    const items: Array<{ ym: string; label: string; amount: number }> = [];
    for (let offset = -5; offset <= 0; offset++) {
      const ym = addMonthsISO(baseDate, offset).slice(0, 7);
      const amount = ledgerEntries
        .filter((e) => e.type === 'got' && e.date.startsWith(ym))
        .reduce((sum, e) => sum + e.amount, 0);
      items.push({ ym, label: formatMonthLabel(ym, lang), amount });
    }
    const maxVal = Math.max(1, ...items.map((i) => i.amount));
    return { items, maxVal };
  }, [ledgerEntries, today, lang]);

  const topDefaulters = useMemo(() => {
    return enrichedCustomers
      .filter((x) => x.summary.isOverdue)
      .sort((a, b) => {
        if (b.summary.overdueDays !== a.summary.overdueDays) {
          return b.summary.overdueDays - a.summary.overdueDays;
        }
        return b.summary.receivable - a.summary.receivable;
      });
  }, [enrichedCustomers]);

  const suppliersWithPayable = useMemo(() => {
    return enrichedSuppliers
      .filter((x) => x.summary.payable > 0)
      .sort((a, b) => b.summary.payable - a.summary.payable);
  }, [enrichedSuppliers]);

  const [selectedYear, selectedMonthNum] = selectedMonth.split('-');
  const currentYearNum = Number(today.slice(0, 4));
  const yearOptions = Array.from({ length: 7 }, (_, idx) =>
    String(currentYearNum - 4 + idx)
  );

  const selectedMonthLabel = formatMonthLabel(selectedMonth, lang);

  const whatsappReportHref = useMemo(() => {
    const msg = buildWhatsAppMonthlyReportMessage(
      {
        selectedMonth,
        summary: financial,
        shopName: business.name,
        shopPhone: business.phone,
      },
      lang
    );
    return buildWhatsAppUrl(undefined, msg);
  }, [selectedMonth, financial, business.name, business.phone, lang]);

  const handleShareSummaryImage = async () => {
    setSharingImage(true);
    try {
      const { blob } = await generateMonthlySummaryImage({
        lang,
        shopName: business.name,
        shopPhone: business.phone,
        selectedMonth,
        summary: financial,
      });
      const outcome = await shareOrDownloadImage(
        blob,
        `qistkhata-report-${selectedMonth}.png`,
        tr.printMonthlyTitle(selectedMonthLabel)
      );
      if (outcome === 'shared') {
        onShowToast(tr.feedbackShared);
      } else if (outcome === 'downloaded') {
        onShowToast(tr.feedbackDownloaded);
      }
    } finally {
      setSharingImage(false);
    }
  };

  const handlePrintPdf = async () => {
    if (typeof window.print === 'function') {
      await ensureUrduFontsLoaded();
      window.print();
    } else {
      await handleShareSummaryImage();
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Month Picker + Export Actions */}
      <div className="no-print flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#0F1F1A]">{tr.title}</h1>
            <p className="text-xs text-[#4A5D56]">{tr.subtitle}</p>
          </div>

          {/* Universal Month + Year dropdowns (reliable on iOS Safari & Android Chrome) */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={tr.monthLabel}
              value={selectedMonthNum}
              onChange={(e) => setSelectedMonth(`${selectedYear}-${e.target.value}`)}
              className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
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
              aria-label={tr.yearLabel}
              dir="ltr"
              value={selectedYear}
              onChange={(e) => setSelectedMonth(`${e.target.value}-${selectedMonthNum}`)}
              className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-num font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Share / Export Row */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="flex-1 min-w-[96px] min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs sm:text-sm font-bold text-[var(--theme-text)] hover:bg-[var(--theme-bg)] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
          >
            <FileText className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
            <span>{tr.exportPdfBtn}</span>
          </button>

          <button
            type="button"
            disabled={sharingImage}
            onClick={handleShareSummaryImage}
            className="flex-1 min-w-[96px] min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs sm:text-sm font-bold text-[var(--theme-text)] hover:bg-[var(--theme-bg)] inline-flex items-center justify-center gap-1.5 text-center leading-snug disabled:opacity-50"
          >
            <ImageIcon className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
            <span>{tr.shareImageBtn}</span>
          </button>

          <a
            href={whatsappReportHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[96px] min-h-[44px] px-2.5 py-1.5 rounded-xl bg-[var(--theme-primary)] text-white text-xs sm:text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{tr.shareWhatsAppBtn}</span>
          </a>
        </div>
      </div>

      {/* Optional "All businesses" toggle when > 1 business */}
      {allBusinesses.length > 1 && (
        <div className="no-print rounded-2xl bg-white border border-[var(--theme-border)] px-4 py-3">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[var(--theme-text)]">
                {tb.allBusinessesToggle}
              </span>
            </div>
            <input
              type="checkbox"
              checked={isAllChecked}
              onChange={(e) => setAllChecked(e.target.checked)}
              className="w-5 h-5 accent-[var(--theme-primary)] shrink-0"
            />
          </label>
        </div>
      )}

      {/* Actual Profit & Sales vs Purchases */}
      <section className="no-print rounded-2xl bg-white border border-[var(--theme-border)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <TrendingUp className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
            <h2 className="text-base font-bold text-[var(--theme-text)]">
              {tr.monthlyProfitTitle}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={tr.monthlyProfitTitle}
              className="inline-flex rounded-xl border border-[#CBD5E1] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setProfitPeriod('month')}
                aria-pressed={profitPeriod === 'month'}
                data-testid="reports-period-month"
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  profitPeriod === 'month'
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                {tr.periodThisMonth}
              </button>
              <button
                type="button"
                onClick={() => setProfitPeriod('all')}
                aria-pressed={profitPeriod === 'all'}
                data-testid="reports-period-all"
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  profitPeriod === 'all'
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                {tr.periodAllTime}
              </button>
            </div>
            {profitPeriod === 'month' && (
              <span className="text-xs font-semibold text-[var(--theme-text-muted)]">
                {selectedMonthLabel}
              </span>
            )}
          </div>
        </div>

        {(() => {
          const isMonth = profitPeriod === 'month';
          const periodProfit = isMonth ? financial.monthTotalProfit : financial.allTimeTotalProfit;
          const periodWithCost = isMonth
            ? financial.salesWithCostInMonth
            : financial.allTimeSalesWithCostCount;
          const periodWithoutCostAmount = isMonth
            ? financial.monthSalesWithoutCostAmount
            : financial.allTimeSalesWithoutCostAmount;
          const periodSales = isMonth ? financial.monthSales : financial.allTimeSales;
          const periodPurchases = isMonth ? financial.monthPurchases : financial.allTimePurchases;
          const isLoss = periodWithCost > 0 && periodProfit < 0;

          return (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                data-testid="reports-profit-card"
                className={`rounded-xl p-4 border ${
                  isLoss
                    ? 'bg-[var(--card-overdue-bg)] border-[var(--card-overdue-border)] text-[var(--card-overdue-fg)]'
                    : 'bg-[var(--card-profit-bg)] border-[var(--card-profit-border)] text-[var(--card-profit-fg)]'
                }`}
              >
                <p className="text-xs font-bold opacity-90">
                  {tr.totalProfitBeforeExpensesLabel}
                </p>
                <p
                  className="text-xl sm:text-2xl font-extrabold font-num mt-1 truncate"
                  dir="ltr"
                  data-testid="reports-profit-value"
                >
                  {periodWithCost > 0 ? formatPKR(periodProfit) : '—'}
                </p>
                {periodWithoutCostAmount > 0 ? (
                  <p
                    data-testid="reports-sales-without-cost"
                    className="mt-1 text-[11px] leading-snug font-semibold text-[#7A4B00]"
                  >
                    {tr.salesWithoutCostAmountLine(formatPKR(periodWithoutCostAmount))}
                  </p>
                ) : periodWithCost === 0 ? (
                  <p className="mt-1 text-[11px] leading-snug opacity-80">
                    {tr.noCostSalesPeriod}
                  </p>
                ) : null}
              </div>

              <div className="rounded-xl bg-[var(--card-sales-bg)] border border-[var(--card-sales-border)] text-[var(--card-sales-fg)] p-4">
                <p className="text-xs font-bold opacity-90">
                  {isMonth ? tr.monthSalesLabel : tr.totalSalesPeriodLabel}
                </p>
                <p
                  className="text-xl sm:text-2xl font-extrabold font-num mt-1 truncate"
                  dir="ltr"
                  data-testid="reports-sales-value"
                >
                  {formatPKR(periodSales)}
                </p>
                <p className="mt-1 text-[11px] leading-snug opacity-85">
                  {isMonth ? tr.kpiSalesExplain : tr.periodAllTime}
                </p>
              </div>

              <div className="rounded-xl bg-[var(--card-purchases-bg)] border border-[var(--card-purchases-border)] text-[var(--card-purchases-fg)] p-4">
                <p className="text-xs font-bold opacity-90">
                  {isMonth ? tr.monthPurchasesLabel : tr.totalPurchasesPeriodLabel}
                </p>
                <p
                  className="text-xl sm:text-2xl font-extrabold font-num mt-1 truncate"
                  dir="ltr"
                  data-testid="reports-purchases-value"
                >
                  {formatPKR(periodPurchases)}
                </p>
                {!isMonth && (
                  <p className="mt-1 text-[11px] leading-snug opacity-85">
                    {tr.periodAllTime}
                  </p>
                )}
              </div>
            </div>
          );
        })()}

        <div className="pt-3 border-t border-[var(--theme-divider)] space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--theme-text-muted)]">{tr.saleMarkupProfitLabel}</span>
            <span
              className={`font-bold font-num ${
                financial.salesWithCostInMonth > 0 ? 'text-[var(--card-profit-fg)]' : 'text-[#64748B]'
              }`}
              dir="ltr"
            >
              {financial.salesWithCostInMonth > 0
                ? formatPKR(financial.monthMarkupProfit)
                : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A5D56]">{tr.netSalesMinusPurchasesLabel}</span>
            <span
              className={`font-bold font-num ${
                financial.monthNetSalesMinusPurchases >= 0
                  ? 'text-[#0F1F1A]'
                  : 'text-[#B91C1C]'
              }`}
              dir="ltr"
            >
              {formatPKR(financial.monthNetSalesMinusPurchases)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A5D56]">{tr.monthSupplierPaidLabel}</span>
            <span className="font-semibold font-num text-[#0F1F1A]" dir="ltr">
              {formatPKR(financial.monthSupplierPaid)}
            </span>
          </div>
          <p className="text-xs text-[#4A5D56] pt-1">{tr.profitNoteMarkup}</p>
          {(profitPeriod === 'month'
            ? financial.monthSalesWithoutCostAmount
            : financial.allTimeSalesWithoutCostAmount) > 0 && (
            <p className="text-xs font-semibold text-[#B45309]">
              {tr.salesWithoutCostAmountLine(
                formatPKR(
                  profitPeriod === 'month'
                    ? financial.monthSalesWithoutCostAmount
                    : financial.allTimeSalesWithoutCostAmount
                )
              )}
            </p>
          )}
        </div>
      </section>

      {/* Monthly Collection & Business Summary */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-[var(--theme-border)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--theme-text)]">
              {tr.monthlyCollectionTitle(selectedMonthLabel)}
            </h2>
            <span className="text-xs text-[var(--theme-text-muted)] whitespace-nowrap">
              {t.dashboard.paymentsCount(monthlyStats.paymentCount)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[var(--card-collection-bg)] border border-[var(--card-collection-border)] text-[var(--card-collection-fg)] p-3">
              <p className="text-xs font-bold opacity-90">{tr.collectedLabel}</p>
              <p
                className="text-lg sm:text-xl font-extrabold font-num mt-1 truncate"
                dir="ltr"
              >
                {formatPKR(monthlyStats.collected)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--card-balance-bg)] border border-[var(--card-balance-border)] text-[var(--card-balance-fg)] p-3">
              <p className="text-xs font-bold opacity-90">{tr.expectedMonthLabel}</p>
              <p
                className="text-lg sm:text-xl font-extrabold font-num mt-1 truncate"
                dir="ltr"
              >
                {formatPKR(monthlyStats.expectedMonthly)}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)] mb-1.5">
              <span>{tr.collectionRateLabel}</span>
              <span className="font-bold font-num text-[var(--theme-text)]">
                {monthlyStats.rate}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--theme-switcher-bg)] overflow-hidden">
              <div
                className="h-full bg-[#1C5E36] rounded-full transition-all"
                style={{ width: `${monthlyStats.rate}%` }}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--theme-divider)] space-y-2">
            <p className="text-xs font-semibold text-[#4A5D56]">{tr.methodsHeading}</p>
            {(Object.keys(t.paymentMethods) as PaymentMethod[]).map((m) => (
              <div key={m} className="flex items-center justify-between text-sm">
                <span className="text-[#334155]">{t.paymentMethods[m]}</span>
                <span className="font-semibold font-num text-[#0F1F1A]" dir="ltr">
                  {formatPKR(monthlyStats.byMethod[m])}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-[var(--theme-border)] p-5 space-y-4">
          <h2 className="text-base font-bold text-[var(--theme-text)]">
            {tr.businessSummaryTitle}
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[var(--card-balance-bg)] border border-[var(--card-balance-border)] text-[var(--card-balance-fg)] p-3">
              <p className="text-xs font-bold opacity-90">{tr.totalReceivableLabel}</p>
              <p
                className="text-lg sm:text-xl font-extrabold font-num mt-1 truncate"
                dir="ltr"
              >
                {formatPKR(financial.totalReceivable)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--card-payable-bg)] border border-[var(--card-payable-border)] text-[var(--card-payable-fg)] p-3">
              <p className="text-xs font-bold opacity-90">{tr.totalPayableLabel}</p>
              <p
                className="text-lg sm:text-xl font-extrabold font-num mt-1 truncate"
                dir="ltr"
              >
                {formatPKR(financial.totalPayable)}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[var(--theme-divider)] text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--theme-text-muted)]">{tr.totalSalesAllTimeLabel}</span>
              <span className="font-bold font-num text-[var(--card-sales-fg)]" dir="ltr">
                {formatPKR(financial.allTimeSales)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--theme-text-muted)]">{tr.totalPurchasesAllTimeLabel}</span>
              <span className="font-bold font-num text-[var(--card-purchases-fg)]" dir="ltr">
                {formatPKR(financial.allTimePurchases)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--theme-text-muted)]">{tr.totalCollectedAllTimeLabel}</span>
              <span className="font-bold font-num text-[#1C5E36]" dir="ltr">
                {formatPKR(financial.allTimeCollected)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--theme-text-muted)]">{tr.totalGaveInstallmentsLabel}</span>
              <span className="font-semibold font-num text-[var(--theme-text)]" dir="ltr">
                {formatPKR(financial.allTimeInstallmentSales)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--theme-text-muted)]">{tr.totalGaveCashLabel}</span>
              <span className="font-semibold font-num text-[var(--theme-text)]" dir="ltr">
                {formatPKR(financial.allTimeCashSales)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--theme-text-muted)]">{tr.monthlyDueOverdueLabel}</span>
              <span className="font-bold font-num text-[#8F2424]" dir="ltr">
                {formatPKR(financial.overdueTotal)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Last 6 Months Collection Bar Chart */}
      <section className="no-print rounded-2xl bg-white border border-[var(--theme-border)] p-5">
        <h2 className="text-base font-bold text-[var(--theme-text)] mb-4">{tr.sixMonthsTitle}</h2>
        <div className="space-y-3">
          {sixMonthSeries.items.map((row) => {
            const pct = Math.round((row.amount / sixMonthSeries.maxVal) * 100);
            return (
              <div key={row.ym} className="space-y-1">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-medium text-[var(--theme-text)]">{row.label}</span>
                  <span className="font-bold font-num text-[#1C5E36]" dir="ltr">
                    {formatPKR(row.amount)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--theme-switcher-bg)] overflow-hidden">
                  <div
                    className="h-full bg-[#1C5E36] rounded-full"
                    style={{ width: `${row.amount > 0 ? Math.max(4, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Suppliers Payable */}
      <section className="no-print rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#B45309] shrink-0" />
            <h2 className="text-base font-bold text-[#B45309]">
              {tr.suppliersPayableHeading(suppliersWithPayable.length)}
            </h2>
          </div>
          <span className="text-xs font-bold font-num text-[#B45309]" dir="ltr">
            {formatPKR(financial.totalPayable)}
          </span>
        </div>

        {suppliersWithPayable.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#0B6B4F] font-medium">
            {tr.noSuppliersPayable}
          </div>
        ) : (
          <div className="divide-y divide-[#EBF0EE]">
            {suppliersWithPayable.map(({ supplier, summary }, index) => {
              const waMsg = buildWhatsAppSupplierSummaryMessage(
                {
                  supplierName: supplier.name,
                  totalPurchased: summary.totalPurchased,
                  totalPaid: summary.totalPaid,
                  balance: summary.balance,
                  shopName: business.name,
                  shopPhone: business.phone,
                },
                lang
              );
              const waHref = buildWhatsAppUrl(supplier.phone, waMsg);

              return (
                <div
                  key={supplier.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#FFFBEB] text-[#B45309] font-bold font-num text-sm flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenSupplierLedger(supplier.id)}
                        className="font-bold text-[#0F1F1A] hover:underline text-start block truncate max-w-full"
                      >
                        <bdi className="bidi-plain">{supplier.name}</bdi>
                      </button>
                      <p className="text-xs text-[#4A5D56]">
                        {t.suppliers.totalPurchasedLabel}:{' '}
                        <span className="font-num" dir="ltr">
                          {formatPKR(summary.totalPurchased)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <p className="font-bold font-num text-base text-[#B45309]" dir="ltr">
                      {formatPKR(summary.payable)}
                    </p>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] text-[#92400E] text-xs font-bold hover:bg-[#FEF3C7] inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>{t.suppliers.whatsappSummaryBtn}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Overdue Customers */}
      <section className="no-print rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EBF0EE] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#B91C1C]">
            {tr.defaultersHeading(topDefaulters.length)}
          </h2>
        </div>

        {topDefaulters.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#0B6B4F] font-medium">
            {tr.noDefaulters}
          </div>
        ) : (
          <div className="divide-y divide-[#EBF0EE]">
            {topDefaulters.map(({ customer, summary }, index) => {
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
                  shopName: business.name,
                  shopPhone: business.phone,
                  isOverdue: summary.isOverdue,
                  todayISO: today,
                },
                lang
              );
              const waHref = buildWhatsAppUrl(waPhone, waMsg);

              return (
                <div
                  key={customer.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#FEF2F2] text-[#B91C1C] font-bold font-num text-sm flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenLedger(customer.id)}
                        className="font-bold text-[#0F1F1A] hover:underline text-start block truncate max-w-full"
                      >
                        <bdi className="bidi-plain">{customer.name}</bdi>
                      </button>
                      <p className="text-xs font-semibold text-[#B91C1C]">
                        {summary.computedNextDueDate
                          ? t.ledger.overdueSinceLine(
                              formatPKR(summary.overdueAmount),
                              formatDate(summary.computedNextDueDate, lang)
                            )
                          : null}
                      </p>
                      {summary.isDueToday && (
                        <p className="text-xs font-semibold text-[#B45309]">
                          {t.ledger.dueTodayAmountLine(formatPKR(summary.dueTodayAmount))}
                        </p>
                      )}
                      {summary.nextFutureDueDate && (
                        <p className="text-xs text-[#4A5D56]">
                          {t.ledger.nextDueDateLabel}: {formatDate(summary.nextFutureDueDate, lang)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="text-end">
                      <p className="font-bold font-num text-base text-[#DC2626]" dir="ltr">
                        {formatPKR(summary.receivable)}
                      </p>
                      {customer.monthlyInstallment && customer.monthlyInstallment > 0 && (
                        <p className="text-xs text-[#4A5D56]">
                          {tr.monthlyPrefix}{' '}
                          <span className="font-num" dir="ltr">
                            {formatPKR(customer.monthlyInstallment)}
                          </span>
                        </p>
                      )}
                    </div>

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] text-xs font-bold hover:bg-[#FEE2E2] inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>{t.dashboard.reminderBtn}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Printable Monthly Financial Report (PDF via window.print) */}
      <div className="hidden print-only print-ledger-only bg-white p-6 space-y-5">
        <div className="border-b-2 border-[#0B6B4F] pb-3 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0B6B4F]">
              <bdi className="bidi-plain">{business.name || t.appDefaultName}</bdi>
            </h1>
            <p className="text-xs text-[#4A5D56] mt-0.5">
              {[
                tr.printMonthlyTitle(selectedMonthLabel),
                business.phone,
                business.address,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <p className="text-xs text-[#4A5D56]">{formatDate(today, lang)}</p>
        </div>

        <table className="w-full text-sm border-collapse">
          <tbody>
            {[
              {
                label: tr.monthlyProfitLabel,
                val:
                  financial.salesWithCostInMonth > 0
                    ? formatPKR(financial.monthlyProfit)
                    : '—',
                cls:
                  financial.salesWithCostInMonth === 0
                    ? 'text-[#64748B]'
                    : financial.monthlyProfit >= 0
                      ? 'text-[#0B6B4F]'
                      : 'text-[#B91C1C]',
              },
              {
                label: tr.saleMarkupProfitLabel,
                val:
                  financial.salesWithCostInMonth > 0
                    ? formatPKR(financial.monthMarkupProfit)
                    : '—',
                cls: 'text-[#0F1F1A]',
              },
              {
                label: tr.monthSalesLabel,
                val: formatPKR(financial.monthSales),
                cls: 'text-[#0F1F1A]',
              },
              {
                label: tr.monthPurchasesLabel,
                val: formatPKR(financial.monthPurchases),
                cls: 'text-[#B45309]',
              },
              {
                label: tr.collectedLabel,
                val: formatPKR(financial.monthCollection),
                cls: 'text-[#0B6B4F]',
              },
              {
                label: tr.monthSupplierPaidLabel,
                val: formatPKR(financial.monthSupplierPaid),
                cls: 'text-[#0F1F1A]',
              },
              {
                label: tr.totalReceivableLabel,
                val: formatPKR(financial.totalReceivable),
                cls: 'text-[#DC2626]',
              },
              {
                label: tr.totalPayableLabel,
                val: formatPKR(financial.totalPayable),
                cls: 'text-[#B45309]',
              },
              {
                label: tr.monthlyDueOverdueLabel,
                val: formatPKR(financial.overdueTotal),
                cls: 'text-[#B91C1C]',
              },
              {
                label: tr.totalSalesAllTimeLabel,
                val: formatPKR(financial.allTimeSales),
                cls: 'text-[#0F1F1A]',
              },
              {
                label: tr.totalPurchasesAllTimeLabel,
                val: formatPKR(financial.allTimePurchases),
                cls: 'text-[#0F1F1A]',
              },
            ].map((row) => (
              <tr key={row.label} className="border-b border-[#EBF0EE]">
                <td className="py-2.5 px-2 font-medium text-[#334155]">{row.label}</td>
                <td
                  className={`py-2.5 px-2 text-end font-bold font-num ${row.cls}`}
                  dir="ltr"
                >
                  {row.val}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
