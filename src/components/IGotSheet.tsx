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
  Customer,
  EntryItem,
  Language,
  LedgerEntry,
  PaymentMethod,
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
  type BillSummaryParams,
  addMonthsISO,
  formatDate,
  formatDecimalNumber,
  formatExactPKR,
  formatNumber,
  formatPKR,
  formatReceiptNo,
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

interface IGotSheetProps {
  open: boolean;
  lang: Language;
  business: Business;
  customer: Customer;
  currentBalance: number;
  existingSalesCount: number;
  firstDueDate?: string;
  nonAdvancePaidInCycle: number;
  nextReceiptSeq: number;
  deviceId?: string;
  walletLinkEnabled?: boolean;
  walletAccounts?: WalletAccount[];
  defaultWalletAccountId?: string;
  onSaveEntries: (params: {
    entries: LedgerEntry[];
    updatedCustomer: Customer;
    receiptCountDelta: number;
    billSummary: BillSummaryParams;
    walletAccountId?: string | null;
  }) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa', 'bank'];

export const IGotSheet: React.FC<IGotSheetProps> = ({
  open,
  lang,
  business,
  customer,
  currentBalance,
  existingSalesCount,
  firstDueDate,
  nonAdvancePaidInCycle,
  nextReceiptSeq,
  deviceId,
  walletLinkEnabled = false,
  walletAccounts = [],
  defaultWalletAccountId,
  onSaveEntries,
  onClose,
}) => {
  const t = getTranslations(lang);
  const tg = t.gotSheet;
  const dir = getLanguageDir(lang);
  const isRtl = dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ChevronNextIcon = isRtl ? ChevronLeft : ChevronRight;

  const [amountRaw, setAmountRaw] = useState('');
  const [items, setItems] = useState<EntryItem[]>([]);
  const [itemsSheetOpen, setItemsSheetOpen] = useState(false);
  const [note, setNote] = useState('');
  const [noteFocused, setNoteFocused] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [date, setDate] = useState(() => getTodayISO());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedWalletAccountId, setSelectedWalletAccountId] = useState<string | null>(
    defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID
  );
  const [mismatchModalOpen, setMismatchModalOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const initialAmountRef = useRef('');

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
  const replaceNextRef = useRef(true);

  useVisualViewportFit(open, dialogRef, undefined, scrollRef);
  const isKeyboardOpen = useIsKeyboardOpen(open && isCompactDevice);

  useEffect(() => {
    if (!open) {
      lastSessionKeyRef.current = null;
      return;
    }
    const sessionKey = `${customer.id}`;
    if (lastSessionKeyRef.current === sessionKey) return;
    lastSessionKeyRef.current = sessionKey;
    const defaultAmt =
      customer.monthlyInstallment && customer.monthlyInstallment > 0 && currentBalance > 0
        ? Math.min(currentBalance, customer.monthlyInstallment)
        : 0;
    const initialAmt = defaultAmt > 0 ? String(Math.round(defaultAmt)) : '';
    initialAmountRef.current = initialAmt;
    setAmountRaw(initialAmt);
    replaceNextRef.current = true;
    setKeypadOpen(true);
    setItems([]);
    setItemsSheetOpen(false);
    setNote('');
    setNoteFocused(false);
    setMethod('cash');
    setDate(getTodayISO());
    setShowDatePicker(false);
    setSelectedWalletAccountId(
      walletLinkEnabled ? defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID : null
    );
    setMismatchModalOpen(false);
    setDiscardOpen(false);
    setError('');
    if (
      sheetRef.current &&
      !sheetRef.current.contains(document.activeElement)
    ) {
      sheetRef.current.focus({ preventScroll: true });
    }
  }, [open, customer, currentBalance, setKeypadOpen, walletLinkEnabled, defaultWalletAccountId]);

  // Lock background page scrolling while full-screen transaction view is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Ensure amount display stays cleanly above keypad when keypad opens on phones/tablets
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

  const isDirty =
    open &&
    (amountRaw !== initialAmountRef.current || note.trim() !== '' || items.length > 0);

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
  const balanceAfter = currentBalance - amount;

  const monthlyPlan = customer.monthlyInstallment || 0;
  const anchorFirstDue = firstDueDate || customer.firstDueDate || customer.nextDueDate;
  const prevPaidCount =
    monthlyPlan > 0 ? Math.floor(Math.max(0, nonAdvancePaidInCycle) / monthlyPlan) : 0;
  const nextPaidCount =
    monthlyPlan > 0
      ? Math.floor(Math.max(0, nonAdvancePaidInCycle + amount) / monthlyPlan)
      : 0;
  const prevDue = anchorFirstDue ? addMonthsISO(anchorFirstDue, prevPaidCount) : undefined;

  const computedNextDueDate =
    balanceAfter <= 0
      ? undefined
      : anchorFirstDue
        ? addMonthsISO(anchorFirstDue, nextPaidCount)
        : undefined;

  const shouldAdvanceDueDate = Boolean(
    balanceAfter > 0 && computedNextDueDate && computedNextDueDate !== prevDue
  );

  const itemsTotal = normalizeDecimal(items.reduce((s, it) => s + it.total, 0));
  const hasItemsMismatch =
    items.length > 0 && itemsTotal > 0 && Math.abs(amount - itemsTotal) > 0.001;

  const handleSave = async (bypassMismatchWarning = false) => {
    if (savingRef.current || saving) return;
    setError('');
    const finalAmount = evalAmount(amountRaw);
    if (finalAmount <= 0) {
      setError(tg.errAmountRequired);
      return;
    }

    const dateBounds = getValidDateBounds();
    if (!isValidAppDateISO(date)) {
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

    const finalBalanceAfter = currentBalance - finalAmount;
    const finalNextPaidCount =
      monthlyPlan > 0
        ? Math.floor(Math.max(0, nonAdvancePaidInCycle + finalAmount) / monthlyPlan)
        : 0;
    const finalNextDueDate =
      finalBalanceAfter <= 0
        ? undefined
        : anchorFirstDue
          ? addMonthsISO(anchorFirstDue, finalNextPaidCount)
          : undefined;

    const nowISO = new Date().toISOString();
    const receiptNo = formatReceiptNo(nextReceiptSeq, date, deviceId);

    const savedItems = items.length > 0 ? items : undefined;

    const entry: LedgerEntry = {
      id: generateId('le_got'),
      businessId: business.id,
      customerId: customer.id,
      type: 'got',
      amount: finalAmount,
      date,
      method,
      note: note.trim() || undefined,
      items: savedItems,
      receiptNo,
      previousBalance: currentBalance,
      createdAt: nowISO,
      updatedAt: nowISO,
      deletedAt: null,
    };

    const updatedCustomer: Customer = {
      ...customer,
      ...(finalBalanceAfter <= 0
        ? { firstDueDate: undefined, nextDueDate: undefined }
        : {}),
      updatedAt: customer.updatedAt,
      deletedAt: customer.deletedAt ?? null,
    };

    const billSummary: BillSummaryParams = {
      customerName: customer.name,
      customerPhone: customer.phone,
      itemNote: note.trim() || undefined,
      items: savedItems,
      date,
      receiptNo,
      method,
      isSale: false,
      previousBalance: currentBalance,
      paymentReceived: finalAmount,
      totalDueNow: finalBalanceAfter,
      showPreviousBalanceBreakdown: currentBalance !== 0 || existingSalesCount > 1,
      monthlyInstallment: updatedCustomer.monthlyInstallment,
      nextDueDate: updatedCustomer.nextDueDate,
      shopName: business.name,
      shopPhone: business.phone,
      shopAddress: business.address,
    };

    savingRef.current = true;
    markEnterActionHandled();
    setSaving(true);
    try {
      await onSaveEntries({
        entries: [entry],
        updatedCustomer,
        receiptCountDelta: 1,
        billSummary,
        walletAccountId: walletLinkEnabled ? selectedWalletAccountId : null,
      });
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
        {/* Solid Deep Green DigiKhata Header (#15803D) */}
        <header className="shrink-0 pt-safe bg-[#15803D] text-white shadow-sm">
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
              <bdi className="bidi-plain">
                {tg.headerLiveTitle(formatDecimalNumber(amount), customer.name)}
              </bdi>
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
              accent="green"
              decimal
              label={tg.amountLabel}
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

          {/* Quick Amount Pills */}
          {currentBalance > 0 && (
            <div className="flex flex-wrap gap-2">
              {monthlyPlan > 0 && monthlyPlan < currentBalance && (
                <button
                  type="button"
                  onClick={() => {
                    setAmountRaw(String(Math.round(monthlyPlan)));
                    replaceNextRef.current = true;
                  }}
                  className="min-h-[34px] px-3 rounded-full bg-[#ECFDF5] border border-[#86EFAC] text-xs font-bold text-[#15803D]"
                >
                  {tg.quickMonthlyBtn(formatPKR(monthlyPlan))}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAmountRaw(String(Math.round(Math.max(0, currentBalance))));
                  replaceNextRef.current = true;
                }}
                className="min-h-[34px] px-3 rounded-full bg-white border border-[#CBD5E1] text-xs font-bold text-[#0F1F1A]"
              >
                {tg.quickFullBtn(formatPKR(Math.max(0, currentBalance)))}
              </button>
            </div>
          )}

          {/* 2a. Add Items > Row (optional line items sheet) */}
          <button
            type="button"
            onClick={() => setItemsSheetOpen(true)}
            className={`w-full min-h-[44px] rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-start transition ${
              items.length > 0
                ? 'border-[#15803D] bg-[#ECFDF5]/60 text-[#0F1F1A]'
                : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Package
                className={`w-4 h-4 shrink-0 ${
                  items.length > 0 ? 'text-[#15803D]' : 'text-[#64748B]'
                }`}
              />
              <span className="text-sm font-semibold truncate">{t.itemsSheet.rowLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {items.length > 0 && (
                <span className="text-xs font-bold font-num text-[#15803D]">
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
          <div className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 min-h-[44px] focus-within:border-[#15803D] transition">
            <StickyNote
              className={`w-4 h-4 shrink-0 ${
                note.trim() ? 'text-[#15803D]' : 'text-[#64748B]'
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
              placeholder={tg.notePlaceholder}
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

          {/* 3. Payment Method Chips */}
          <div className="grid grid-cols-4 gap-1.5">
            {METHODS.map((m) => {
              const active = method === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`min-h-[38px] px-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition truncate ${
                    active
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                  }`}
                >
                  {t.paymentMethods[m]}
                </button>
              );
            })}
          </div>

          {/* 4. Compact Date Row */}
          <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-[#4A5D56]">
                <Calendar className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>{tg.dateLabel}</span>
                <strong className="text-[#0F1F1A]">{formatDate(date, lang)}</strong>
              </div>
              <button
                type="button"
                onClick={() => setShowDatePicker((v) => !v)}
                className="text-xs font-bold text-[#15803D] hover:underline py-0.5"
              >
                {tg.changeDateLink}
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

          {/* 5. Optional Wallet Account Row */}
          {walletLinkEnabled && (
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

          {/* Live Balance After & Due Date Advancement Preview */}
          {amount > 0 && (
            <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#4A5D56] font-semibold">
                  {balanceAfter < 0 ? tg.creditAfterLabel : tg.balanceAfterLabel}
                </span>
                <span
                  className={`font-bold font-num text-sm ${
                    balanceAfter > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                  dir="ltr"
                >
                  {formatPKR(Math.abs(balanceAfter))}
                </span>
              </div>
              {shouldAdvanceDueDate && computedNextDueDate && (
                <p className="text-[11px] font-semibold text-[#15803D]">
                  {tg.nextDueAdvanceHint(formatDate(computedNextDueDate, lang))}
                </p>
              )}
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

          {/* On phones/tablets: Save button scrolls with the form so all fields & Save remain accessible */}
          {isCompactDevice && (
            <div className="pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="w-full min-h-[48px] rounded-full bg-[#15803D] hover:bg-[#166534] active:scale-[0.99] text-white font-bold text-base shadow-sm transition disabled:opacity-60"
              >
                {saving ? t.saving : tg.saveBtn}
              </button>
            </div>
          )}
        </div>

        {/* DESKTOP LAYOUT: Sticky Green SAVE Button directly above always-visible Keypad */}
        {!isCompactDevice && (
          <div className="shrink-0 flex flex-col lg:w-[380px] lg:border-s lg:border-[#DDE5E1] lg:bg-white lg:justify-end">
            <div className="shrink-0 bg-white border-t border-[#DDE5E1] lg:border-t-0 px-3 py-2 lg:p-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="w-full min-h-[46px] rounded-full bg-[#15803D] hover:bg-[#166534] active:scale-[0.99] text-white font-bold text-base shadow-sm transition disabled:opacity-60"
              >
                {saving ? t.saving : tg.saveBtn}
              </button>
            </div>

            <DigiCalculatorKeypad
              accent="green"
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
              accent="green"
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
                className="absolute bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 min-h-[44px] px-4 rounded-full bg-[#15803D] hover:bg-[#166534] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg inline-flex items-center gap-2 transition whitespace-nowrap"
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
        accent="green"
        initialItems={items}
        onSave={(nextItems, applyTotalAsAmount) => {
          setItems(nextItems);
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
        accent="green"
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
