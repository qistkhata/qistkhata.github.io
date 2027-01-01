import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  Package,
  Search,
  StickyNote,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  scrollElementIntoVisibleArea,
  useHideableKeypad,
} from '../hooks/useHideableKeypad';
import { useListArrowNavigation } from '../hooks/useListArrowNavigation';
import { useVisualViewportFit } from '../hooks/useVisualViewportFit';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import { DEFAULT_WALLET_ACCOUNT_ID } from '../db/indexedDb';
import type {
  Business,
  Customer,
  EntryItem,
  Language,
  LedgerEntry,
  StockItem,
  SupplierEntry,
  WalletAccount,
} from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  hasCalcOperator,
} from '../utils/calcExpression';
import { markEnterActionHandled } from '../utils/keyboardEnter';
import { isCashCustomerId } from '../utils/cashCustomer';
import {
  type BillSummaryParams,
  formatDate,
  formatExactPKR,
  normalizeDecimal,
  normalizeSearchText,
} from '../utils/formatters';
import {
  getLocalTodayISO,
  getValidDateBounds,
  isValidAppDateISO,
} from '../utils/localDate';
import {
  buildSimpleCashBillTransaction,
  classifySimpleCashPayment,
} from '../utils/simpleCashBill';
import { computeBillItemsTotalCost } from '../utils/stock';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { AddItemsSheet } from './AddItemsSheet';
import type { BusinessItemSuggestion } from '../utils/itemSuggestions';
import { CalcAmountBox } from './CalcAmountBox';
import { DigiCalculatorKeypad, type DigiKeypadKey } from './DigiCalculatorKeypad';
import { DiscardChangesModal } from './DiscardChangesModal';
import { ItemsTotalMismatchModal } from './ItemsTotalMismatchModal';
import { WalletAccountSelectRow } from './WalletAccountSelectRow';

interface SimpleCashBillSheetProps {
  open: boolean;
  lang: Language;
  business: Business;
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  nextReceiptSeq: number;
  deviceId?: string;
  walletLinkEnabled?: boolean;
  walletAccounts?: WalletAccount[];
  defaultWalletAccountId?: string;
  itemSuggestions?: BusinessItemSuggestion[];
  stockItems?: StockItem[];
  supplierEntries?: SupplierEntry[];
  /** Newly created customer ID passed back from CustomerFormModal */
  externallySelectedCustomerId?: string | null;
  onConsumeExternalCustomer?: () => void;
  /** Suppress keypad physical keyboard while CustomerFormModal is open above this sheet */
  externalModalOpen?: boolean;
  onRequestCreateCustomer: (initialName?: string) => void;
  onSaveEntries: (params: {
    entries: LedgerEntry[];
    updatedCustomer: Customer;
    receiptCountDelta: number;
    billSummary: BillSummaryParams;
    walletAccountId?: string | null;
  }) => Promise<void>;
  onClose: () => void;
}

type ActiveField = 'bill' | 'received' | 'cost';

