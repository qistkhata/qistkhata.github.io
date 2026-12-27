import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Plus, Search, Truck, X } from 'lucide-react';
import { useListArrowNavigation } from '../hooks/useListArrowNavigation';
import { getTranslations } from '../i18n/translations';
import type { Business, Language, Supplier, SupplierEntry } from '../types/models';
import {
  computeSupplierLedger,
  formatDate,
  formatPKR,
  getAvatarColor,
  getCustomerInitial,
  normalizeSearchText,
  useLocalTodayISO,
} from '../utils/formatters';
import {
  ensureUrduFontsLoaded,
  generateSupplierListImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';

interface SuppliersScreenProps {
  lang: Language;
  business: Business;
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  focusSearchTrigger?: number;
  hasOpenDialog?: boolean;
  onOpenAddSupplier: (initialName?: string) => void;
  onOpenSupplierLedger: (supplierId: string) => void;
}

type SupplierFilter = 'all' | 'payable';

export const SuppliersScreen: React.FC<SuppliersScreenProps> = ({
  lang,
  business,
  suppliers,
  supplierEntries,
  focusSearchTrigger = 0,
  hasOpenDialog = false,
  onOpenAddSupplier,
  onOpenSupplierLedger,
}) => {
  const t = getTranslations(lang);
  const ts = t.suppliers;
  const today = useLocalTodayISO();
  const currentMonth = today.slice(0, 7);
  const hasSuppliers = suppliers.length > 0;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SupplierFilter>('all');
  const [exportingPdf, setExportingPdf] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusSearchTrigger > 0) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [focusSearchTrigger]);

  const rows = useMemo(() => {
    return suppliers.map((supplier) => ({
      supplier,
      summary: computeSupplierLedger(supplier, supplierEntries),
    }));
  }, [suppliers, supplierEntries]);

  const totals = useMemo(() => {
    let totalPayable = 0;
    let totalPurchasedAllTime = 0;
    let totalPurchasedThisMonth = 0;
    let withPayableCount = 0;

    for (const r of rows) {
      totalPayable += r.summary.payable;
      totalPurchasedAllTime += r.summary.totalPurchased;
      if (r.summary.payable > 0) withPayableCount += 1;
    }

    for (const e of supplierEntries) {
      if (e.type === 'purchase' && e.date.startsWith(currentMonth)) {
        totalPurchasedThisMonth += e.amount;
      }
    }

    return {
      totalPayable,
      totalPurchasedAllTime,
      totalPurchasedThisMonth,
      withPayableCount,
    };
  }, [rows, supplierEntries, currentMonth]);

  const filteredRows = useMemo(() => {
    const q = normalizeSearchText(search);
    return rows
      .filter((r) => {
        if (filter === 'payable' && r.summary.payable <= 0) return false;
        if (!q) return true;
        const haystack = [
          r.supplier.name,
          r.supplier.phone,
          r.supplier.address,
          r.supplier.notes,
        ]
          .map(normalizeSearchText)
          .join(' ');
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (b.summary.payable !== a.summary.payable) {
          return b.summary.payable - a.summary.payable;
        }
        return b.summary.lastActivityAt.localeCompare(a.summary.lastActivityAt);
      });
  }, [rows, search, filter]);

  const { setRowRef, onSearchKeyDown, onRowKeyDown } = useListArrowNavigation({
    itemCount: filteredRows.length,
    searchInputRef,
    allowGlobalKeys: true,
    blocked: hasOpenDialog,
  });

  const handleExportPdf = async () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      await ensureUrduFontsLoaded();
      window.print();
      return;
    }
    setExportingPdf(true);
    try {
      const { blob } = await generateSupplierListImage({
        lang,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
        totalPayable: totals.totalPayable,
        rows: filteredRows.map((r) => ({
          name: r.supplier.name,
          phone: r.supplier.phone,
          purchased: r.summary.totalPurchased,
          payable: r.summary.payable,
        })),
      });
      await shareOrDownloadImage(
        blob,
        `suppliers-${today}.png`,
        `${business.name} - ${ts.pdfListTitle}`
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className={`space-y-4 ${hasSuppliers ? 'pb-fab-safe' : 'pb-6'} lg:pb-12`}>
      {/* Top Summary Card (Total Payable + Purchases All-Time & This Month + PDF Export) */}
      <div className="no-print rounded-2xl bg-[var(--card-payable-bg)] border border-[var(--card-payable-border)] text-[var(--card-payable-fg)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold opacity-90">{ts.totalPayableLabel}</p>
            <p
              className={`text-2xl sm:text-3xl font-extrabold font-num mt-1 ${
                totals.totalPayable > 0 ? 'text-[var(--card-payable-fg)]' : 'text-[#1C5E36]'
              }`}
              dir="ltr"
            >
              {formatPKR(totals.totalPayable)}
            </p>
          </div>

          {hasSuppliers && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--card-payable-border)] bg-white text-xs sm:text-sm font-bold text-[var(--theme-text)] hover:bg-[var(--theme-bg)] inline-flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4 text-[var(--card-payable-fg)] shrink-0" />
                <span>{exportingPdf ? t.customers.exportingPdf : ts.exportListPdfBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAddSupplier()}
                className="hidden sm:inline-flex min-h-[44px] px-4 py-1.5 rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] items-center gap-1.5"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{ts.addNewBtn}</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--card-payable-border)]/70">
          <div className="rounded-xl bg-[var(--card-purchases-bg)] border border-[var(--card-purchases-border)] text-[var(--card-purchases-fg)] p-3">
            <p className="text-xs font-bold opacity-90">{ts.totalPurchasesMonthLabel}</p>
            <p className="text-base sm:text-lg font-extrabold font-num mt-0.5 truncate" dir="ltr">
              {formatPKR(totals.totalPurchasedThisMonth)}
            </p>
          </div>
          <div className="rounded-xl bg-white/85 border border-[var(--card-payable-border)]/70 p-3">
            <p className="text-xs text-[var(--theme-text-muted)]">{ts.totalPurchasesAllTimeLabel}</p>
            <p className="text-base sm:text-lg font-bold font-num text-[var(--theme-text)] mt-0.5 truncate" dir="ltr">
              {formatPKR(totals.totalPurchasedAllTime)}
            </p>
          </div>
        </div>
      </div>

      {/* Sticky Search & Filter Bar */}
      <div className="no-print sticky top-[calc(54px+env(safe-area-inset-top,0px))] z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 bg-[var(--theme-bg)]/95 backdrop-blur-sm border-b border-[var(--theme-border)] space-y-2.5">
        <div className="relative">
          <Search className="w-5 h-5 text-[#4A5D56] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder={ts.searchPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white ps-11 pe-10 text-base focus:outline-none focus:border-[var(--theme-primary)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t.customers.clearSearchLabel}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center absolute end-1 top-1/2 -translate-y-1/2 text-[#64748B]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-bold border transition ${
                filter === 'all'
                  ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                  : 'bg-white text-[#334155] border-[#CBD5E1]'
              }`}
            >
              {ts.filterAll} ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('payable')}
              className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-bold border transition ${
                filter === 'payable'
                  ? 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-white text-[#334155] border-[#CBD5E1]'
              }`}
            >
              {ts.filterPayable} ({totals.withPayableCount})
            </button>
          </div>
        </div>
      </div>

      {/* Supplier List */}
      <div className="no-print rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFFBEB] text-[#B45309] flex items-center justify-center">
              <Truck className="w-6 h-6" />
            </div>
            <p className="text-sm text-[#4A5D56]">
              {rows.length === 0 ? ts.emptyNone : ts.emptyNoMatch}
            </p>
            {search.trim() ? (
              <button
                type="button"
                onClick={() => onOpenAddSupplier(search.trim())}
                className="min-h-[46px] px-5 rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)]"
              >
                {ts.addFromSearchBtn(search.trim())}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAddSupplier()}
                className="min-h-[46px] px-5 rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)]"
              >
                {ts.addNewBtn}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#EBF0EE]">
            {filteredRows.map(({ supplier, summary }, rowIdx) => {
              const avatar = getAvatarColor(supplier.name + supplier.id);
              const initial = getCustomerInitial(supplier.name);
              const isPayable = summary.balance > 0;
              const isAdvance = summary.balance < 0;

              return (
                <button
                  key={supplier.id}
                  ref={setRowRef(rowIdx)}
                  type="button"
                  onClick={() => onOpenSupplierLedger(supplier.id)}
                  onKeyDown={onRowKeyDown(rowIdx)}
                  className="w-full min-h-[68px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F7F9F8] active:bg-[#EFF4F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)] focus-visible:bg-[#F0F6F3] transition text-start"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className="w-11 h-11 rounded-full font-bold text-base flex items-center justify-center shrink-0"
                      style={{ backgroundColor: avatar.bg, color: avatar.text }}
                    >
                      {initial}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#0F1F1A] text-base truncate">
                        <bdi className="bidi-plain">{supplier.name}</bdi>
                      </p>
                      <p className="text-xs text-[#4A5D56] truncate mt-0.5">
                        {summary.lastActivityDate ? (
                          `${t.customers.lastActivityPrefix} ${formatDate(summary.lastActivityDate, lang)}`
                        ) : supplier.address ? (
                          <bdi className="bidi-plain">{supplier.address}</bdi>
                        ) : (
                          t.customers.noActivityYet
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <p
                      className={`text-base font-bold font-num ${
                        isPayable
                          ? 'text-[#B45309]'
                          : isAdvance
                            ? 'text-[#0B6B4F]'
                            : 'text-[#64748B]'
                      }`}
                      dir="ltr"
                    >
                      {formatPKR(Math.abs(summary.balance))}
                    </p>
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      {isPayable
                        ? ts.youWillPay
                        : isAdvance
                          ? ts.advanceLabel
                          : ts.settledLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Add Supplier Button on Mobile (hidden while supplier list is empty) */}
      {hasSuppliers && (
        <button
          type="button"
          onClick={() => onOpenAddSupplier()}
          className="no-print sm:hidden fixed end-4 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] z-30 min-h-[52px] px-5 rounded-full bg-[var(--theme-primary)] text-white font-bold text-sm shadow-lg flex items-center gap-2 active:scale-[0.98] transition"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>{ts.addNewBtn}</span>
        </button>
      )}

      {/* Printable Suppliers Payable List PDF */}
      <div className="hidden print-only print-ledger-only p-6 bg-white text-black">
        <div className="flex items-start justify-between border-b-2 border-black pb-4 mb-5">
          <div>
            <h1 className="text-2xl font-bold">
              <bdi className="bidi-plain">{business.name}</bdi>
            </h1>
            <p className="text-sm mt-0.5">{ts.pdfListTitle}</p>
            {(business.phone || business.address) && (
              <p className="text-xs text-slate-600 mt-1">
                {[business.phone, business.address].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <div className="text-end">
            <p className="text-xs">{formatDate(today, lang)}</p>
            <p className="text-xs font-semibold mt-1">{ts.totalPayableLabel}</p>
            <p className="text-xl font-bold font-num" dir="ltr">
              {formatPKR(totals.totalPayable)}
            </p>
          </div>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-800 bg-slate-100">
              <th className="py-2 px-2 text-start">{ts.pdfColSupplier}</th>
              <th className="py-2 px-2 text-start">{ts.pdfColPhone}</th>
              <th className="py-2 px-2 text-end">{ts.pdfColPurchased}</th>
              <th className="py-2 px-2 text-end">{ts.pdfColPayable}</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map(({ supplier, summary }) => (
              <tr key={supplier.id} className="border-b border-slate-200">
                <td className="py-2 px-2 font-semibold">
                  <bdi className="bidi-plain">{supplier.name}</bdi>
                </td>
                <td className="py-2 px-2 font-num" dir="ltr">
                  {supplier.phone || t.noneDash}
                </td>
                <td className="py-2 px-2 text-end font-num" dir="ltr">
                  {formatPKR(summary.totalPurchased)}
                </td>
                <td className="py-2 px-2 text-end font-bold font-num" dir="ltr">
                  {formatPKR(summary.payable)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
