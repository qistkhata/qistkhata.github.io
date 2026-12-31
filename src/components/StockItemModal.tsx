import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, Trash2, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Language, LedgerEntry, StockItem, SupplierEntry } from '../types/models';
import { generateId } from '../utils/formatters';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import {
  PRESET_UNITS,
  computeOpeningQtyForDesiredAvailable,
  computeStockItemPurchasedQty,
  computeStockItemQty,
  computeStockItemSoldQty,
  findDuplicateStockItem,
  formatStockQty,
} from '../utils/stock';
import { ConfirmModal } from './ConfirmModal';
import { DiscardChangesModal } from './DiscardChangesModal';

interface StockItemModalProps {
  open: boolean;
  lang: Language;
  businessId: string;
  stockItems: StockItem[];
  ledgerEntries?: LedgerEntry[];
  supplierEntries?: SupplierEntry[];
  editingItem: StockItem | null;
  onSave: (item: StockItem, isNew: boolean) => Promise<void>;
  onDelete?: (itemId: string) => Promise<void>;
  onClose: () => void;
}

export const StockItemModal: React.FC<StockItemModalProps> = ({
  open,
  lang,
  businessId,
  stockItems,
  ledgerEntries = [],
  supplierEntries = [],
  editingItem,
  onSave,
  onDelete,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ts = t.stock;

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const [name, setName] = useState('');
  const [openingQty, setOpeningQty] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [isCustomUnit, setIsCustomUnit] = useState(false);
  const [customUnit, setCustomUnit] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [lowStockLimit, setLowStockLimit] = useState('5');

  // Collapsed "More details" section (Company, Category, Size/Pack)
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [company, setCompany] = useState('');
  const [category, setCategory] = useState('');
  const [size, setSize] = useState('');

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Dynamic visualViewport tracking for mobile virtual keyboard
  const [viewportBox, setViewportBox] = useState<{ height: number; offsetTop: number } | null>(null);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Extract unique used categories for this business
  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of stockItems) {
      if (!item.deletedAt && item.category?.trim()) {
        set.add(item.category.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [stockItems]);

  useEffect(() => {
    if (!open) {
      setDiscardOpen(false);
      setConfirmDeleteOpen(false);
      return;
    }

    if (editingItem) {
      setName(editingItem.name || '');
      setCompany(editingItem.company || '');
      setCategory(editingItem.category || '');
      setSize(editingItem.size || '');

      const isPreset = PRESET_UNITS.some((p) => p.id === editingItem.unit);
      if (editingItem.unit && !isPreset) {
        setIsCustomUnit(true);
        setCustomUnit(editingItem.unit);
        setUnit('custom');
      } else {
        setIsCustomUnit(false);
        setCustomUnit('');
        setUnit(editingItem.unit || 'pcs');
      }

      const availQty = computeStockItemQty(editingItem, ledgerEntries, {
        supplierEntries,
      });
      setOpeningQty(String(availQty));
      setPurchasePrice(
        typeof editingItem.purchasePrice === 'number' && Number.isFinite(editingItem.purchasePrice)
          ? String(editingItem.purchasePrice)
          : ''
      );
      setSalePrice(
        typeof editingItem.salePrice === 'number' && Number.isFinite(editingItem.salePrice)
          ? String(editingItem.salePrice)
          : ''
      );
      setLowStockLimit(
        typeof editingItem.lowStockLimit === 'number' && Number.isFinite(editingItem.lowStockLimit)
          ? String(editingItem.lowStockLimit)
          : '5'
      );

      // Auto-expand more details if any of those fields were populated
      setShowMoreDetails(Boolean(editingItem.company || editingItem.category || editingItem.size));
    } else {
      setName('');
      setOpeningQty('');
      setUnit('pcs');
      setIsCustomUnit(false);
      setCustomUnit('');
      setPurchasePrice('');
      setSalePrice('');
      setLowStockLimit('5');
      setCompany('');
      setCategory('');
      setSize('');
      setShowMoreDetails(false);
    }
    setError('');
    setDiscardOpen(false);
    setConfirmDeleteOpen(false);
  }, [open, editingItem, ledgerEntries, supplierEntries]);

  // Sold & purchased qty across linked non-deleted customer bills & supplier purchases
  const editingSoldQty = useMemo(() => {
    if (!editingItem) return 0;
    return computeStockItemSoldQty(editingItem.id, ledgerEntries, {
      businessId: editingItem.businessId,
    });
  }, [editingItem, ledgerEntries]);

  const editingPurchasedQty = useMemo(() => {
    if (!editingItem) return 0;
    return computeStockItemPurchasedQty(editingItem.id, supplierEntries, {
      businessId: editingItem.businessId,
    });
  }, [editingItem, supplierEntries]);

  // visualViewport listener for keyboard handling
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) {
      setViewportBox(null);
      setIsKeyboardOpen(false);
      return;
    }

    const handleViewportChange = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      setViewportBox({ height: vv.height, offsetTop: vv.offsetTop });
      const isShrunk = window.innerHeight - vv.height > 100 || vv.height < 420;
      setIsKeyboardOpen(isShrunk);
    };

    handleViewportChange();
    window.visualViewport.addEventListener('resize', handleViewportChange);
    window.visualViewport.addEventListener('scroll', handleViewportChange);

    return () => {
      window.visualViewport?.removeEventListener('resize', handleViewportChange);
      window.visualViewport?.removeEventListener('scroll', handleViewportChange);
    };
  }, [open]);

  // Check duplicate warning (same name + company + size)
  const duplicateItem = useMemo(() => {
    if (!name.trim()) return null;
    return findDuplicateStockItem(stockItems, {
      id: editingItem?.id,
      name,
      company,
      size,
    });
  }, [stockItems, editingItem, name, company, size]);

  // Dirty detection
  const isDirty = useMemo(() => {
    if (!open) return false;
    if (editingItem) {
      const origAvailQty = String(
        computeStockItemQty(editingItem, ledgerEntries, {
          soldQtyOverride: editingSoldQty,
          purchasedQtyOverride: editingPurchasedQty,
        })
      );
      const origPP =
        typeof editingItem.purchasePrice === 'number' ? String(editingItem.purchasePrice) : '';
      const origSP =
        typeof editingItem.salePrice === 'number' ? String(editingItem.salePrice) : '';
      const origLimit =
        typeof editingItem.lowStockLimit === 'number' ? String(editingItem.lowStockLimit) : '5';

      const effectiveUnit = isCustomUnit ? customUnit.trim() : unit;
      return (
        name !== (editingItem.name || '') ||
        company !== (editingItem.company || '') ||
        category !== (editingItem.category || '') ||
        size !== (editingItem.size || '') ||
        effectiveUnit !== (editingItem.unit || 'pcs') ||
        openingQty !== origAvailQty ||
        purchasePrice !== origPP ||
        salePrice !== origSP ||
        lowStockLimit !== origLimit
      );
    }
    return Boolean(
      name.trim() ||
        company.trim() ||
        category.trim() ||
        size.trim() ||
        (isCustomUnit && customUnit.trim()) ||
        openingQty.trim() ||
        purchasePrice.trim() ||
        salePrice.trim() ||
        (lowStockLimit && lowStockLimit !== '5')
    );
  }, [
    open,
    editingItem,
    editingSoldQty,
    editingPurchasedQty,
    ledgerEntries,
    supplierEntries,
    name,
    company,
    category,
    size,
    unit,
    isCustomUnit,
    customUnit,
    openingQty,
    purchasePrice,
    salePrice,
    lowStockLimit,
  ]);

  const requestClose = () => {
    if (saving || deleting) return;
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  useBackHandler(open, BACK_PRIORITY.DIALOG, requestClose);

  // ALL HOOKS ARE ABOVE THIS RETURN
  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(ts.errNameRequired);
      // Scroll to name field and focus it immediately
      if (formRef.current) {
        formRef.current.scrollTop = 0;
      }
      nameInputRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      nameInputRef.current?.focus({ preventScroll: true });
      return;
    }

    const effectiveUnit = isCustomUnit ? customUnit.trim() : unit.trim();
    const parsedQty = openingQty.trim() !== '' ? parseFloat(openingQty) : 0;
    const cleanDesiredQty = Number.isFinite(parsedQty) ? parsedQty : 0;
    const storedOpeningQty = editingItem
      ? computeOpeningQtyForDesiredAvailable(
          cleanDesiredQty,
          editingItem.id,
          ledgerEntries,
          editingItem.businessId,
          supplierEntries
        )
      : cleanDesiredQty;
    const parsedPurchase = purchasePrice.trim() !== '' ? parseFloat(purchasePrice) : undefined;
    const parsedSale = salePrice.trim() !== '' ? parseFloat(salePrice) : undefined;
    const parsedLimit = lowStockLimit.trim() !== '' ? parseFloat(lowStockLimit) : 5;

    const now = new Date().toISOString();
    const item: StockItem = {
      id: editingItem ? editingItem.id : generateId('stk'),
      businessId: editingItem ? editingItem.businessId : businessId,
      name: trimmedName,
      company: company.trim() || undefined,
      category: category.trim() || undefined,
      unit: effectiveUnit || undefined,
      size: size.trim() || undefined,
      openingQty: storedOpeningQty,
      purchasePrice:
        typeof parsedPurchase === 'number' && Number.isFinite(parsedPurchase)
          ? parsedPurchase
          : undefined,
      salePrice:
        typeof parsedSale === 'number' && Number.isFinite(parsedSale)
          ? parsedSale
          : undefined,
      lowStockLimit: Number.isFinite(parsedLimit) ? Math.max(0, parsedLimit) : 5,
      createdAt: editingItem ? editingItem.createdAt : now,
      updatedAt: now,
      deletedAt: editingItem?.deletedAt ?? null,
      restoredAt: editingItem?.restoredAt ?? null,
    };

    setSaving(true);
    try {
      await onSave(item, !editingItem);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!editingItem || !onDelete) return;
    setDeleting(true);
    try {
      await onDelete(editingItem.id);
      setConfirmDeleteOpen(false);
      onClose();
    } catch (err) {
      setConfirmDeleteOpen(false);
      setError(err instanceof Error ? err.message : 'Failed to delete item');
    } finally {
      setDeleting(false);
    }
  };

  const handleInputFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (isKeyboardOpen) {
      setTimeout(() => {
        e.target.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      }, 60);
    }
  };

  return (
    <div
      style={
        viewportBox
          ? {
              top: `${viewportBox.offsetTop}px`,
              height: `${viewportBox.height}px`,
              bottom: 'auto',
            }
          : undefined
      }
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-3"
    >
      <div
        role="dialog"
        aria-modal="true"
        style={
          viewportBox
            ? {
                maxHeight: `${viewportBox.height}px`,
                height: isKeyboardOpen ? `${viewportBox.height}px` : undefined,
              }
            : undefined
        }
        className="w-full sm:max-w-md max-h-[96dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-2xl overflow-hidden"
      >
        {/* Mobile pull indicator (hidden when keyboard is open to save vertical space) */}
        {!isKeyboardOpen && (
          <div className="w-8 h-1 bg-[#CBD5E1] rounded-full mx-auto mt-2 sm:hidden shrink-0" />
        )}

        {/* Modal Header - shrinks when keyboard is open */}
        <div
          className={`border-b border-[#EBF0EE] flex items-center justify-between gap-2 shrink-0 ${
            isKeyboardOpen ? 'px-3 py-1' : 'px-4 py-2.5 sm:py-3'
          }`}
        >
          <h2
            className={`font-bold text-[#0F1F1A] truncate ${
              isKeyboardOpen ? 'text-sm' : 'text-base sm:text-lg'
            }`}
          >
            {editingItem ? ts.editItemTitle : ts.addItemTitle}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t.close}
            className={`${
              isKeyboardOpen ? 'min-h-[28px] min-w-[28px]' : 'min-h-[32px] min-w-[32px]'
            } flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3] transition`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Scrollable Form Body - Compact & responsive */}
        <form
          ref={formRef}
          noValidate
          id="stock-item-form"
          onSubmit={handleSubmit}
          className={`flex-1 overflow-y-auto space-y-2.5 ${
            isKeyboardOpen ? 'p-3' : 'p-3.5 sm:p-4'
          }`}
        >
          {/* Non-blocking duplicate warning */}
          {duplicateItem && (
            <div
              role="alert"
              className="flex items-start gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{ts.duplicateWarning}</p>
                <p className="text-[11px] text-amber-700/80 mt-0.5 truncate">
                  ({duplicateItem.name}
                  {duplicateItem.company ? ` • ${duplicateItem.company}` : ''}
                  {duplicateItem.size ? ` • ${duplicateItem.size}` : ''})
                </p>
              </div>
            </div>
          )}

          {/* 1. Item Name (Required) - Error shown right next to label */}
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-1">
              <label htmlFor="stock-item-name" className="text-xs font-bold text-[#0F1F1A] shrink-0">
                {ts.nameLabel}
              </label>
              {error && (
                <span className="text-[11px] font-bold text-[#B91C1C] text-end" role="alert">
                  {error}
                </span>
              )}
            </div>
            <input
              ref={nameInputRef}
              id="stock-item-name"
              type="text"
              autoFocus
              value={name}
              onFocus={handleInputFocus}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={ts.namePlaceholder}
              className={`w-full min-h-[38px] rounded-lg border px-3 text-sm text-[#0F1F1A] focus:outline-none ${
                error
                  ? 'border-[#B91C1C] focus:border-[#B91C1C] focus:ring-1 focus:ring-[#B91C1C]'
                  : 'border-[#CBD5E1] focus:border-[var(--theme-primary)] focus:ring-1 focus:ring-[var(--theme-primary)]'
              }`}
            />
          </div>

          {/* 2. Quantity + Unit (ONE ROW) */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label htmlFor="stock-item-qty" className="block text-[11px] font-semibold text-[#4A5D56] truncate">
                  {ts.openingQtyLabel}
                </label>
                {editingItem && (editingSoldQty > 0 || editingPurchasedQty > 0) && (
                  <span className="text-[10px] font-semibold text-[#64748B] font-num shrink-0 truncate max-w-[110px]">
                    {[
                      editingPurchasedQty > 0
                        ? ts.purchasedQtyHint(formatStockQty(editingPurchasedQty))
                        : '',
                      editingSoldQty > 0
                        ? ts.soldQtyHint(formatStockQty(editingSoldQty))
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>
              <input
                id="stock-item-qty"
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={openingQty}
                onFocus={handleInputFocus}
                onChange={(e) => setOpeningQty(e.target.value)}
                placeholder="0"
                className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
              />
            </div>

            <div>
              <label htmlFor="stock-item-unit" className="block text-[11px] font-semibold text-[#4A5D56] mb-1">
                {ts.unitLabel}
              </label>
              <select
                id="stock-item-unit"
                value={isCustomUnit ? 'custom' : unit}
                onFocus={handleInputFocus}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setIsCustomUnit(true);
                  } else {
                    setIsCustomUnit(false);
                    setUnit(e.target.value);
                  }
                }}
                className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] px-2 text-sm bg-white text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
              >
                {PRESET_UNITS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {ts.units?.[p.id] || p.labelEn}
                  </option>
                ))}
                <option value="custom">+ {ts.customUnitLabel}</option>
              </select>
            </div>
          </div>

          {/* Custom Unit input if custom selected */}
          {isCustomUnit && (
            <div>
              <input
                type="text"
                autoFocus
                value={customUnit}
                onFocus={handleInputFocus}
                onChange={(e) => setCustomUnit(e.target.value)}
                placeholder={ts.customUnitPlaceholder}
                className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] px-2.5 text-xs sm:text-sm focus:outline-none focus:border-[var(--theme-primary)]"
              />
            </div>
          )}

          {/* 3. Purchase Price + Sale Price (ONE ROW) */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="stock-item-purchase-price" className="block text-[11px] font-semibold text-[#4A5D56] mb-1">
                {ts.purchasePriceLabel}
              </label>
              <input
                id="stock-item-purchase-price"
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={purchasePrice}
                onFocus={handleInputFocus}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="0"
                className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
              />
            </div>

            <div>
              <label htmlFor="stock-item-sale-price" className="block text-[11px] font-semibold text-[#4A5D56] mb-1">
                {ts.salePriceLabel}
              </label>
              <input
                id="stock-item-sale-price"
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={salePrice}
                onFocus={handleInputFocus}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0"
                className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
              />
            </div>
          </div>

          {/* 4. Low Stock Limit (Compact row with short helper) */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex-1 min-w-0">
              <label htmlFor="stock-item-low-limit" className="block text-[11px] font-semibold text-[#4A5D56]">
                {ts.lowStockLimitLabel}
              </label>
              <span className="text-[10px] text-[#64748B] block truncate">
                {ts.lowStockLimitHint}
              </span>
            </div>
            <input
              id="stock-item-low-limit"
              type="number"
              step="any"
              min="0"
              inputMode="decimal"
              value={lowStockLimit}
              onFocus={handleInputFocus}
              onChange={(e) => setLowStockLimit(e.target.value)}
              placeholder="5"
              className="w-20 min-h-[36px] rounded-lg border border-[#CBD5E1] px-2 text-sm font-num text-center focus:outline-none focus:border-[var(--theme-primary)] shrink-0"
            />
          </div>

          {/* 5. Collapsed "More details" section (Company, Category, Size/Pack) */}
          <div className="pt-1.5 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={() => setShowMoreDetails((prev) => !prev)}
              className="w-full py-1 flex items-center justify-between text-xs font-semibold text-[#4A5D56] hover:text-[#0F1F1A] transition"
            >
              <span className="flex items-center gap-1.5">
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    showMoreDetails ? 'rotate-180' : ''
                  }`}
                />
                <span>{showMoreDetails ? ts.lessDetails : ts.moreDetails}</span>
              </span>
              {(company || category || size) && !showMoreDetails && (
                <span className="text-[10px] text-[#059669] font-bold">
                  ✓ {[company, category, size].filter(Boolean).length}
                </span>
              )}
            </button>

            {showMoreDetails && (
              <div className="space-y-2 pt-1.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="stock-item-company" className="block text-[11px] font-semibold text-[#4A5D56] mb-1">
                      {ts.companyLabel}
                    </label>
                    <input
                      id="stock-item-company"
                      type="text"
                      value={company}
                      onFocus={handleInputFocus}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder={ts.companyPlaceholder}
                      className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] px-2.5 text-xs sm:text-sm text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="stock-item-size" className="block text-[11px] font-semibold text-[#4A5D56] mb-1">
                      {ts.sizeLabel}
                    </label>
                    <input
                      id="stock-item-size"
                      type="text"
                      value={size}
                      onFocus={handleInputFocus}
                      onChange={(e) => setSize(e.target.value)}
                      placeholder={ts.sizePlaceholder}
                      className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] px-2.5 text-xs sm:text-sm text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="stock-item-category" className="block text-[11px] font-semibold text-[#4A5D56] mb-1">
                    {ts.categoryLabel}
                  </label>
                  <input
                    id="stock-item-category"
                    type="text"
                    value={category}
                    onFocus={handleInputFocus}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder={ts.categoryPlaceholder}
                    className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] px-2.5 text-xs sm:text-sm text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                  {existingCategories.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1 max-h-16 overflow-y-auto py-0.5">
                      {existingCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`text-[11px] px-2 py-0.5 rounded-full border transition ${
                            category.trim().toLowerCase() === cat.toLowerCase()
                              ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)] font-bold'
                              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Modal Sticky Footer - Guaranteed reachable with keyboard open */}
        <div
          className={`border-t border-[#EBF0EE] bg-white flex items-center justify-between gap-2 shrink-0 ${
            isKeyboardOpen ? 'px-2.5 py-1.5' : 'p-3 pb-safe-modal'
          }`}
        >
          {editingItem && onDelete ? (
            <button
              type="button"
              disabled={saving || deleting}
              onClick={() => setConfirmDeleteOpen(true)}
              className={`${
                isKeyboardOpen ? 'min-h-[34px]' : 'min-h-[38px]'
              } px-2.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center gap-1 text-xs font-semibold transition disabled:opacity-50`}
              aria-label={t.delete}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.delete}</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || deleting}
              onClick={requestClose}
              className={`${
                isKeyboardOpen ? 'min-h-[34px]' : 'min-h-[38px]'
              } px-3.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F1F5F3] transition`}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              form="stock-item-form"
              disabled={saving || deleting}
              className={`${
                isKeyboardOpen ? 'min-h-[34px]' : 'min-h-[38px]'
              } px-5 rounded-lg bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] transition disabled:opacity-60 shadow-sm`}
            >
              {saving ? t.saving : t.save}
            </button>
          </div>
        </div>
      </div>

      {/* Discard changes confirmation */}
      <DiscardChangesModal
        lang={lang}
        open={discardOpen}
        onCancel={() => setDiscardOpen(false)}
        onDiscard={() => {
          setDiscardOpen(false);
          onClose();
        }}
      />

      {/* Delete item confirmation */}
      {editingItem && (
        <ConfirmModal
          lang={lang}
          open={confirmDeleteOpen}
          title={ts.deleteItemConfirmTitle}
          message={ts.deleteItemConfirmMessage(editingItem.name)}
          confirmLabel={t.delete}
          danger
          busy={deleting}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      )}
    </div>
  );
};
