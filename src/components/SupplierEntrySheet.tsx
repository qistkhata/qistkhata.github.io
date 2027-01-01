import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Package,
  StickyNote,
  X,
} from 'lucide-react';
import {
  scrollElementIntoVisibleArea,
  useHideableKeypad,
} from '../hooks/useHideableKeypad';
import { useIsKeyboardOpen, useVisualViewportFit } from '../hooks/useVisualViewportFit';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import { DEFAULT_WALLET_ACCOUNT_ID } from '../db/indexedDb';
import type {
  Business,
  EntryItem,
  Language,
  LedgerEntry,
  PaymentMethod,
  StockItem,
  Supplier,
  SupplierEntry,
  SupplierEntryType,
  WalletAccount,
} from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  hasCalcOperator,
} from '../utils/calcExpression';
import { markEnterActionHandled } from '../utils/keyboardEnter';
import {
  formatDate,
  formatDecimalNumber,
  formatExactPKR,
  formatPKR,
  generateId,
  getTodayISO,
  normalizeDecimal,
} from '../utils/formatters';
import { getValidDateBounds, isValidAppDateISO } from '../utils/localDate';
import { AddItemsSheet } from './AddItemsSheet';
import { CalcAmountBox } from './CalcAmountBox';
import { DigiCalculatorKeypad, type DigiKeypadKey } from './DigiCalculatorKeypad';
import { ItemsTotalMismatchModal } from './ItemsTotalMismatchModal';
import { WalletAccountSelectRow } from './WalletAccountSelectRow';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from './DiscardChangesModal';