export const SimpleCashBillSheet: React.FC<SimpleCashBillSheetProps> = ({
  open,
  lang,
  business,
  customers,
  ledgerEntries,
  nextReceiptSeq,
  deviceId,
  walletLinkEnabled = false,
  walletAccounts = [],
  defaultWalletAccountId,
  itemSuggestions = [],
  stockItems = [],
  supplierEntries = [],
  externallySelectedCustomerId,
  onConsumeExternalCustomer,
  externalModalOpen = false,
  onRequestCreateCustomer,
  onSaveEntries,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ts = t.simpleCash;
  const dir = getLanguageDir(lang);
  const isRtl = dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const today = getLocalTodayISO();
  const dateBounds = getValidDateBounds();

  const [activeField, setActiveField] = useState<ActiveField>('bill');
  const [billRaw, setBillRaw] = useState('');
  const [receivedRaw, setReceivedRaw] = useState('');
  const [receivedEdited, setReceivedEdited] = useState(false);
  const [costRaw, setCostRaw] = useState('');
  const [showCost, setShowCost] = useState(false);
  const [items, setItems] = useState<EntryItem[]>([]);
  const [itemsSheetOpen, setItemsSheetOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [note, setNote] = useState('');
  const [noteFocused, setNoteFocused] = useState(false);
  const [billDate, setBillDate] = useState(today);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedWalletAccountId, setSelectedWalletAccountId] = useState<string | null>(
    defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [mismatchModalOpen, setMismatchModalOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  const savingRef = useRef(false);
  const replaceNextRef = useRef(true);
  const costManuallyEditedRef = useRef(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const billWrapRef = useRef<HTMLDivElement | null>(null);
  const receivedWrapRef = useRef<HTMLDivElement | null>(null);
  const costWrapRef = useRef<HTMLDivElement | null>(null);
  const noteInputRef = useRef<HTMLInputElement | null>(null);
  const {
    isCompactDevice,
    effectiveKeypadOpen,
    keypadHeight,
    keypadPanelRef,
    showKeypad,
    hideKeypad,
  } = useHideableKeypad(true);

  useVisualViewportFit(open, sheetRef);

  const realCustomers = useMemo(
    () =>
      customers
        .filter((c) => !c.deletedAt && !isCashCustomerId(c.id))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [customers]
  );

  const selectedCustomer = useMemo(
    () =>
      selectedCustomerId
        ? realCustomers.find((c) => c.id === selectedCustomerId) || null
        : null,
    [realCustomers, selectedCustomerId]
  );

  // Reset state whenever sheet opens freshly
  useEffect(() => {
    if (!open) {
      setDiscardOpen(false);
      setPickerOpen(false);
      setItemsSheetOpen(false);
      setMismatchModalOpen(false);
      return;
    }
    setActiveField('bill');
    setBillRaw('');
    setReceivedRaw('');
    setReceivedEdited(false);
    setCostRaw('');
    costManuallyEditedRef.current = false;
    setShowCost(false);
    setItems([]);
    setItemsSheetOpen(false);
    setSelectedCustomerId(null);
    setPickerOpen(false);
    setPickerQuery('');
    setNote('');
    setNoteFocused(false);
    setBillDate(getLocalTodayISO());
    setShowDatePicker(false);
    setSelectedWalletAccountId(defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID);
    setError('');
    setSaving(false);
    savingRef.current = false;
    replaceNextRef.current = true;
    setMismatchModalOpen(false);
    setDiscardOpen(false);
    if (
      sheetRef.current &&
      !sheetRef.current.contains(document.activeElement)
    ) {
      sheetRef.current.focus({ preventScroll: true });
    }
  }, [open, business.id, defaultWalletAccountId]);

  // Accept newly created customer returned from CustomerFormModal
  useEffect(() => {
    if (!open || !externallySelectedCustomerId) return;
    setSelectedCustomerId(externallySelectedCustomerId);
    setError('');
    onConsumeExternalCustomer?.();
  }, [open, externallySelectedCustomerId, onConsumeExternalCustomer]);

  const evalBill = evaluateCalcExpression(billRaw);
  const billAmount =
    evalBill.valid && evalBill.value !== null && evalBill.value > 0
      ? normalizeDecimal(evalBill.value)
      : 0;

  // Prefill Received amount with the bill amount until the user edits it
  useEffect(() => {
    if (!open || receivedEdited) return;
    setReceivedRaw(billAmount > 0 ? String(billAmount) : '');
  }, [open, billAmount, receivedEdited]);

  const evalReceived = evaluateCalcExpression(receivedRaw);
  const receivedAmount = (() => {
    if (receivedRaw.trim() === '') return receivedEdited ? 0 : billAmount;
    if (evalReceived.valid && evalReceived.value !== null) {
      return normalizeDecimal(evalReceived.value);
    }
    return NaN;
  })();

  const evalCost = evaluateCalcExpression(costRaw);
  const costAmount =
    evalCost.valid && evalCost.value !== null && evalCost.value > 0
      ? normalizeDecimal(evalCost.value)
      : 0;

  const itemsTotal = useMemo(
    () => normalizeDecimal(items.reduce((acc, it) => acc + it.total, 0)),
    [items]
  );

  const safeReceived = Number.isFinite(receivedAmount) ? receivedAmount : 0;
  const unpaidAmount =
    billAmount > 0 && Number.isFinite(receivedAmount) && receivedAmount >= 0
      ? Math.max(0, normalizeDecimal(billAmount - receivedAmount))
      : 0;
  const paymentMode = classifySimpleCashPayment(billAmount, safeReceived);
  const customerRequired = billAmount > 0 && unpaidAmount > 0;
  const profitPreview =
    billAmount > 0 && costAmount > 0
      ? normalizeDecimal(billAmount - costAmount)
      : null;

  const isDirty =
    billRaw.trim().length > 0 ||
    costRaw.trim().length > 0 ||
    items.length > 0 ||
    note.trim().length > 0 ||
    receivedEdited ||
    selectedCustomerId !== null;

  const requestClose = useCallback(() => {
    if (saving || savingRef.current) return;
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  }, [saving, isDirty, onClose]);

  useBackHandler(open, BACK_PRIORITY.SHEET, requestClose);
  useBackHandler(
    open && isCompactDevice && effectiveKeypadOpen,
    BACK_PRIORITY.KEYPAD,
    hideKeypad
  );
  useBackHandler(pickerOpen, BACK_PRIORITY.DIALOG, () => setPickerOpen(false));

  const getRawForField = (field: ActiveField) => {
    if (field === 'bill') return billRaw;
    if (field === 'received') return receivedRaw;
    return costRaw;
  };

  const setRawForField = (field: ActiveField, next: string) => {
    if (field === 'bill') setBillRaw(next);
    else if (field === 'received') {
      setReceivedEdited(true);
      setReceivedRaw(next);
    } else {
      if (next !== costRaw) costManuallyEditedRef.current = true;
      setCostRaw(next);
    }
  };

  const focusField = (field: ActiveField) => {
    setActiveField(field);
    replaceNextRef.current = true;
    setNoteFocused(false);
    setShowDatePicker(false);
    if (isCompactDevice) showKeypad();
    const el =
      field === 'bill'
        ? billWrapRef.current
        : field === 'received'
          ? receivedWrapRef.current
          : costWrapRef.current;
    window.requestAnimationFrame(() => {
      scrollElementIntoVisibleArea(
        scrollAreaRef.current,
        el,
        isCompactDevice ? keypadHeight : 0,
        0,
        12
      );
    });
  };

  const handleKeypadPress = (key: DigiKeypadKey) => {
    setError('');
    if (key === 'M+' || key === 'M-') return;
    const current = getRawForField(activeField);

    if (key === '=') {
      const evaluated = evaluateCalcExpression(current);
      if (evaluated.valid && evaluated.value !== null) {
        setRawForField(activeField, formatEvaluatedFieldValue(evaluated.value, 'decimal'));
        replaceNextRef.current = true;
      }
      return;
    }

    if (key === 'ENTER') {
      const evaluated = evaluateCalcExpression(current);
      if (evaluated.valid && evaluated.value !== null) {
        setRawForField(activeField, formatEvaluatedFieldValue(evaluated.value, 'decimal'));
      }
      replaceNextRef.current = true;
      const nextField: ActiveField =
        activeField === 'bill'
          ? 'received'
          : activeField === 'received' && showCost
            ? 'cost'
            : activeField;
      setActiveField(nextField);
      return;
    }

    if (key === 'AC') {
      setRawForField(activeField, '');
      replaceNextRef.current = false;
      return;
    }

    const res = applyCalcKeyWithReplace(
      current,
      key,
      replaceNextRef.current
    );
    replaceNextRef.current = res.replaceNext;
    setRawForField(activeField, res.value);
  };

  const filteredCustomers = useMemo(() => {
    const q = normalizeSearchText(pickerQuery);
    if (!q) return realCustomers;
    return realCustomers.filter((c) =>
      [c.name, c.phone, c.address].some((f) => normalizeSearchText(f).includes(q))
    );
  }, [realCustomers, pickerQuery]);

  const pickerSearchRef = useRef<HTMLInputElement | null>(null);
  const {
    setRowRef: setPickerRowRef,
    onSearchKeyDown: onPickerSearchKeyDown,
    onRowKeyDown: onPickerRowKeyDown,
  } = useListArrowNavigation({
    itemCount: filteredCustomers.length,
    searchInputRef: pickerSearchRef,
  });

  const handleSave = async (skipMismatchCheck = false) => {
    if (savingRef.current || saving) return;
    setError('');

    const evalB = evaluateCalcExpression(billRaw);
    if (!evalB.valid || evalB.value === null || evalB.value <= 0) {
      setError(ts.errAmountRequired);
      focusField('bill');
      return;
    }
    const finalBill = normalizeDecimal(evalB.value);

    const effectiveDate = billDate.trim() || today;
    if (!isValidAppDateISO(effectiveDate)) {
      setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      setShowDatePicker(true);
      return;
    }

    let finalReceived = finalBill;
    if (receivedEdited) {
      if (receivedRaw.trim() === '') {
        finalReceived = 0;
      } else {
        const evalR = evaluateCalcExpression(receivedRaw);
        if (!evalR.valid || evalR.value === null || !Number.isFinite(evalR.value)) {
          setError(ts.errReceivedNegative);
          focusField('received');
          return;
        }
        finalReceived = normalizeDecimal(evalR.value);
      }
    }

    const evalC = evaluateCalcExpression(costRaw);
    const finalCost =
      evalC.valid && evalC.value !== null && evalC.value > 0
        ? normalizeDecimal(evalC.value)
        : 0;

    if (
      !skipMismatchCheck &&
      items.length > 0 &&
      itemsTotal > 0 &&
      Math.abs(itemsTotal - finalBill) > 0.001
    ) {
      setMismatchModalOpen(true);
      return;
    }

    const result = buildSimpleCashBillTransaction({
      business,
      lang,
      customers,
      selectedCustomer,
      ledgerEntries,
      billAmount: finalBill,
      receivedAmount: finalReceived,
      costAmount: finalCost,
      date: effectiveDate,
      note,
      items,
      nextReceiptSeq,
      deviceId,
      walletAccountId: walletLinkEnabled ? selectedWalletAccountId : null,
      todayISO: today,
    });

    if (!result.ok) {
      if (result.errorKey === 'invalidDateRange') {
        setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
        setShowDatePicker(true);
      } else {
        setError(ts[result.errorKey]);
        if (result.focusField === 'bill') focusField('bill');
        else if (result.focusField === 'received') focusField('received');
        else if (result.focusField === 'customer') setPickerOpen(true);
      }
      return;
    }

    savingRef.current = true;
    markEnterActionHandled();
    setSaving(true);
    try {
      await onSaveEntries({
        entries: result.entries,
        updatedCustomer: result.updatedCustomer,
        receiptCountDelta: result.receiptCountDelta,
        billSummary: result.billSummary,
        walletAccountId: result.walletAccountId,
      });
      onClose();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleEnterSubmit = () => {
    if (savingRef.current || saving) return;
    const fieldValues: Array<[ActiveField, string]> = [
      [activeField, getRawForField(activeField)],
      ['bill', billRaw],
      ['received', receivedRaw],
      ...(showCost || costRaw.trim().length > 0 ? [['cost', costRaw] as [ActiveField, string]] : []),
    ];
    for (const [field, raw] of fieldValues) {
      if (raw && hasCalcOperator(raw)) {
        const evaluated = evaluateCalcExpression(raw);
        if (evaluated.valid && evaluated.value !== null) {
          setRawForField(field, formatEvaluatedFieldValue(evaluated.value, 'decimal'));
          replaceNextRef.current = true;
          setActiveField(field);
        }
        return;
      }
    }
    markEnterActionHandled();
    void handleSave(false);
  };

  if (!open) return null;

  const activeRawValue = getRawForField(activeField);
  const keypadDisabled =
    itemsSheetOpen ||
    mismatchModalOpen ||
    pickerOpen ||
    externalModalOpen ||
    noteFocused ||
    showDatePicker ||
    discardOpen;

  const statusBadgeClass =
    paymentMode === 'full'
      ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]'
      : paymentMode === 'partial'
        ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
        : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]';

  const statusBadgeText =
    paymentMode === 'full'
      ? ts.paidFullBadge
      : paymentMode === 'partial'
        ? ts.paidPartialBadge
        : ts.unpaidBadge;

  const statusHintText =
    billAmount <= 0
      ? ''
      : !Number.isFinite(receivedAmount) || receivedAmount < 0
        ? ts.errReceivedNegative
        : receivedAmount > billAmount
          ? ts.errReceivedExceedsBill
          : unpaidAmount === 0
            ? ts.receivedFullHint
            : receivedAmount > 0
              ? ts.receivedPartialHint(formatExactPKR(unpaidAmount))
              : ts.receivedUnpaidHint(formatExactPKR(unpaidAmount));

  return (
    <div
      ref={sheetRef}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      dir={dir}
      className="fixed inset-0 z-50 flex flex-col lg:items-center lg:justify-center lg:bg-black/45 lg:p-6 bg-[#F4F7F5] outline-none"
    >
      <div className="relative flex-1 lg:flex-none w-full lg:max-w-4xl lg:h-auto lg:max-h-[90dvh] flex flex-col bg-[#F4F7F5] lg:rounded-2xl lg:border lg:border-[#DDE5E1] lg:shadow-2xl overflow-hidden">
        {/* Header */}
        <header className="shrink-0 bg-[var(--theme-primary)] text-white px-3 py-2.5 sm:px-4 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={requestClose}
              aria-label={t.back}
              className="min-h-[42px] min-w-[42px] -ms-1 flex items-center justify-center rounded-xl hover:bg-white/15 active:bg-white/25 transition shrink-0"
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold leading-tight truncate">
                {ts.title}
              </h2>
              <p className="text-[11px] text-white/85 truncate">
                <bdi className="bidi-plain">{business.name}</bdi>
              </p>
            </div>
          </div>

          {billAmount > 0 && (
            <span
              className={`shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${statusBadgeClass}`}
            >
              {statusBadgeText}
            </span>
          )}
        </header>

        {/* Body: scrollable form + desktop right keypad column */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div
            ref={scrollAreaRef}
            className={`flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-3 ${
              isCompactDevice && effectiveKeypadOpen ? 'pb-[340px]' : 'pb-24 lg:pb-4'
            }`}
          >
            {/* 1. Bill Amount + Add Items button */}
            <div ref={billWrapRef} className="space-y-2">
              <CalcAmountBox
                variant="primary"
                accent="green"
                label={ts.billAmountLabel}
                rawValue={billRaw}
                active={activeField === 'bill'}
                decimal
                placeholder="0"
                onFocusField={() => focusField('bill')}
                onClearField={() => {
                  setBillRaw('');
                  setError('');
                  replaceNextRef.current = false;
                  setActiveField('bill');
                }}
                clearAriaLabel={t.close}
              />

              <button
                type="button"
                onClick={() => {
                  hideKeypad();
                  setItemsSheetOpen(true);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--theme-primary-border)] bg-white text-[var(--theme-primary)] text-sm font-bold hover:bg-[var(--theme-primary-soft)] transition inline-flex items-center justify-center gap-2"
              >
                <Package className="w-4 h-4 shrink-0" />
                <span>{items.length > 0 ? ts.editItemsBtn : ts.addItemsBtn}</span>
                {items.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--theme-primary-soft)] text-[11px] font-num">
                    {ts.itemsCountBadge(items.length)} · {formatExactPKR(itemsTotal)}
                  </span>
                )}
              </button>
            </div>

            {/* 2. Received Amount (prefilled with bill amount until user edits) */}
            <div ref={receivedWrapRef} className="space-y-1.5">
              <CalcAmountBox
                variant="compact"
                accent="green"
                label={ts.receivedAmountLabel}
                rawValue={receivedRaw}
                active={activeField === 'received'}
                decimal
                placeholder="0"
                onFocusField={() => focusField('received')}
                onClearField={() => {
                  setReceivedEdited(true);
                  setReceivedRaw('');
                  setError('');
                  replaceNextRef.current = false;
                  setActiveField('received');
                }}
                clearAriaLabel={t.close}
                subText={
                  !receivedEdited && billAmount > 0 ? (
                    <span className="text-[11px] text-[#0B6B4F] font-medium">
                      {ts.autoFilledHint}
                    </span>
                  ) : null
                }
              />

              {statusHintText && (
                <p
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    !Number.isFinite(receivedAmount) ||
                    receivedAmount < 0 ||
                    receivedAmount > billAmount
                      ? 'bg-[#FEF2F2] text-[#B91C1C]'
                      : unpaidAmount === 0
                        ? 'bg-[#F0FDF4] text-[#166534]'
                        : 'bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  {statusHintText}
                </p>
              )}
            </div>

            {/* 3. Customer Row (optional when full paid; required when partial/unpaid) */}
            <div
              className={`rounded-xl bg-white border p-3 space-y-2 ${
                customerRequired && !selectedCustomer
                  ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/20'
                  : 'border-[#DDE5E1]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                  <span className="text-xs font-bold text-[#0F1F1A]">
                    {ts.customerLabel}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-semibold ${
                    customerRequired && !selectedCustomer
                      ? 'text-[#B45309]'
                      : 'text-[#64748B]'
                  }`}
                >
                  {customerRequired
                    ? ts.customerRequiredHint
                    : ts.customerOptionalHint}
                </span>
              </div>

              {selectedCustomer ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F4F7F5] px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F1F1A] truncate">
                      <bdi className="bidi-plain">{selectedCustomer.name}</bdi>
                    </p>
                    {selectedCustomer.phone && (
                      <p className="text-xs font-num text-[#4A5D56]" dir="ltr">
                        {selectedCustomer.phone}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        hideKeypad();
                        setPickerQuery('');
                        setPickerOpen(true);
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      {ts.changeCustomerBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(null)}
                      aria-label={ts.clearCustomerBtn}
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-[#CBD5E1] bg-white text-[#64748B] hover:text-[#B91C1C] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs text-[#4A5D56] flex-1 min-w-[140px]">
                    {customerRequired
                      ? ts.errCustomerRequiredForCredit
                      : ts.noCustomerCashLabel}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        hideKeypad();
                        setPickerQuery('');
                        setPickerOpen(true);
                      }}
                      className="min-h-[38px] px-3 rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Search className="w-3.5 h-3.5 shrink-0" />
                      <span>{ts.chooseCustomerBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hideKeypad();
                        onRequestCreateCustomer();
                      }}
                      className="min-h-[38px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F8FAFC]"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{ts.createCustomerBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Wallet Account Row when receiving money & linked */}
            {walletLinkEnabled && safeReceived > 0 && (
              <WalletAccountSelectRow
                lang={lang}
                accounts={walletAccounts}
                selectedAccountId={selectedWalletAccountId}
                onChange={setSelectedWalletAccountId}
                onFocusSelect={() => {
                  hideKeypad();
                  setNoteFocused(true);
                }}
              />
            )}

            {/* 5. Optional Cost Price (collapsible) */}
            <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  const next = !showCost;
                  setShowCost(next);
                  if (next) focusField('cost');
                }}
                className="w-full flex items-center justify-between gap-2 text-xs font-bold text-[#334155]"
              >
                <span>{ts.optionalCostLabel}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    showCost ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {(showCost || costAmount > 0) && (
                <div ref={costWrapRef} className="space-y-1.5 pt-1">
                  <CalcAmountBox
                    variant="compact"
                    accent="green"
                    label={ts.optionalCostLabel}
                    rawValue={costRaw}
                    active={activeField === 'cost'}
                    decimal
                    placeholder="0"
                    onFocusField={() => focusField('cost')}
                    onClearField={() => {
                      costManuallyEditedRef.current = true;
                      setCostRaw('');
                      replaceNextRef.current = false;
                      setActiveField('cost');
                    }}
                    clearAriaLabel={t.close}
                  />
                  {profitPreview !== null && (
                    <p
                      className={`text-xs font-bold font-num ${
                        profitPreview >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {profitPreview >= 0
                        ? ts.profitPreview(formatExactPKR(profitPreview))
                        : ts.lossPreview(formatExactPKR(Math.abs(profitPreview)))}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 6. Date Row */}
            <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-[#4A5D56]">
                  <Calendar className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                  <span>{ts.dateLabel}:</span>
                  <strong className="text-[#0F1F1A]">
                    {formatDate(billDate, lang)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !showDatePicker;
                    setShowDatePicker(next);
                    if (next) hideKeypad();
                  }}
                  className="text-xs font-bold text-[var(--theme-primary)] hover:underline py-0.5"
                >
                  {showDatePicker ? t.close : ts.changeCustomerBtn}
                </button>
              </div>
              {showDatePicker && (
                <input
                  type="date"
                  dir="ltr"
                  min={dateBounds.min}
                  max={dateBounds.max}
                  value={billDate}
                  onChange={(e) => {
                    setError('');
                    if (e.target.value) setBillDate(e.target.value);
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 text-base font-num"
                />
              )}
            </div>

            {/* 7. Optional Note */}
            <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                ref={noteInputRef}
                type="text"
                value={note}
                onFocus={() => {
                  setNoteFocused(true);
                  hideKeypad();
                }}
                onBlur={() => setNoteFocused(false)}
                onChange={(e) => setNote(e.target.value)}
                placeholder={ts.notePlaceholder}
                aria-label={ts.noteLabel}
                className="w-full min-h-[34px] text-sm text-[#0F1F1A] placeholder:text-[#94A3B8] focus:outline-none bg-transparent"
              />
            </div>

            {error && (
              <p
                className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-bold text-[#B91C1C]"
                role="alert"
              >
                {error}
              </p>
            )}

            {/* Compact device Save button */}
            {isCompactDevice && (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(false)}
                  className="w-full min-h-[48px] rounded-full bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] active:scale-[0.99] text-white font-bold text-base shadow-sm transition disabled:opacity-60"
                >
                  {saving ? ts.savingBtn : ts.saveBillBtn}
                </button>
              </div>
            )}
          </div>

          {/* Desktop side column: Save button + compact keypad (max 420px) */}
          {!isCompactDevice && (
            <div className="shrink-0 flex flex-col lg:w-[380px] lg:border-s lg:border-[#DDE5E1] lg:bg-white lg:justify-end">
              <div className="shrink-0 bg-white p-3 space-y-2 border-b border-[#EBF0EE]">
                {billAmount > 0 && unpaidAmount > 0 && (
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-[#4A5D56] font-semibold">
                      {ts.unpaidLabel}
                    </span>
                    <span className="font-bold font-num text-[#B91C1C]" dir="ltr">
                      {formatExactPKR(unpaidAmount)}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(false)}
                  className="w-full min-h-[48px] rounded-full bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] active:scale-[0.99] text-white font-bold text-base shadow-sm transition disabled:opacity-60"
                >
                  {saving ? ts.savingBtn : ts.saveBillBtn}
                </button>
              </div>

              <DigiCalculatorKeypad
                accent="green"
                desktopCompact
                hideKeypadLabel={t.calculator.hideKeypadBtn}
                showKeypadLabel={t.calculator.showKeypadBtn}
                activeRawValue={activeRawValue}
                onKeyPress={handleKeypadPress}
                onEnterSubmit={handleEnterSubmit}
                onRecallMemory={(valStr) => {
                  replaceNextRef.current = true;
                  setRawForField(activeField, valStr);
                }}
                enableKeyboard={!keypadDisabled}
                backspaceAriaLabel={t.pin.backspaceLabel}
              />
            </div>
          )}
        </div>

        {/* Phone/tablet hideable keypad panel */}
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
              activeRawValue={activeRawValue}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              onRecallMemory={(valStr) => {
                replaceNextRef.current = true;
                setRawForField(activeField, valStr);
              }}
              enableKeyboard={!keypadDisabled}
              backspaceAriaLabel={t.pin.backspaceLabel}
            />
          </div>
        )}

        {/* Phone/tablet floating Show Keypad button */}
        {isCompactDevice && !effectiveKeypadOpen && (
          <>
            <DigiCalculatorKeypad
              hidden
              activeRawValue={activeRawValue}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              enableKeyboard={!keypadDisabled}
            />
            <button
              type="button"
              onClick={showKeypad}
              className="absolute bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 min-h-[44px] px-4 rounded-full bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <Calculator className="w-4 h-4 shrink-0" />
              <span>{t.calculator.showKeypadBtn}</span>
            </button>
          </>
        )}
      </div>

      {/* Inline Customer Picker Dialog */}
      {pickerOpen && (
        <div
          dir={dir}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0F1F1A]">
                {ts.pickCustomerTitle}
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label={t.close}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-[#EBF0EE] space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={pickerSearchRef}
                  type="text"
                  autoFocus
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  onKeyDown={onPickerSearchKeyDown}
                  placeholder={ts.searchCustomerPlaceholder}
                  className="w-full h-[42px] rounded-xl border border-[#CBD5E1] ps-9 pe-3 text-sm focus:outline-none focus:border-[var(--theme-primary)]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const q = pickerQuery.trim();
                  setPickerOpen(false);
                  onRequestCreateCustomer(q || undefined);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>{ts.createCustomerBtn}</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#EBF0EE]">
              {filteredCustomers.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#64748B]">
                  {ts.noCustomersFound}
                </p>
              ) : (
                filteredCustomers.map((c, idx) => (
                  <button
                    key={c.id}
                    ref={setPickerRowRef(idx)}
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId(c.id);
                      setError('');
                      setPickerOpen(false);
                    }}
                    onKeyDown={onPickerRowKeyDown(idx)}
                    className="w-full px-4 py-3 text-start hover:bg-[#F7F9F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)] focus-visible:bg-[#F0F6F3] flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-bold text-[#0F1F1A] truncate">
                      <bdi className="bidi-plain">{c.name}</bdi>
                    </span>
                    {c.phone && (
                      <span className="text-xs font-num text-[#64748B] shrink-0" dir="ltr">
                        {c.phone}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reused Add Items Sheet */}
      <AddItemsSheet
        open={itemsSheetOpen}
        lang={lang}
        accent="green"
        initialItems={items}
        itemSuggestions={itemSuggestions}
        stockItems={stockItems}
        ledgerEntries={ledgerEntries}
        supplierEntries={supplierEntries}
        onSave={(nextItems, applyTotalAsAmount) => {
          setItems(nextItems);
          if (!costManuallyEditedRef.current) {
            const autoCost = computeBillItemsTotalCost(nextItems);
            setCostRaw(autoCost !== undefined ? String(autoCost) : '');
          }
          if (applyTotalAsAmount) {
            const sum = normalizeDecimal(
              nextItems.reduce((acc, it) => acc + it.total, 0)
            );
            if (sum > 0) {
              setBillRaw(String(sum));
              replaceNextRef.current = true;
              setActiveField('bill');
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
        enteredAmount={billAmount}
        itemsTotal={itemsTotal}
        onUseItemsTotal={() => {
          setBillRaw(String(itemsTotal));
          replaceNextRef.current = true;
          setActiveField('bill');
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
