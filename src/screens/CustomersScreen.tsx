import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  FileText,
  Plus,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Business, Customer, Language, LedgerEntry } from '../types/models';
import {
  computeCustomerLedger,
  formatDate,
  formatPKR,
  getAvatarColor,
  getCustomerInitial,
  normalizeSearchText,
  useLocalTodayISO,
} from '../utils/formatters';
import { getCustomerDisplayName, isCashCustomerId } from '../utils/cashCustomer';
import { useListArrowNavigation } from '../hooks/useListArrowNavigation';
import { supportsPrint } from '../utils/platform';
import {
  ensureUrduFontsLoaded,
  generateCustomerListImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';

interface CustomersScreenProps {
  lang: Language;
  business: Business;
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  focusSearchTrigger: number;
  hasOpenDialog?: boolean;
  onOpenAddCustomer: (initialName?: string) => void;
  onOpenLedger: (customerId: string) => void;
  onOpenCalculator: () => void;
}

type ToolbarFilterSort = 'all' | 'owing' | 'overdue' | 'highest' | 'name';

export const CustomersScreen: React.FC<CustomersScreenProps> = ({
  lang,
  business,
  customers,
  ledgerEntries,
  focusSearchTrigger,
  hasOpenDialog = false,
  onOpenAddCustomer,
  onOpenLedger,
  onOpenCalculator,
}) => {
  const t = getTranslations(lang);
  const tc = t.customers;
  const today = useLocalTodayISO();

  const [query, setQuery] = useState('');
  const [filterSort, setFilterSort] = useState<ToolbarFilterSort>('all');
  const [exporting, setExporting] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Focus search bar immediately when triggered from Home screen search icon
  useEffect(() => {
    if (focusSearchTrigger > 0) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [focusSearchTrigger]);

  const enriched = useMemo(() => {
    return customers.map((customer) => {
      const rawSummary = computeCustomerLedger(customer, ledgerEntries, today);
      if (isCashCustomerId(customer.id)) {
        return {
          customer,
          isCashCustomer: true,
          displayName: getCustomerDisplayName(customer, lang),
          summary: {
            ...rawSummary,
            balance: 0,
            receivable: 0,
            isOverdue: false,
            isDueToday: false,
            overdueAmount: 0,
            dueTodayAmount: 0,
          },
        };
      }
      return {
        customer,
        isCashCustomer: false,
        displayName: customer.name,
        summary: rawSummary,
      };
    });
  }, [customers, ledgerEntries, today, lang]);

  const totalReceivable = useMemo(
    () => enriched.reduce((sum, item) => sum + item.summary.receivable, 0),
    [enriched]
  );

  const filteredAndSorted = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query);

    const list = enriched.filter(({ customer, isCashCustomer, displayName, summary }) => {
      if (
        (filterSort === 'owing' || filterSort === 'highest') &&
        (isCashCustomer || summary.receivable <= 0)
      ) {
        return false;
      }
      if (filterSort === 'overdue' && (isCashCustomer || !summary.isOverdue)) {
        return false;
      }
      if (!normalizedQuery) return true;

      const haystack = [
        displayName,
        customer.name,
        customer.phone,
        customer.whatsappPhone,
        customer.address,
        customer.guarantorName,
        customer.guarantorPhone,
        customer.cnic,
      ]
        .map((field) => normalizeSearchText(field))
        .join('|');

      return haystack.includes(normalizedQuery);
    });

    list.sort((a, b) => {
      if (filterSort === 'name') {
        return a.customer.name.localeCompare(b.customer.name, undefined, {
          sensitivity: 'base',
        });
      }
      if (filterSort === 'highest') {
        if (b.summary.receivable !== a.summary.receivable) {
          return b.summary.receivable - a.summary.receivable;
        }
        return a.customer.name.localeCompare(b.customer.name);
      }
      // Default: recent activity (newest first)
      return b.summary.lastActivityAt.localeCompare(a.summary.lastActivityAt);
    });

    return list;
  }, [enriched, query, filterSort]);

  const { setRowRef, onSearchKeyDown, onRowKeyDown } = useListArrowNavigation({
    itemCount: filteredAndSorted.length,
    searchInputRef,
    allowGlobalKeys: true,
    blocked: hasOpenDialog,
  });

  const handleExportListPdf = async () => {
    if (supportsPrint()) {
      await ensureUrduFontsLoaded();
      window.print();
      return;
    }
    setExporting(true);
    try {
      const img = await generateCustomerListImage({
        lang,
        shopName: business.name,
        shopPhone: business.phone,
        totalReceivable,
        rows: filteredAndSorted.map(({ customer, displayName, summary }) => ({
          name: displayName,
          phone: customer.phone,
          nextDueDate: summary.computedNextDueDate,
          balance: summary.balance,
        })),
      });
      await shareOrDownloadImage(
        img.blob,
        `customers-list-${today}.png`,
        business.name
      );
    } finally {
      setExporting(false);
    }
  };

  const trimmedQuery = query.trim();

  return (
    <div className="space-y-3 pb-28 sm:pb-24 lg:pb-16">
      {/* 1. Unified Elevated Top Summary Card */}
      <section className="no-print rounded-2xl bg-gradient-to-br from-[var(--theme-primary)] to-[var(--theme-primary-dark)] text-white p-4 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-xs font-semibold text-[var(--theme-primary-on-dark)] truncate">
                {tc.totalReceivableLabel}
              </p>
              <span className="shrink-0 text-[11px] font-bold font-num text-white/95 bg-white/15 px-2 py-0.5 rounded-full">
                {tc.foundCount(filteredAndSorted.length, customers.length)}
              </span>
            </div>
            <p
              className="mt-1 text-2xl sm:text-3xl font-extrabold font-num tracking-tight text-white truncate"
              dir="ltr"
            >
              {formatPKR(totalReceivable)}
            </p>
          </div>

          {/* Compact Pill Action Buttons: Calculator + Export PDF */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCalculator}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white text-[var(--theme-primary)] text-xs sm:text-sm font-bold hover:bg-[var(--theme-primary-soft)] active:scale-[0.98] transition inline-flex items-center gap-1.5 shadow-xs"
            >
              <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{tc.calculatorShortcutBtn}</span>
            </button>

            <button
              type="button"
              disabled={exporting || customers.length === 0}
              onClick={handleExportListPdf}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-bold hover:bg-white/25 active:scale-[0.98] transition inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{exporting ? tc.exportingPdf : tc.exportListPdfBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Single Compact Toolbar Row: Search (65%) + Filter/Sort Dropdown (35%) */}
      <div className="no-print flex items-center gap-2 min-w-0">
        <div className="relative w-[65%] min-w-0">
          <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            inputMode="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder={tc.searchPlaceholder}
            className="w-full h-[44px] rounded-xl border border-[#CBD5E1] bg-white ps-9 pe-9 text-base sm:text-sm text-[var(--theme-text)] placeholder:text-[#64748B] focus:outline-none focus:border-[var(--theme-primary)] focus:ring-2 focus:ring-[var(--theme-primary)]/15 shadow-2xs"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label={tc.clearSearchLabel}
              className="absolute end-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[var(--theme-bg)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative w-[35%] min-w-0">
          <select
            aria-label={tc.sortLabel}
            value={filterSort}
            onChange={(e) => setFilterSort(e.target.value as ToolbarFilterSort)}
            className="w-full h-[44px] appearance-none rounded-xl border border-[#CBD5E1] bg-white ps-3 pe-7 text-xs sm:text-sm font-bold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)] focus:ring-2 focus:ring-[var(--theme-primary)]/15 shadow-2xs truncate"
          >
            <option value="all">{tc.filterAll}</option>
            <option value="owing">{tc.filterOwing}</option>
            <option value="overdue">{tc.filterOverdue}</option>
            <option value="highest">{tc.sortHighest}</option>
            <option value="name">{tc.sortName}</option>
          </select>
          <ChevronDown className="w-4 h-4 text-[#4A5D56] absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 3. Polished DigiKhata-Style Customer List */}
      {filteredAndSorted.length === 0 ? (
        <div className="no-print rounded-2xl bg-white border border-[#DDE5E1] p-8 text-center space-y-4">
          <p className="text-base font-semibold text-[#4A5D56]">
            {customers.length === 0 ? tc.emptyNone : tc.emptyNoMatch}
          </p>
          {trimmedQuery.length > 0 ? (
            <button
              type="button"
              onClick={() => onOpenAddCustomer(trimmedQuery)}
              className="min-h-[46px] px-5 rounded-full bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>{tc.addFromSearchBtn(trimmedQuery)}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAddCustomer()}
              className="min-h-[46px] px-5 rounded-full bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>{tc.addNewBtn}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="no-print rounded-2xl bg-white border border-[#DDE5E1] divide-y divide-[#EBF0EE] overflow-hidden shadow-2xs">
          {filteredAndSorted.map(({ customer, isCashCustomer, displayName, summary }, rowIdx) => {
            const avatar = getAvatarColor(displayName || customer.id);
            const initial = getCustomerInitial(displayName);
            const hasBalance = !isCashCustomer && summary.balance > 0.001;
            const isAdvance = !isCashCustomer && summary.balance < -0.001;
            const isSettled = !isCashCustomer && Math.abs(summary.balance) <= 0.001;
            const hasMonthly = Boolean(
              hasBalance &&
                summary.effectiveMonthlyInstallment &&
                summary.effectiveMonthlyInstallment > 0
            );

            return (
              <button
                key={customer.id}
                ref={setRowRef(rowIdx)}
                type="button"
                onClick={() => onOpenLedger(customer.id)}
                onKeyDown={onRowKeyDown(rowIdx)}
                className="w-full min-h-[68px] px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-[#F7F9F8] active:bg-[#EFF5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)] focus-visible:bg-[#F0F6F3] transition"
              >
                {/* Left: Circular Avatar + Middle: Name & Last Activity / Next Due */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-sm sm:text-base font-bold shrink-0"
                    style={{ backgroundColor: avatar.bg, color: avatar.text }}
                    aria-hidden="true"
                  >
                    {initial}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-[15px] sm:text-base font-bold text-[#0F1F1A] truncate leading-snug">
                        <bdi className="bidi-plain">{displayName}</bdi>
                      </p>
                      {isCashCustomer && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] text-[10px] font-bold">
                          {t.simpleCash.cashCustomerBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4A5D56] mt-0.5 truncate leading-snug">
                      {summary.lastActivityDate
                        ? formatDate(summary.lastActivityDate, lang)
                        : tc.noActivityYet}
                      {summary.isOverdue && summary.computedNextDueDate ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-bold text-[#B91C1C]">
                            {t.ledger.overdueSinceLine(
                              formatPKR(summary.overdueAmount),
                              formatDate(summary.computedNextDueDate, lang)
                            )}
                          </span>
                        </>
                      ) : summary.isDueToday ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-bold text-[#B45309]">
                            {t.ledger.dueTodayAmountLine(formatPKR(summary.dueTodayAmount))}
                          </span>
                        </>
                      ) : hasBalance && summary.nextFutureDueDate ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#4A5D56] font-medium">
                            {tc.nextDueShort(formatDate(summary.nextFutureDueDate, lang))}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                {/* Right: Bold Red/Green Balance + Monthly Installment (Rs. 300/mo) */}
                <div className="text-end shrink-0">
                  <p
                    className={`text-[15px] sm:text-base font-extrabold font-num leading-snug ${
                      hasBalance ? 'text-[#DC2626]' : 'text-[#0B6B4F]'
                    }`}
                    dir="ltr"
                  >
                    {formatPKR(
                      isAdvance
                        ? Math.abs(summary.balance)
                        : isCashCustomer
                          ? 0
                          : summary.receivable
                    )}
                  </p>
                  <p
                    className={`text-[11px] font-semibold mt-0.5 leading-snug ${
                      hasBalance
                        ? 'text-[#64748B]'
                        : isAdvance
                          ? 'text-[#0B6B4F] font-bold'
                          : 'text-[#0B6B4F]'
                    }`}
                    dir={hasMonthly ? 'ltr' : undefined}
                  >
                    {hasMonthly
                      ? tc.monthlyShort(formatPKR(summary.effectiveMonthlyInstallment!))
                      : hasBalance
                        ? t.ledger.youWillGet
                        : isAdvance
                          ? t.ledger.advanceBalanceLabel
                          : tc.settledLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 4. Floating "+ Add Customer" Button cleanly above Bottom Nav */}
      <button
        type="button"
        onClick={() => onOpenAddCustomer(trimmedQuery || undefined)}
        className="no-print fixed bottom-[calc(4.9rem+env(safe-area-inset-bottom,0px))] lg:bottom-8 end-4 lg:end-8 z-30 min-h-[48px] px-4 sm:px-5 rounded-full bg-[var(--theme-primary)] text-white font-bold text-sm shadow-lg hover:bg-[var(--theme-primary-dark)] active:scale-[0.97] transition inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <Plus className="w-5 h-5 shrink-0 stroke-[2.5]" />
        <span>{tc.addNewBtn}</span>
      </button>

      {/* Printable Whole Customer List PDF View (shown only during window.print()) */}
      <div className="hidden print-only space-y-4">
        <div className="border-b-2 border-[#0B6B4F] pb-3 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">
              <bdi className="bidi-plain">{business.name}</bdi>
            </h1>
            <p className="text-sm text-[#4A5D56]">
              {tc.pdfListTitle}
              {business.phone ? ` · ${business.phone}` : ''}
            </p>
          </div>
          <div className="text-end">
            <p className="text-xs text-[#4A5D56]">{formatDate(today, lang)}</p>
            <p className="text-base font-bold font-num text-[#B91C1C]" dir="ltr">
              {formatPKR(totalReceivable)}
            </p>
          </div>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#CBD5E1] bg-[#F7F9F8]">
              <th className="py-2 px-2 text-start">{tc.pdfColCustomer}</th>
              <th className="py-2 px-2 text-start">{tc.pdfColPhone}</th>
              <th className="py-2 px-2 text-start">{tc.pdfColNextDue}</th>
              <th className="py-2 px-2 text-end">{tc.pdfColBalance}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF0EE]">
            {filteredAndSorted.map(({ customer, summary }) => (
              <tr key={customer.id}>
                <td className="py-2 px-2 font-semibold">
                  <bdi className="bidi-plain">{customer.name}</bdi>
                </td>
                <td className="py-2 px-2 font-num" dir="ltr">
                  {customer.phone || t.noneDash}
                </td>
                <td className="py-2 px-2">
                  {summary.nextFutureDueDate
                    ? formatDate(summary.nextFutureDueDate, lang)
                    : t.noneDash}
                </td>
                <td
                  className={`py-2 px-2 text-end font-bold font-num ${
                    summary.balance < -0.001 ? 'text-[#0B6B4F]' : ''
                  }`}
                  dir="ltr"
                >
                  {summary.balance < -0.001
                    ? `${formatPKR(Math.abs(summary.balance))} (${t.ledger.advanceBadge})`
                    : formatPKR(summary.balance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