interface SupplierEntrySheetProps {
  open: boolean;
  type: SupplierEntryType;
  lang: Language;
  business: Business;
  supplier: Supplier;
  currentPayable: number;
  walletLinkEnabled?: boolean;
  walletAccounts?: WalletAccount[];
  defaultWalletAccountId?: string;
  stockItems?: StockItem[];
  ledgerEntries?: LedgerEntry[];
  supplierEntries?: SupplierEntry[];
  editingEntry?: SupplierEntry | null;
  onSaveEntry: (
    entry: SupplierEntry,
    walletAccountId?: string | null,
    stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
    newStockItems?: StockItem[]
  ) => Promise<void>;
  onUpdateEntry?: (
    entry: SupplierEntry,
    stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
    newStockItems?: StockItem[]
  ) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa', 'bank'];

export const SupplierEntrySheet: React.FC<SupplierEntrySheetProps> = ({
  open,
  type,
  lang,
  business,
  supplier,
  currentPayable,
  walletLinkEnabled = false,
  walletAccounts = [],
  defaultWalletAccountId,
  stockItems = [],
  ledgerEntries = [],
  supplierEntries = [],
  editingEntry = null,
  onSaveEntry,
  onUpdateEntry,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ts = t.suppliers;
  const dir = getLanguageDir(lang);
  const isRtl = dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ChevronNextIcon = isRtl ? ChevronLeft : ChevronRight;
  const isPurchase = type === 'purchase';
  const accent: 'red' | 'green' = isPurchase ? 'red' : 'green';

  const isEditMode = Boolean(editingEntry);

  const [amountRaw, setAmountRaw] = useState('');
  const [items, setItems] = useState<EntryItem[]>([]);
  const [itemsSheetOpen, setItemsSheetOpen] = useState(false);
  const [pendingPriceUpdates, setPendingPriceUpdates] = useState<
    Record<string, { purchasePrice?: number; salePrice?: number }>
  >({});
  const [pendingNewStockItems, setPendingNewStockItems] = useState<StockItem[]>([]);
  const [note, setNote] = useState('');
  const [noteFocused, setNoteFocused] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [date, setDate] = useState(getTodayISO());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedWalletAccountId, setSelectedWalletAccountId] = useState<string | null>(
    defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID
  );
  const [mismatchModalOpen, setMismatchModalOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const {
    isCompactDevice,
    keypadOpen,
    effectiveKeypadOpen,
    keypadHeight,
    keypadPanelRef,
    setKeypadOpen,
    showKeypad,
    hideKeypad,
  } = useHideableKeypad(true);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const amountFieldRef = useRef<HTMLDivElement | null>(null);
  const lastSessionKeyRef = useRef<string | null>(null);
  const initialSnapshotRef = useRef<string>('');
  const replaceNextRef = useRef(true);

  useVisualViewportFit(open, dialogRef, undefined, scrollRef);
  const isKeyboardOpen = useIsKeyboardOpen(open && isCompactDevice);

  useEffect(() => {
    if (!open) {
      lastSessionKeyRef.current = null;
      return;
    }
    const sessionKey = `${supplier.id}:${type}:${editingEntry?.id ?? 'new'}`;
    if (lastSessionKeyRef.current === sessionKey) return;
    lastSessionKeyRef.current = sessionKey;
    const initAmount = editingEntry ? String(normalizeDecimal(editingEntry.amount)) : '';
    const initItems = editingEntry?.items ? editingEntry.items.map((it) => ({ ...it })) : [];
    const initNote = editingEntry?.note || '';
    const initMethod: PaymentMethod = editingEntry?.method || 'cash';
    const initDate = editingEntry?.date || getTodayISO();
    setAmountRaw(initAmount);
    replaceNextRef.current = true;
    setKeypadOpen(true);
    setItems(initItems);
    setItemsSheetOpen(false);
    setPendingPriceUpdates({});
    setPendingNewStockItems([]);
    setNote(initNote);
    setNoteFocused(false);
    setMethod(initMethod);
    setDate(initDate);
    setShowDatePicker(false);
    setSelectedWalletAccountId(
      walletLinkEnabled ? defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID : null
    );
    setMismatchModalOpen(false);
    setDiscardOpen(false);
    setError('');
    initialSnapshotRef.current = JSON.stringify({
      amountRaw: initAmount,
      note: initNote,
      date: initDate,
      method: initMethod,
      items: initItems,
      pendingPriceUpdates: {},
    });
    if (
      sheetRef.current &&
      !sheetRef.current.contains(document.activeElement)
    ) {
      sheetRef.current.focus({ preventScroll: true });
    }
  }, [open, type, supplier, editingEntry, setKeypadOpen, walletLinkEnabled, defaultWalletAccountId]);

  // Lock background page scrolling while full-screen transaction view is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !isCompactDevice || !keypadOpen) return;
    const raf = window.requestAnimationFrame(() => {
      scrollElementIntoVisibleArea(
        scrollRef.current,
        amountFieldRef.current,
        keypadHeight,
        0,
        12
      );
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, isCompactDevice, keypadOpen, keypadHeight]);

  const isDirty = isEditMode
    ? open &&
      JSON.stringify({
        amountRaw,
        note,
        date,
        method,
        items,
        pendingPriceUpdates,
      }) !== initialSnapshotRef.current
    : open &&
      (amountRaw.trim() !== '' ||
        note.trim() !== '' ||
        items.length > 0 ||
        Object.keys(pendingPriceUpdates).length > 0);

  const requestClose = () => {
    if (saving) return;
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  const handleHeaderBack = () => {
    if (isCompactDevice && keypadOpen) {
      hideKeypad();
      return;
    }
    requestClose();
  };

  useBackHandler(open, BACK_PRIORITY.SHEET, requestClose);

  useBackHandler(
    open && isCompactDevice && keypadOpen,
    BACK_PRIORITY.KEYPAD,
    hideKeypad
  );

  const evalAmount = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? normalizeDecimal(Math.max(0, res.value)) : 0;
  };

  const evaluateInPlace = useCallback(() => {
    setAmountRaw((prev) => {
      if (!prev) return prev;
      const res = evaluateCalcExpression(prev);
      if (!res.valid || res.value === null) return prev;
      return formatEvaluatedFieldValue(res.value, 'decimal');
    });
  }, []);

  const handleKeypadPress = useCallback(
    (key: DigiKeypadKey) => {
      if (error) setError('');
      if (key === 'M+' || key === 'M-') return;
      if (key === '=' || key === 'ENTER') {
        evaluateInPlace();
        replaceNextRef.current = true;
        return;
      }
      const replaceNow = replaceNextRef.current;
      replaceNextRef.current = false;
      setAmountRaw((prev) => applyCalcKeyWithReplace(prev, key, replaceNow).value);
    },
    [error, evaluateInPlace]
  );

  if (!open) return null;

  const amount = evalAmount(amountRaw);
  const basePayable = editingEntry
    ? isPurchase
      ? currentPayable - editingEntry.amount
      : currentPayable + editingEntry.amount
    : currentPayable;
  const nextPayable = isPurchase ? basePayable + amount : basePayable - amount;

  const itemsTotal = normalizeDecimal(items.reduce((s, it) => s + it.total, 0));
  const hasItemsMismatch =
    items.length > 0 && itemsTotal > 0 && Math.abs(amount - itemsTotal) > 0.001;

  const handleSave = async (bypassMismatchWarning = false) => {
    if (savingRef.current || saving) return;
    setError('');
    const finalAmount = evalAmount(amountRaw);
    if (finalAmount <= 0) {
      setError(ts.errAmountRequired);
      return;
    }

    const effectiveDate = date || getTodayISO();
    const dateBounds = getValidDateBounds();
    if (!isValidAppDateISO(effectiveDate)) {
      setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      setShowDatePicker(true);
      return;
    }

    if (
      !bypassMismatchWarning &&
      items.length > 0 &&
      itemsTotal > 0 &&
      Math.abs(finalAmount - itemsTotal) > 0.001
    ) {
      setMismatchModalOpen(true);
      return;
    }

    const nowISO = new Date().toISOString();
    const priceUpdatesArr =
      isPurchase && Object.keys(pendingPriceUpdates).length > 0
        ? Object.entries(pendingPriceUpdates).map(([stockItemId, upd]) => ({
            stockItemId,
            ...(typeof upd.purchasePrice === 'number' ? { purchasePrice: upd.purchasePrice } : {}),
            ...(typeof upd.salePrice === 'number' ? { salePrice: upd.salePrice } : {}),
          }))
        : undefined;
    const referencedStockIds = new Set(
      items.map((it) => it.stockItemId).filter((id): id is string => Boolean(id))
    );
    const finalizedNewStockItems =
      isPurchase && pendingNewStockItems.length > 0
        ? pendingNewStockItems
            .filter((s) => referencedStockIds.has(s.id))
            .map((s) => ({ ...s, openingQty: 0, businessId: business.id }))
        : undefined;

    savingRef.current = true;
    markEnterActionHandled();
    setSaving(true);
    try {
      if (isEditMode && editingEntry && onUpdateEntry) {
        const updated: SupplierEntry = {
          ...editingEntry,
          amount: finalAmount,
          date: date || editingEntry.date,
          note: note.trim() || undefined,
          items: items.length > 0 ? items : undefined,
          method: isPurchase ? undefined : method,
          updatedAt: nowISO,
          deletedAt: editingEntry.deletedAt ?? null,
        };
        await onUpdateEntry(updated, priceUpdatesArr, finalizedNewStockItems);
      } else {
        const entry: SupplierEntry = {
          id: generateId(isPurchase ? 'sup_pur' : 'sup_pay'),
          businessId: business.id,
          supplierId: supplier.id,
          type,
          amount: finalAmount,
          date: date || getTodayISO(),
          note: note.trim() || undefined,
          items: items.length > 0 ? items : undefined,
          method: isPurchase ? undefined : method,
          createdAt: nowISO,
          updatedAt: nowISO,
          deletedAt: null,
        };
        await onSaveEntry(
          entry,
          !isPurchase && walletLinkEnabled ? selectedWalletAccountId : null,
          priceUpdatesArr,
          finalizedNewStockItems
        );
      }
      onClose();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleEnterSubmit = () => {
    if (savingRef.current || saving) return;
    if (amountRaw && hasCalcOperator(amountRaw)) {
      evaluateInPlace();
      replaceNextRef.current = true;
      return;
    }
    markEnterActionHandled();
    void handleSave(false);
  };

  const headerTitle = isEditMode
    ? `${ts.editEntryTitle} · ${supplier.name}`
    : isPurchase
      ? ts.purchaseHeaderLiveTitle(formatDecimalNumber(amount), supplier.name)
      : ts.paymentHeaderLiveTitle(formatDecimalNumber(amount), supplier.name);

  return (
    <div
      ref={dialogRef}
      dir={dir}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/40 flex justify-center lg:items-center lg:p-6"
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        className="relative w-full lg:max-w-4xl h-full lg:h-auto lg:max-h-[90%] lg:rounded-2xl flex flex-col bg-[#F7F9F8] overflow-hidden shadow-2xl outline-none"
      >
        {/* Solid Deep Red (#B91C1C) for Purchase / Deep Green (#15803D) for Payment Paid */}
        <header
          className={`shrink-0 pt-safe text-white shadow-sm ${
            isPurchase ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
          }`}
        >
          <div className="min-h-[54px] px-2.5 sm:px-4 flex items-center gap-2">
            <button
              type="button"
              onClick={handleHeaderBack}
              aria-label={t.back}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/15 active:bg-white/25 shrink-0 transition"
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <h2 className="flex-1 min-w-0 text-sm sm:text-base font-bold leading-snug truncate">
              <bdi className="bidi-plain">{headerTitle}</bdi>
            </h2>
          </div>
        </header>

        {/* Body: vertical stack on phone/tablet, side-by-side form + keypad on desktop (1024px+) */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Scrollable Input Cards Area */}
        <div
          ref={scrollRef}
          style={
            isCompactDevice
              ? { paddingBottom: keypadOpen ? keypadHeight + 20 : isKeyboardOpen ? 20 : 88 }
              : undefined
          }
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3 space-y-2.5"
        >
          {/* 1. Primary Large Amount Box */}
          <div ref={amountFieldRef}>
            <CalcAmountBox
              variant="primary"
              accent={accent}
              decimal
              label={ts.amountLabel}
              rawValue={amountRaw}
              active={!noteFocused && !showDatePicker}
              placeholder="0"
              onFocusField={() => {
                replaceNextRef.current = true;
                if (isCompactDevice) showKeypad();
              }}
              onClearField={() => {
                setAmountRaw('');
                replaceNextRef.current = false;
                if (isCompactDevice) showKeypad();
              }}
              clearAriaLabel={t.gaveSheet.clearAmountAria}
            />
          </div>

          {/* Quick Full Payable Pill for Supplier Payment */}
          {!isPurchase && currentPayable > 0 && (
            <button
              type="button"
              onClick={() => {
                setAmountRaw(String(Math.round(currentPayable)));
                replaceNextRef.current = true;
              }}
              className="min-h-[34px] px-3 rounded-full border border-[#86EFAC] bg-[#ECFDF5] text-xs font-bold text-[#15803D]"
            >
              {ts.totalPayableHeaderLabel}:{' '}
              <span className="font-num" dir="ltr">
                {formatPKR(currentPayable)}
              </span>
            </button>
          )}

          {/* 2a. Add Items > Row (optional line items sheet) */}
          <button
            type="button"
            onClick={() => setItemsSheetOpen(true)}
            className={`w-full min-h-[44px] rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-start transition ${
              items.length > 0
                ? isPurchase
                  ? 'border-[#B91C1C] bg-[#FEF2F2]/60 text-[#0F1F1A]'
                  : 'border-[#15803D] bg-[#ECFDF5]/60 text-[#0F1F1A]'
                : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Package
                className={`w-4 h-4 shrink-0 ${
                  items.length > 0
                    ? isPurchase
                      ? 'text-[#B91C1C]'
                      : 'text-[#15803D]'
                    : 'text-[#64748B]'
                }`}
              />
              <span className="text-sm font-semibold truncate">{t.itemsSheet.rowLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {items.length > 0 && (
                <span
                  className={`text-xs font-bold font-num ${
                    isPurchase ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {t.itemsSheet.rowSummary(
                    items.length,
                    formatExactPKR(itemsTotal)
                  )}
                </span>
              )}
              <ChevronNextIcon className="w-4 h-4 text-[#64748B]" />
            </div>
          </button>

          {hasItemsMismatch && (
            <div
              role="status"
              className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#B45309] flex items-start gap-2 leading-snug"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
              <span>
                {t.itemsSheet.mismatchInline(
                  formatExactPKR(amount),
                  formatExactPKR(itemsTotal)
                )}
              </span>
            </div>
          )}

          {/* 2b. Note Row (direct normal text keyboard) */}
          <div
            className={`flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 min-h-[44px] transition ${
              isPurchase ? 'focus-within:border-[#B91C1C]' : 'focus-within:border-[#15803D]'
            }`}
          >
            <StickyNote
              className={`w-4 h-4 shrink-0 ${
                note.trim()
                  ? isPurchase
                    ? 'text-[#B91C1C]'
                    : 'text-[#15803D]'
                  : 'text-[#64748B]'
              }`}
            />
            <input
              type="text"
              dir="auto"
              value={note}
              onFocus={() => {
                setNoteFocused(true);
                if (isCompactDevice) hideKeypad();
              }}
              onBlur={() => setNoteFocused(false)}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isPurchase ? ts.notePurchasePlaceholder : ts.notePaymentPlaceholder
              }
              aria-label={t.gaveSheet.noteRowLabel}
              className="bidi-plain flex-1 min-w-0 py-2 bg-transparent text-sm font-semibold text-[#0F1F1A] placeholder:text-[#64748B] focus:outline-none"
            />
            {note.trim() && (
              <button
                type="button"
                onClick={() => setNote('')}
                aria-label={t.close}
                className="w-7 h-7 rounded-lg text-[#64748B] hover:text-[#B91C1C] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* 3. Payment Method Chips (Payment Paid only) */}
          {!isPurchase && (
            <div className="grid grid-cols-4 gap-1.5">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`min-h-[38px] px-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition truncate ${
                    method === m
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                  }`}
                >
                  {t.paymentMethods[m]}
                </button>
              ))}
            </div>
          )}

          {/* 4. Compact Date Row */}
          <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-[#4A5D56]">
                <Calendar
                  className={`w-4 h-4 shrink-0 ${
                    isPurchase ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                />
                <span>{ts.dateLabel}:</span>
                <strong className="text-[#0F1F1A]">{formatDate(date, lang)}</strong>
              </div>
              <button
                type="button"
                onClick={() => setShowDatePicker((v) => !v)}
                className={`text-xs font-bold hover:underline py-0.5 ${
                  isPurchase ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {t.gotSheet.changeDateLink}
              </button>
            </div>

            {showDatePicker && (
              <input
                type="date"
                dir="ltr"
                min={getValidDateBounds().min}
                max={getValidDateBounds().max}
                value={date}
                onChange={(e) => {
                  setError('');
                  if (e.target.value) setDate(e.target.value);
                }}
                className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 text-base font-num"
              />
            )}
          </div>

          {/* 5. Optional Wallet Account Row (Supplier Payment only) */}
          {!isPurchase && walletLinkEnabled && (
            <WalletAccountSelectRow
              lang={lang}
              accounts={walletAccounts}
              selectedAccountId={selectedWalletAccountId}
              onChange={setSelectedWalletAccountId}
              onFocusSelect={() => {
                if (isCompactDevice) hideKeypad();
              }}
            />
          )}

          {/* Live Payable Preview */}
          {amount > 0 && (
            <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#4A5D56]">
                {nextPayable < 0 ? ts.advanceLabel : ts.totalPayableNowLabel}
              </span>
              <span
                className={`text-sm sm:text-base font-bold font-num ${
                  nextPayable > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
                dir="ltr"
              >
                {formatPKR(Math.abs(nextPayable))}
              </span>
            </div>
          )}

          {error && (
            <p
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-bold text-[#B91C1C]"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* On phones/tablets: Save button scrolls cleanly with form fields */}
          {isCompactDevice && (
            <div className="pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className={`w-full min-h-[48px] rounded-full text-white font-bold text-base shadow-sm active:scale-[0.99] transition disabled:opacity-60 ${
                  isPurchase
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {saving
                  ? t.saving
                  : isEditMode
                    ? t.save
                    : isPurchase
                      ? ts.savePurchaseBtn
                      : ts.savePaymentBtn}
              </button>
            </div>
          )}
        </div>

        {/* DESKTOP LAYOUT: Sticky SAVE Button directly above always-visible Keypad */}
        {!isCompactDevice && (
          <div className="shrink-0 flex flex-col lg:w-[380px] lg:border-s lg:border-[#DDE5E1] lg:bg-white lg:justify-end">
            <div className="shrink-0 bg-white border-t border-[#DDE5E1] lg:border-t-0 px-3 py-2 lg:p-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className={`w-full min-h-[46px] rounded-full text-white font-bold text-base shadow-sm active:scale-[0.99] transition disabled:opacity-60 ${
                  isPurchase
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {saving
                  ? t.saving
                  : isEditMode
                    ? t.save
                    : isPurchase
                      ? ts.savePurchaseBtn
                      : ts.savePaymentBtn}
              </button>
            </div>

            <DigiCalculatorKeypad
              accent={accent}
              desktopCompact
              hideKeypadLabel={t.calculator.hideKeypadBtn}
              showKeypadLabel={t.calculator.showKeypadBtn}
              activeRawValue={amountRaw}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              onRecallMemory={(valStr) => {
                replaceNextRef.current = true;
                setAmountRaw(valStr);
              }}
              enableKeyboard={!itemsSheetOpen && !mismatchModalOpen && !noteFocused && !showDatePicker && !discardOpen}
              backspaceAriaLabel={t.pin.backspaceLabel}
            />
          </div>
        )}
        </div>

        {/* PHONE / TABLET HIDEABLE KEYPAD PANEL */}
        {isCompactDevice && effectiveKeypadOpen && (
          <div
            ref={keypadPanelRef}
            className="absolute inset-x-0 bottom-0 z-30 bg-[#E6ECE9] shadow-[0_-6px_20px_rgba(15,31,26,0.14)]"
          >
            <div className="bg-white border-t border-[#CBD5E1] px-2">
              <button
                type="button"
                onClick={hideKeypad}
                className="w-full min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold text-[#334155] hover:text-[#0F1F1A] active:bg-[#F1F5F3] rounded-lg transition"
              >
                <ChevronDown className="w-4 h-4 shrink-0" />
                <span>{t.calculator.hideKeypadBtn}</span>
              </button>
            </div>
            <DigiCalculatorKeypad
              accent={accent}
              desktopCompact
              showDesktopToggle={false}
              activeRawValue={amountRaw}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              onRecallMemory={(valStr) => {
                replaceNextRef.current = true;
                setAmountRaw(valStr);
              }}
              enableKeyboard={!itemsSheetOpen && !mismatchModalOpen && !noteFocused && !showDatePicker && !discardOpen}
              backspaceAriaLabel={t.pin.backspaceLabel}
            />
          </div>
        )}

        {/* PHONE / TABLET FLOATING "SHOW KEYPAD" BUTTON WHEN HIDDEN */}
        {isCompactDevice && !effectiveKeypadOpen && (
          <>
            <DigiCalculatorKeypad
              hidden
              activeRawValue={amountRaw}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              enableKeyboard={!itemsSheetOpen && !mismatchModalOpen && !noteFocused && !showDatePicker && !discardOpen}
            />
            {!isKeyboardOpen && (
              <button
                type="button"
                onClick={showKeypad}
                className={`absolute bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 min-h-[44px] px-4 rounded-full active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg inline-flex items-center gap-2 transition whitespace-nowrap ${
                  isPurchase
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                <Calculator className="w-4 h-4 shrink-0" />
                <span>{t.calculator.showKeypadBtn}</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Add Items Sheet */}
      <AddItemsSheet
        open={itemsSheetOpen}
        lang={lang}
        accent={accent}
        mode={isPurchase ? 'purchase' : 'sale'}
        businessId={business.id}
        initialItems={items}
        initialNewStockItems={isPurchase ? pendingNewStockItems : []}
        stockItems={isPurchase ? stockItems : []}
        ledgerEntries={ledgerEntries}
        supplierEntries={supplierEntries}
        excludePurchaseEntryId={isEditMode ? editingEntry?.id : undefined}
        initialUpdatePriceStockIds={Object.entries(pendingPriceUpdates)
          .filter(([, upd]) => typeof upd.purchasePrice === 'number')
          .map(([id]) => id)}
        initialSalePriceUpdates={Object.fromEntries(
          Object.entries(pendingPriceUpdates)
            .filter(([, upd]) => typeof upd.salePrice === 'number' && upd.salePrice > 0)
            .map(([id, upd]) => [id, upd.salePrice as number])
        )}
        onSave={(nextItems, applyTotalAsAmount, stockPriceUpdates, nextNewStockItems) => {
          setItems(nextItems);
          if (isPurchase) {
            const nextMap: Record<string, { purchasePrice?: number; salePrice?: number }> = {};
            if (stockPriceUpdates && stockPriceUpdates.length > 0) {
              for (const upd of stockPriceUpdates) {
                const entry: { purchasePrice?: number; salePrice?: number } = {};
                if (typeof upd.purchasePrice === 'number') entry.purchasePrice = upd.purchasePrice;
                if (typeof upd.salePrice === 'number' && upd.salePrice > 0) entry.salePrice = upd.salePrice;
                if (entry.purchasePrice !== undefined || entry.salePrice !== undefined) {
                  nextMap[upd.stockItemId] = entry;
                }
              }
            }
            setPendingPriceUpdates(nextMap);
            setPendingNewStockItems(nextNewStockItems || []);
          }
          if (applyTotalAsAmount) {
            const sum = normalizeDecimal(nextItems.reduce((acc, it) => acc + it.total, 0));
            if (sum > 0) {
              setAmountRaw(String(sum));
              replaceNextRef.current = true;
            }
          }
          setItemsSheetOpen(false);
        }}
        onClose={() => setItemsSheetOpen(false)}
      />

      <ItemsTotalMismatchModal
        open={mismatchModalOpen}
        lang={lang}
        accent={accent}
        enteredAmount={amount}
        itemsTotal={itemsTotal}
        onUseItemsTotal={() => {
          setAmountRaw(String(itemsTotal));
          replaceNextRef.current = true;
          setMismatchModalOpen(false);
        }}
        onSaveAnyway={() => {
          setMismatchModalOpen(false);
          void handleSave(true);
        }}
        onCancel={() => setMismatchModalOpen(false)}
      />

      <DiscardChangesModal
        lang={lang}
        open={discardOpen}
        onCancel={() => setDiscardOpen(false)}
        onDiscard={() => {
          setDiscardOpen(false);
          onClose();
        }}
      />
    </div>
  );
};
