import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Package,
  PackagePlus,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { useListArrowNavigation } from '../hooks/useListArrowNavigation';
import { getTranslations } from '../i18n/translations';
import type { Business, Language, LedgerEntry, StockItem, SupplierEntry } from '../types/models';
import { formatPKR, normalizeSearchText } from '../utils/formatters';
import {
  buildAvailableQtyMap,
  computeStockItemValue,
  formatStockQty,
  getStockQuantityLevel,
} from '../utils/stock';

interface StockScreenProps {
  lang: Language;
  business: Business;
  stockItems: StockItem[];
  ledgerEntries?: LedgerEntry[];
  supplierEntries?: SupplierEntry[];
  focusSearchTrigger?: number;
  hasOpenDialog?: boolean;
  onOpenAddItem: () => void;
  onOpenEditItem: (item: StockItem) => void;
}

type StockTab = 'all' | 'low';

export const StockScreen: React.FC<StockScreenProps> = ({
  lang,
  business: _business,
  stockItems,
  ledgerEntries = [],
  supplierEntries = [],
  focusSearchTrigger = 0,
  hasOpenDialog = false,
  onOpenAddItem,
  onOpenEditItem,
}) => {
  const t = getTranslations(lang);
  const ts = t.stock;

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<StockTab>('all');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusSearchTrigger > 0) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [focusSearchTrigger]);

  // Active (non-deleted) items for this business
  const activeItems = useMemo(() => {
    return stockItems.filter((item) => !item.deletedAt);
  }, [stockItems]);

  // Precomputed available quantities (base openingQty + linked purchases - linked sales)
  const availableQtyMap = useMemo(() => {
    return buildAvailableQtyMap(activeItems, ledgerEntries, { supplierEntries });
  }, [activeItems, ledgerEntries, supplierEntries]);

  // Aggregated totals using available quantity
  const { totalItemsCount, totalValue, lowStockCount } = useMemo(() => {
    const totalItemsCount = activeItems.length;
    let totalValue = 0;
    let lowCount = 0;

    for (const item of activeItems) {
      const availQty = availableQtyMap.get(item.id) ?? 0;
      totalValue += computeStockItemValue(item, undefined, availQty);
      const level = getStockQuantityLevel(item, undefined, availQty);
      if (level === 'low' || level === 'out') {
        lowCount += 1;
      }
    }

    return {
      totalItemsCount,
      totalValue,
      lowStockCount: lowCount,
    };
  }, [activeItems, availableQtyMap]);

  // Filtered rows
  const filteredItems = useMemo(() => {
    const q = normalizeSearchText(search);

    return activeItems.filter((item) => {
      // Low stock tab filter based on available quantity
      if (activeTab === 'low') {
        const availQty = availableQtyMap.get(item.id) ?? 0;
        const level = getStockQuantityLevel(item, undefined, availQty);
        if (level === 'normal') return false;
      }

      // Search query filter
      if (!q) return true;
      const matchName = normalizeSearchText(item.name).includes(q);
      const matchCompany = item.company
        ? normalizeSearchText(item.company).includes(q)
        : false;
      const matchCategory = item.category
        ? normalizeSearchText(item.category).includes(q)
        : false;

      return matchName || matchCompany || matchCategory;
    });
  }, [activeItems, activeTab, search, availableQtyMap]);

  // Keyboard arrow navigation
  const { setRowRef, onSearchKeyDown, onRowKeyDown } = useListArrowNavigation({
    itemCount: filteredItems.length,
    searchInputRef,
    allowGlobalKeys: true,
    blocked: hasOpenDialog,
  });

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
      {/* Top Header / Stats Overview */}
      <div className="bg-white border-b border-[#E2E8F0] px-4 py-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] flex items-center gap-2">
              <Boxes className="w-6 h-6 text-[var(--theme-primary)]" />
              <span>{ts.title}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              {ts.totalItems(totalItemsCount)}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAddItem}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] shadow-sm transition active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>{ts.addItemBtn}</span>
          </button>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
          {/* Total Stock Value */}
          <div className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl bg-gradient-to-br from-[#F0FDF4] to-[#DCFCE7] border border-[#BBF7D0]">
            <span className="text-xs font-semibold text-[#166534] block">
              {ts.totalStockValue}
            </span>
            <span className="text-lg sm:text-xl font-bold text-[#14532D] font-num mt-1 block">
              {formatPKR(totalValue)}
            </span>
          </div>

          {/* Total Items */}
          <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <span className="text-xs font-semibold text-[#64748B] block">
              {ts.tabAll}
            </span>
            <span className="text-lg sm:text-xl font-bold text-[#0F172A] font-num mt-1 block">
              {totalItemsCount}
            </span>
          </div>

          {/* Low Stock Items */}
          <div
            className={`p-3.5 rounded-2xl border transition ${
              lowStockCount > 0
                ? 'bg-[#FFFBEB] border-[#FDE68A]'
                : 'bg-[#F8FAFC] border-[#E2E8F0]'
            }`}
          >
            <span
              className={`text-xs font-semibold block ${
                lowStockCount > 0 ? 'text-[#92400E]' : 'text-[#64748B]'
              }`}
            >
              {ts.tabLowStock}
            </span>
            <span
              className={`text-lg sm:text-xl font-bold font-num mt-1 block ${
                lowStockCount > 0 ? 'text-[#B45309]' : 'text-[#0F172A]'
              }`}
            >
              {lowStockCount}
            </span>
          </div>
        </div>
      </div>

      {/* Search Bar & Tabs */}
      <div className="px-4 py-3 sm:px-6 bg-white border-b border-[#E2E8F0] space-y-3">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3.5 text-[#94A3B8] pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder={ts.searchPlaceholder}
            className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] pl-10 pr-10 text-sm sm:text-base text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[var(--theme-primary)] focus:ring-1 focus:ring-[var(--theme-primary)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t.close}
              className="absolute top-1/2 -translate-y-1/2 right-2.5 p-1 text-[#94A3B8] hover:text-[#475569] rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tabs: All vs Low Stock */}
        <div className="flex items-center gap-2 border-b border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`pb-2.5 px-3 text-sm font-bold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'all'
                ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <span>{ts.tabAll}</span>
            <span className="text-xs px-1.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] font-semibold">
              {totalItemsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('low')}
            className={`pb-2.5 px-3 text-sm font-bold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'low'
                ? 'border-amber-500 text-amber-700'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <span>{ts.tabLowStock}</span>
            {lowStockCount > 0 && (
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                {lowStockCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Stock Item List Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-2.5">
        {/* Empty state: No items in business */}
        {activeItems.length === 0 && (
          <div className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-[#E2E8F0] shadow-sm max-w-lg mx-auto my-6">
            <div className="w-16 h-16 rounded-2xl bg-[var(--theme-primary-light)] text-[var(--theme-primary)] flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-[#0F172A]">
              {ts.emptyStockTitle}
            </h3>
            <p className="text-sm text-[#64748B] mt-1.5 leading-relaxed">
              {ts.emptyStockBody}
            </p>
            <button
              type="button"
              onClick={onOpenAddItem}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] shadow-sm transition"
            >
              <PackagePlus className="w-4 h-4" />
              <span>{ts.addItemBtn}</span>
            </button>
          </div>
        )}

        {/* Empty state: Low stock tab selected but everything well stocked */}
        {activeItems.length > 0 && activeTab === 'low' && filteredItems.length === 0 && !search && (
          <div className="p-8 text-center bg-white rounded-2xl border border-emerald-100 shadow-sm max-w-md mx-auto my-8">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#0F172A]">
              {ts.emptyLowStockTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">
              {ts.emptyLowStockBody}
            </p>
          </div>
        )}

        {/* Empty state: Search query yielded no results */}
        {activeItems.length > 0 && filteredItems.length === 0 && search && (
          <div className="p-8 text-center bg-white rounded-2xl border border-[#E2E8F0] shadow-sm max-w-md mx-auto my-8">
            <Search className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#334155]">
              {ts.noSearchResults(search)}
            </p>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="mt-3 text-xs font-bold text-[var(--theme-primary)] hover:underline"
            >
              {t.close}
            </button>
          </div>
        )}

        {/* List of Stock Item Cards */}
        {filteredItems.map((item, index) => {
          const qty = availableQtyMap.get(item.id) ?? 0;
          const level = getStockQuantityLevel(item, undefined, qty);
          const itemVal = computeStockItemValue(item, undefined, qty);
          const unitLabel = item.unit ? (ts.units?.[item.unit] || item.unit) : '';

          // Status badge config
          let statusBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          let statusText = ts.statusNormal;
          if (level === 'out') {
            statusBadgeClass = 'bg-red-50 text-red-700 border-red-200';
            statusText = ts.statusOut;
          } else if (level === 'low') {
            statusBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
            statusText = ts.statusLow;
          }

          return (
            <button
              key={item.id}
              ref={setRowRef(index)}
              type="button"
              onClick={() => onOpenEditItem(item)}
              onKeyDown={onRowKeyDown(index)}
              className="w-full p-4 rounded-2xl bg-white border text-left transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs hover:border-[var(--theme-primary)] hover:shadow-md border-[#E2E8F0] focus:outline-none focus:border-[var(--theme-primary)] focus:ring-2 focus:ring-[var(--theme-primary)]/20"
            >
              {/* Item Info Left Side */}
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    level === 'out'
                      ? 'bg-red-100 text-red-600'
                      : level === 'low'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {level === 'out' ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : level === 'low' ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <Package className="w-5 h-5" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-bold text-[#0F172A] truncate">
                      {item.name}
                    </h4>

                    {/* Quantity Level Badge */}
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusBadgeClass}`}
                    >
                      {statusText}
                    </span>
                  </div>

                  {/* Company & Size & Category subline */}
                  <div className="flex items-center gap-2 mt-1 flex-wrap text-xs text-[#64748B]">
                    {item.company && (
                      <span className="font-medium text-[#475569]">
                        {item.company}
                      </span>
                    )}

                    {item.company && item.size && <span>•</span>}

                    {item.size && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#F1F5F9] font-medium text-[#334155]">
                        {item.size}
                      </span>
                    )}

                    {item.category && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-[#64748B]">
                          <Tag className="w-3 h-3 text-[#94A3B8]" />
                          {item.category}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Pricing info */}
                  <div className="flex items-center gap-3 mt-2 text-xs font-num">
                    {typeof item.purchasePrice === 'number' && (
                      <span className="text-[#64748B]">
                        {ts.purchasePriceLabel}:{' '}
                        <strong className="text-[#334155]">
                          {formatPKR(item.purchasePrice)}
                        </strong>
                      </span>
                    )}
                    {typeof item.salePrice === 'number' && (
                      <span className="text-[#64748B]">
                        {ts.salePriceLabel}:{' '}
                        <strong className="text-[var(--theme-primary-dark)] font-bold">
                          {formatPKR(item.salePrice)}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quantity & Stock Value Right Side */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[#F1F5F9] shrink-0">
                {/* Quantity with unit */}
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-xl font-extrabold font-num ${
                      level === 'out'
                        ? 'text-red-600'
                        : level === 'low'
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatStockQty(qty)}
                  </span>
                  {unitLabel && (
                    <span className="text-xs font-semibold text-[#64748B]">
                      {unitLabel}
                    </span>
                  )}
                </div>

                {/* Stock Value */}
                {itemVal > 0 && (
                  <span className="text-xs font-semibold text-[#64748B] font-num mt-0.5">
                    {formatPKR(itemVal)}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
