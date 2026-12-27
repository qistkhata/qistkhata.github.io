import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  ChevronDown,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  StickyNote,
  User,
  X,
} from 'lucide-react';
import {
  getLargeReadoutSizeClass,
  renderFormattedExpressionTokens,
} from '../components/CalcAmountBox';
import { DigiCalculatorKeypad, type DigiKeypadKey } from '../components/DigiCalculatorKeypad';
import {
  scrollElementIntoVisibleArea,
  useHideableKeypad,
} from '../hooks/useHideableKeypad';
import { useListArrowNavigation } from '../hooks/useListArrowNavigation';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Business, Customer, Language, LedgerEntry } from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  formatPlainNumberWithCommas,
  hasCalcOperator,
  tokenizeForDisplay,
} from '../utils/calcExpression';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';
import {
  type BillSummaryParams,
  addMonthsISO,
  buildWhatsAppCalculatorQuoteMessage,
  buildWhatsAppUrl,
  calculateBalancePlan,
  computeCustomerLedger,
  formatNumber,
  formatReceiptNo,
  generateId,
  getCustomerWhatsAppPhone,
  getTodayISO,
  normalizeSearchText,
} from '../utils/formatters';

interface CalculatorScreenProps {
  lang: Language;
  business: Business;
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  nextReceiptSeq: number;
  deviceId?: string;
  initialCustomerId?: string | null;
  onBack: () => void;
  onSaveEntries: (params: {
    entries: LedgerEntry[];
    updatedCustomer: Customer;
    receiptCountDelta: number;
    billSummary: BillSummaryParams;
  }) => Promise<void>;
  onShowToast: (text: string, isError?: boolean) => void;
}

type ActiveField = 'cost' | 'profit' | 'advance' | 'row4';
type ProfitMode = 'rs' | 'percent' | 'final';

const FIELD_ORDER: ActiveField[] = ['cost', 'profit', 'advance', 'row4'];

export const CalculatorScreen: React.FC<CalculatorScreenProps> = ({
  lang,
  business,
  customers,
  ledgerEntries,
  nextReceiptSeq,
  deviceId,
  initialCustomerId,
  onBack,
  onSaveEntries,
  onShowToast,
}) => {
  const t = getTranslations(lang);
  const tc = t.calculator;
  const isRtl = getLanguageDir(lang) === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    initialCustomerId || ''
  );
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  const [activeField, setActiveField] = useState<ActiveField>('cost');
  const [costRaw, setCostRaw] = useState('');
  const [profitMode, setProfitMode] = useState<ProfitMode>('rs');
  const [profitRaw, setProfitRaw] = useState('');
  const [advanceRaw, setAdvanceRaw] = useState('');
  const [row4Raw, setRow4Raw] = useState('');

  const [itemNote, setItemNote] = useState('');
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [desktopKeypadOpen, setDesktopKeypadOpen] = useState(true);

  const {
    isCompactDevice,
    keypadOpen,
    effectiveKeypadOpen,
    keypadHeight,
    keypadPanelRef,
    showKeypad,
    hideKeypad,
  } = useHideableKeypad(true);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeDisplayWrapRef = useRef<HTMLDivElement | null>(null);
  const replaceNextRef = useRef(true);
  const rowRefs = useRef<Record<ActiveField, HTMLDivElement | null>>({
    cost: null,
    profit: null,
    advance: null,
    row4: null,
  });

  useEffect(() => {
    if (initialCustomerId) {
      setSelectedCustomerId(initialCustomerId);
    }
  }, [initialCustomerId]);

  const selectField = useCallback(
    (field: ActiveField) => {
      replaceNextRef.current = true;
      setActiveField(field);
      if (isCompactDevice) {
        showKeypad();
      }
    },
    [isCompactDevice, showKeypad]
  );

  // Keep the active field cleanly visible above the keypad on compact devices and desktop
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      const target = rowRefs.current[activeField];
      if (isCompactDevice) {
        if (!keypadOpen) return;
        const stickyH = activeDisplayWrapRef.current
          ? Math.ceil(activeDisplayWrapRef.current.getBoundingClientRect().height)
          : 0;
        scrollElementIntoVisibleArea(scrollRef.current, target, keypadHeight, stickyH, 8);
      } else if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeField, isCompactDevice, keypadOpen, keypadHeight]);

  const handleHeaderBack = () => {
    if (isCompactDevice && keypadOpen) {
      hideKeypad();
      return;
    }
    onBack();
  };

  useBackHandler(
    customerPickerOpen,
    BACK_PRIORITY.DIALOG,
    () => setCustomerPickerOpen(false)
  );

  useBackHandler(
    noteModalOpen,
    BACK_PRIORITY.DIALOG,
    () => setNoteModalOpen(false)
  );

  useBackHandler(isCompactDevice && keypadOpen, BACK_PRIORITY.KEYPAD, hideKeypad);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = normalizeSearchText(customerSearch);
    if (!q) return customers;
    return customers.filter((c) =>
      normalizeSearchText(`${c.name} ${c.phone} ${c.address || ''}`).includes(q)
    );
  }, [customers, customerSearch]);

  const pickerSearchRef = useRef<HTMLInputElement | null>(null);
  const {
    setRowRef: setPickerRowRef,
    onSearchKeyDown: onPickerSearchKeyDown,
    onRowKeyDown: onPickerRowKeyDown,
  } = useListArrowNavigation({
    itemCount: filteredCustomers.length + 1,
    searchInputRef: pickerSearchRef,
  });

  // Live arithmetic evaluation for every row (NO eval, NO new Function)
  const costEval = useMemo(() => evaluateCalcExpression(costRaw), [costRaw]);
  const profitEval = useMemo(() => evaluateCalcExpression(profitRaw), [profitRaw]);
  const advanceEval = useMemo(() => evaluateCalcExpression(advanceRaw), [advanceRaw]);
  const row4Eval = useMemo(() => evaluateCalcExpression(row4Raw), [row4Raw]);

  // Core live bill & installment calculations
  const calc = useMemo(() => {
    const costVal =
      costEval.valid && costEval.value !== null
        ? Math.max(0, Math.round(costEval.value))
        : 0;
    const profitInputVal =
      profitEval.valid && profitEval.value !== null ? Math.max(0, profitEval.value) : 0;
    const advanceVal =
      advanceEval.valid && advanceEval.value !== null
        ? Math.max(0, Math.round(advanceEval.value))
        : 0;
    const row4Val =
      row4Eval.valid && row4Eval.value !== null ? Math.max(0, row4Eval.value) : 0;

    let totalBill = 0;
    let myProfit: number | null = null;

    if (profitMode === 'rs') {
      const p = Math.round(profitInputVal);
      totalBill = costVal + p;
      myProfit = costVal > 0 || p > 0 ? p : 0;
    } else if (profitMode === 'percent') {
      const p = Math.round((costVal * profitInputVal) / 100);
      totalBill = costVal + p;
      myProfit = costVal > 0 ? p : 0;
    } else {
      // 'final' mode: user types final price directly
      totalBill = Math.round(profitInputVal);
      myProfit = costVal > 0 && totalBill > 0 ? totalBill - costVal : null;
    }

    const advanceExceedsTotal = totalBill > 0 && advanceVal > totalBill;
    const remaining = Math.max(0, totalBill - advanceVal);

    const monthlyAmount = remaining > 0 && row4Val > 0 ? Math.round(row4Val) : 0;

    const plan = calculateBalancePlan(remaining, monthlyAmount);

    let monthsBreakdown = '—';
    if (totalBill > 0 && remaining === 0 && !advanceExceedsTotal) {
      monthsBreakdown = tc.paidInFullLabel;
    } else if (plan.months > 0) {
      if (plan.hasDifferentLast) {
        monthsBreakdown = tc.breakdownWithLast(
          plan.regularCount,
          `${tc.rsPrefix} ${formatNumber(plan.regularAmount)}`,
          `${tc.rsPrefix} ${formatNumber(plan.lastInstallment)}`
        );
      } else {
        const amt = plan.months === 1 ? plan.lastInstallment : plan.regularAmount;
        monthsBreakdown = tc.breakdownEven(
          plan.months,
          `${tc.rsPrefix} ${formatNumber(amt)}`
        );
      }
    }

    return {
      costVal,
      totalBill,
      myProfit,
      advanceVal,
      advanceExceedsTotal,
      remaining,
      monthlyAmount:
        plan.months === 1 ? plan.lastInstallment : plan.regularAmount || monthlyAmount,
      plan,
      monthsBreakdown,
    };
  }, [costEval, profitEval, advanceEval, row4Eval, profitMode, tc]);

  const getFieldMode = useCallback(
    (field: ActiveField): 'money' | 'percent' => {
      if (field === 'profit' && profitMode === 'percent') return 'percent';
      return 'money';
    },
    [profitMode]
  );

  const getSetter = (field: ActiveField) => {
    switch (field) {
      case 'cost':
        return setCostRaw;
      case 'profit':
        return setProfitRaw;
      case 'advance':
        return setAdvanceRaw;
      case 'row4':
        return setRow4Raw;
    }
  };

  const evaluateFieldInPlace = useCallback(
    (field: ActiveField) => {
      const setter = getSetter(field);
      const mode = getFieldMode(field);
      setter((prev) => {
        if (!prev) return prev;
        const res = evaluateCalcExpression(prev);
        if (!res.valid || res.value === null) return prev;
        return formatEvaluatedFieldValue(res.value, mode);
      });
    },
    [getFieldMode]
  );

  const activeRawValue =
    activeField === 'cost'
      ? costRaw
      : activeField === 'profit'
        ? profitRaw
        : activeField === 'advance'
          ? advanceRaw
          : row4Raw;

  const handleDigiKeypadPress = useCallback(
    (key: DigiKeypadKey) => {
      if (key === 'M+' || key === 'M-') return;

      if (key === '=') {
        evaluateFieldInPlace(activeField);
        replaceNextRef.current = true;
        return;
      }

      if (key === 'ENTER') {
        evaluateFieldInPlace(activeField);
        replaceNextRef.current = true;
        setActiveField((prev) => {
          const idx = FIELD_ORDER.indexOf(prev);
          if (idx >= 0 && idx < FIELD_ORDER.length - 1) {
            return FIELD_ORDER[idx + 1];
          }
          return prev;
        });
        return;
      }

      const setter = getSetter(activeField);
      const replaceNow = replaceNextRef.current;
      replaceNextRef.current = false;
      setter((prev) => applyCalcKeyWithReplace(prev, key, replaceNow).value);
    },
    [activeField, evaluateFieldInPlace]
  );

  const handleReset = () => {
    setCostRaw('');
    setProfitRaw('');
    setAdvanceRaw('');
    setRow4Raw('');
    setItemNote('');
    setProfitMode('rs');
    replaceNextRef.current = true;
    setActiveField('cost');
  };

  const canSendQuote =
    calc.totalBill > 0 &&
    !calc.advanceExceedsTotal &&
    (calc.remaining === 0 || calc.plan.months > 0);

  const canSaveToLedger = Boolean(selectedCustomer) && canSendQuote && !saving;

  const whatsappQuoteHref = useMemo(() => {
    if (!canSendQuote) return '#';
    const msg = buildWhatsAppCalculatorQuoteMessage(
      {
        customerName: selectedCustomer?.name,
        itemNote: itemNote.trim() || undefined,
        totalBill: calc.totalBill,
        advance: calc.advanceVal,
        monthlyInstallment: calc.monthlyAmount,
        monthsText: calc.monthsBreakdown,
        shopName: business.name,
        shopPhone: business.phone,
      },
      lang
    );
    const phone = selectedCustomer ? getCustomerWhatsAppPhone(selectedCustomer) : undefined;
    return buildWhatsAppUrl(phone, msg);
  }, [canSendQuote, selectedCustomer, itemNote, calc, business.name, business.phone, lang]);

  const handleSaveToLedger = async () => {
    if (!selectedCustomer) {
      onShowToast(tc.errSelectCustomer, true);
      return;
    }
    if (calc.totalBill <= 0) {
      onShowToast(tc.errCostOrTotal, true);
      return;
    }
    if (calc.advanceExceedsTotal) {
      onShowToast(tc.errAdvanceTooHigh, true);
      return;
    }
    if (calc.remaining > 0 && calc.monthlyAmount <= 0) {
      onShowToast(tc.errMonthlyOrMonths, true);
      return;
    }

    const today = getTodayISO();
    const firstDue = addMonthsISO(today, 1);
    const summary = computeCustomerLedger(selectedCustomer, ledgerEntries, today);
    const currentBalance = summary.balance;

    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    const gaveId = generateId('le');

    const costPriceValue = calc.costVal > 0 ? calc.costVal : undefined;
    const markupValue =
      costPriceValue !== undefined ? calc.totalBill - costPriceValue : undefined;

    const gaveEntry: LedgerEntry = {
      id: gaveId,
      businessId: business.id,
      customerId: selectedCustomer.id,
      type: 'gave_installment',
      amount: calc.totalBill,
      costPrice: costPriceValue,
      markupAmount: markupValue,
      installmentMonths: calc.plan.months > 0 ? calc.plan.months : undefined,
      date: today,
      note: itemNote.trim() || undefined,
      previousBalance: currentBalance,
      advanceAmount: calc.advanceVal,
      monthlyInstallmentSnapshot: calc.monthlyAmount > 0 ? calc.monthlyAmount : undefined,
      firstDueDate: calc.remaining > 0 ? firstDue : undefined,
      createdAt: nowISO,
      updatedAt: nowISO,
      deletedAt: null,
    };

    const entries: LedgerEntry[] = [gaveEntry];
    let receiptNo: string | undefined;

    if (calc.advanceVal > 0) {
      receiptNo = formatReceiptNo(nextReceiptSeq, today, deviceId);
      const advNowISO = new Date(nowMs + 500).toISOString();
      entries.push({
        id: generateId('le_adv'),
        businessId: business.id,
        customerId: selectedCustomer.id,
        type: 'got',
        amount: calc.advanceVal,
        date: today,
        method: 'cash',
        isAdvance: true,
        linkedEntryId: gaveId,
        receiptNo,
        note: itemNote.trim() || undefined,
        createdAt: advNowISO,
        updatedAt: advNowISO,
        deletedAt: null,
      });
    }

    const updatedCustomer: Customer = {
      ...selectedCustomer,
      updatedAt: selectedCustomer.updatedAt,
      deletedAt: selectedCustomer.deletedAt ?? null,
    };

    const billSummary: BillSummaryParams = {
      customerName: selectedCustomer.name,
      customerPhone: getCustomerWhatsAppPhone(selectedCustomer),
      itemNote: itemNote.trim() || undefined,
      date: today,
      receiptNo,
      isSale: true,
      previousBalance: currentBalance,
      thisSale: calc.totalBill,
      paymentReceived: calc.advanceVal > 0 ? calc.advanceVal : undefined,
      totalDueNow: currentBalance + calc.remaining,
      showPreviousBalanceBreakdown: currentBalance !== 0 || summary.salesCount > 0,
      monthlyInstallment: calc.monthlyAmount > 0 ? calc.monthlyAmount : undefined,
      nextDueDate: calc.remaining > 0 ? firstDue : undefined,
      shopName: business.name,
      shopPhone: business.phone,
      shopAddress: business.address,
    };

    setSaving(true);
    try {
      await onSaveEntries({
        entries,
        updatedCustomer,
        receiptCountDelta: calc.advanceVal > 0 ? 1 : 0,
        billSummary,
      });
    } finally {
      setSaving(false);
    }
  };

  const profitFieldLabel = profitMode === 'final' ? tc.finalPriceRow : tc.profitRow;

  const formatRs = (amount: number) => {
    const sign = amount < 0 ? '-' : '';
    return `${sign}${tc.rsPrefix} ${formatNumber(Math.abs(amount))}`;
  };

  const renderFieldValue = (
    raw: string,
    evalRes: ReturnType<typeof evaluateCalcExpression>,
    mode: 'money' | 'percent',
    accentText?: boolean
  ) => {
    const isExpr = hasCalcOperator(raw);
    const hasLiveResult = isExpr && evalRes.valid && evalRes.value !== null;

    if (!raw) {
      const placeholder = mode === 'percent' ? '0%' : `${tc.rsPrefix} 0`;
      return (
        <div className="text-right shrink-0" dir="ltr">
          <span className="text-sm sm:text-base font-bold font-num text-[#94A3B8]">
            {placeholder}
          </span>
        </div>
      );
    }

    if (isExpr) {
      const tokens = tokenizeForDisplay(raw);
      const liveText = hasLiveResult
        ? mode === 'percent'
          ? `= ${Math.max(0, Math.round(evalRes.value! * 100) / 100)}%`
          : `= ${formatNumber(Math.max(0, Math.round(evalRes.value!)))}`
        : null;

      return (
        <div className="text-right min-w-0 max-w-[54%] shrink" dir="ltr">
          <div className="text-sm font-bold font-num text-[#0F1F1A] truncate leading-tight">
            {mode === 'money' && (
              <span className="text-[#4A5D56] font-semibold mr-1">{tc.rsPrefix}</span>
            )}
            {tokens.map((tok, idx) =>
              tok.type === 'operator' ? (
                <span key={idx} className="text-[#D97706] font-extrabold px-0.5">
                  {tok.value}
                </span>
              ) : (
                <span key={idx}>{tok.value}</span>
              )
            )}
            {mode === 'percent' && <span className="text-[#4A5D56] ml-0.5">%</span>}
          </div>
          {liveText && (
            <div className="text-[11px] font-bold font-num text-[var(--theme-primary)] leading-tight">
              {liveText}
            </div>
          )}
        </div>
      );
    }

    const formatted = formatPlainNumberWithCommas(raw);
    const displayStr =
      mode === 'percent' ? `${formatted}%` : `${tc.rsPrefix} ${formatted}`;

    return (
      <div className="text-right shrink-0" dir="ltr">
        <span
          className={`text-sm sm:text-base font-bold font-num ${
            accentText ? 'text-[var(--theme-primary)]' : 'text-[#0F1F1A]'
          }`}
        >
          {displayStr}
        </span>
      </div>
    );
  };

  const monthsCellValue =
    calc.totalBill > 0 && calc.remaining === 0 && !calc.advanceExceedsTotal
      ? tc.paidInFullLabel
      : calc.plan.months > 0
        ? calc.monthsBreakdown
        : '0';

  const myProfitCellValue =
    calc.myProfit !== null ? formatRs(calc.myProfit) : `${tc.rsPrefix} 0`;

  const activeFieldLabel =
    activeField === 'cost'
      ? tc.costPriceRow
      : activeField === 'profit'
        ? profitFieldLabel
        : activeField === 'advance'
          ? tc.advanceRow
          : tc.monthlyRow;

  const activeFieldEval =
    activeField === 'cost'
      ? costEval
      : activeField === 'profit'
        ? profitEval
        : activeField === 'advance'
          ? advanceEval
          : row4Eval;

  const activeFieldMode = getFieldMode(activeField);
  const activeIsExpr = hasCalcOperator(activeRawValue);
  const activeHasLiveVal =
    activeIsExpr && activeFieldEval.valid && activeFieldEval.value !== null;

  const activeMainNumber = (() => {
    if (!activeRawValue) return '0';
    if (activeIsExpr) {
      if (activeHasLiveVal) {
        if (activeFieldMode === 'percent') {
          return String(Math.max(0, Math.round(activeFieldEval.value! * 100) / 100));
        }
        return formatNumber(Math.max(0, Math.round(activeFieldEval.value!)));
      }
      return formatPlainNumberWithCommas(activeRawValue);
    }
    return formatPlainNumberWithCommas(activeRawValue);
  })();

  const activePrefix = activeFieldMode === 'money' ? tc.rsPrefix : '';
  const activeSuffix = activeFieldMode === 'percent' ? '%' : '';
  const activeReadoutCombined = `${activePrefix ? `${activePrefix} ` : ''}${activeMainNumber}${activeSuffix}`;
  const activeReadoutSizeClass = getLargeReadoutSizeClass(activeReadoutCombined);

  const mainMonthlyStr = formatRs(calc.monthlyAmount);
  const mainMonthlySizeClass =
    mainMonthlyStr.length <= 13
      ? 'text-[28px] sm:text-[32px]'
      : mainMonthlyStr.length <= 16
        ? 'text-[24px] sm:text-[28px]'
        : 'text-[20px] sm:text-[24px]';

  const getTileValueSizeClass = (val: string) => {
    if (val.length <= 12) return 'text-[18px] sm:text-[20px]';
    if (val.length <= 16) return 'text-[15px] sm:text-[17px]';
    return 'text-[13px] sm:text-[15px]';
  };

  const totalBillStr = formatRs(calc.totalBill);
  const remainingStr = formatRs(calc.remaining);

  const actionButtonsBar = (
    <div className="grid grid-cols-3 gap-1.5">
      {canSendQuote ? (
        <a
          href={whatsappQuoteHref}
          target="_blank"
          rel="noopener noreferrer"
          className="calc-tight-line min-h-[42px] px-1.5 rounded-lg border border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)] text-[11px] font-bold hover:bg-[#D1FAE5] flex items-center justify-center gap-1 text-center leading-tight"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{tc.sendQuoteWhatsAppBtn}</span>
        </a>
      ) : (
        <button
          type="button"
          disabled
          className="calc-tight-line min-h-[42px] px-1.5 rounded-lg border border-[#DDE5E1] bg-white text-[#94A3B8] text-[11px] font-bold flex items-center justify-center gap-1 text-center leading-tight opacity-60"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{tc.sendQuoteWhatsAppBtn}</span>
        </button>
      )}

      <button
        type="button"
        disabled={!canSaveToLedger}
        onClick={handleSaveToLedger}
        className="calc-tight-line min-h-[42px] px-1.5 rounded-lg bg-[var(--theme-primary)] text-white text-[11px] font-bold hover:bg-[var(--theme-primary-dark)] active:scale-[0.98] transition flex items-center justify-center gap-1 text-center leading-tight disabled:opacity-40"
      >
        <Save className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{saving ? t.saving : tc.saveToLedgerBtn}</span>
      </button>

      <button
        type="button"
        onClick={handleReset}
        className="calc-tight-line min-h-[42px] px-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#334155] text-[11px] font-bold hover:bg-[#F1F5F3] flex items-center justify-center gap-1 text-center leading-tight"
      >
        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{tc.resetBtn}</span>
      </button>
    </div>
  );

  return (
    <div className="calc-compact relative flex flex-col h-[calc(100dvh-55px-env(safe-area-inset-top,0px))] lg:h-[calc(100dvh-96px)] w-full max-w-full lg:max-w-4xl lg:mx-auto lg:rounded-2xl lg:border lg:border-[#DDE5E1] lg:shadow-sm bg-[#F7F9F8] overflow-hidden select-none">
      {/* TOP BAR (shrink-0): Compact Customer Bar with Back & Note button */}
      <div className="shrink-0 bg-white border-b border-[#DDE5E1] px-2.5 py-1 flex items-center justify-between gap-1.5 min-w-0 min-h-[38px]">
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            onClick={handleHeaderBack}
            aria-label={t.back}
            className="h-9 w-9 rounded-lg flex items-center justify-center text-[#0F1F1A] hover:bg-[#F1F5F3] shrink-0"
          >
            <BackIcon className="w-4 h-4" />
          </button>
          <User className="w-3.5 h-3.5 text-[var(--theme-primary)] shrink-0" />
          <span
            className={`calc-tight-line text-xs font-bold truncate min-w-0 ${
              selectedCustomer ? 'text-[#0F1F1A]' : 'text-[#64748B]'
            }`}
          >
            <bdi className="bidi-plain">
              {selectedCustomer ? selectedCustomer.name : tc.customerNone}
            </bdi>
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {selectedCustomer && (
            <button
              type="button"
              onClick={() => setSelectedCustomerId('')}
              aria-label={tc.clearCustomerBtn}
              className="h-[30px] w-[30px] rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F3]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Small Note Icon Button next to Select Customer */}
          <button
            type="button"
            onClick={() => setNoteModalOpen(true)}
            aria-label={tc.noteCollapsedBtn}
            title={itemNote.trim() || tc.noteCollapsedBtn}
            className={`relative h-[30px] w-[30px] rounded-lg border flex items-center justify-center transition ${
              itemNote.trim()
                ? 'bg-[var(--theme-primary-soft)] border-[var(--theme-primary)] text-[var(--theme-primary)]'
                : 'bg-white border-[#CBD5E1] text-[#4A5D56] hover:bg-[#F1F5F3]'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            {itemNote.trim() && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[var(--theme-primary)] absolute top-1 end-1"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setCustomerSearch('');
              setCustomerPickerOpen(true);
            }}
            className="calc-tight-line h-[30px] px-2 rounded-lg bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] text-[11px] font-bold text-[var(--theme-primary)] hover:bg-[#D1FAE5]"
          >
            {selectedCustomer ? tc.changeCustomerBtn : tc.selectCustomerBtn}
          </button>
        </div>
      </div>

      {/* Body: vertical stack on phone/tablet, side-by-side display + keypad on desktop (1024px+) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
      {/* FLEXIBLE SCROLLABLE DISPLAY ZONE: Result Header + Active Field Big Display + 4 Tap-Target Rows */}
      <div
        ref={scrollRef}
        style={
          isCompactDevice
            ? { paddingBottom: keypadOpen ? keypadHeight + 20 : 88 }
            : undefined
        }
        className="flex-1 min-h-0 overflow-y-auto bg-[#F7F9F8]"
      >
        {/* Dark Green Result Display: Large Monthly Installment (28-32px) + 4 Readable Tiles */}
        <div className="bg-[#0F2A22] text-white px-3 py-2.5 space-y-2">
          {/* Big Monthly Installment on one line */}
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <span className="calc-tight-line text-[13px] sm:text-sm font-semibold text-[#A7F3D0] truncate">
              {tc.monthlyInstallmentBig}
            </span>
            <span
              className={`${mainMonthlySizeClass} font-extrabold font-num tracking-tight text-white shrink-0 whitespace-nowrap leading-none`}
              dir="ltr"
            >
              {mainMonthlyStr}
            </span>
          </div>

          {/* 2-column grid with 4 readable tiles (Total bill, Remaining, Months, My profit) */}
          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/15">
            <div className="rounded-lg bg-white/8 px-2.5 py-1.5 min-w-0">
              <p className="calc-tight-line text-[12px] sm:text-[13px] font-medium text-[#A7F3D0]/90 truncate leading-snug">
                {tc.formulaTotalBill}
              </p>
              <p
                className={`${getTileValueSizeClass(totalBillStr)} font-bold font-num text-white whitespace-nowrap truncate leading-tight mt-0.5`}
                dir="ltr"
              >
                {totalBillStr}
              </p>
            </div>

            <div className="rounded-lg bg-white/8 px-2.5 py-1.5 min-w-0">
              <p className="calc-tight-line text-[12px] sm:text-[13px] font-medium text-[#A7F3D0]/90 truncate leading-snug">
                {tc.formulaRemaining}
              </p>
              <p
                className={`${getTileValueSizeClass(remainingStr)} font-bold font-num text-white whitespace-nowrap truncate leading-tight mt-0.5`}
                dir="ltr"
              >
                {remainingStr}
              </p>
            </div>

            <div className="rounded-lg bg-white/8 px-2.5 py-1.5 min-w-0">
              <p className="calc-tight-line text-[12px] sm:text-[13px] font-medium text-[#A7F3D0]/90 truncate leading-snug">
                {tc.formulaMonths}
              </p>
              <p
                className={`${getTileValueSizeClass(monthsCellValue)} font-bold font-num text-[#FDE68A] whitespace-nowrap truncate leading-tight mt-0.5`}
                dir="ltr"
              >
                {monthsCellValue}
              </p>
            </div>

            <div className="rounded-lg bg-white/8 px-2.5 py-1.5 min-w-0">
              <p className="calc-tight-line text-[12px] sm:text-[13px] font-medium text-[#A7F3D0]/90 truncate leading-snug">
                {tc.formulaMyProfit}
              </p>
              <p
                className={`${getTileValueSizeClass(myProfitCellValue)} font-bold font-num whitespace-nowrap truncate leading-tight mt-0.5 ${
                  calc.myProfit !== null && calc.myProfit < 0
                    ? 'text-[#FCA5A5]'
                    : 'text-[#6EE7B7]'
                }`}
                dir="ltr"
              >
                {myProfitCellValue}
              </p>
            </div>
          </div>

          {/* Orange Warning when months > 36 (does NOT block saving) */}
          {calc.plan.months > 36 && (
            <div
              role="alert"
              className="rounded-md bg-[#92400E]/90 border border-[#F59E0B] px-2.5 py-1 text-xs font-semibold text-[#FEF3C7] flex items-center gap-1.5 leading-snug"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#FCD34D] shrink-0" />
              <span className="min-w-0 truncate">
                {t.gaveSheet.longPlanWarning(
                  calc.plan.months,
                  Math.floor(calc.plan.months / 12),
                  calc.plan.months % 12
                )}
              </span>
            </div>
          )}

          {/* Advance exceeds total warning */}
          {calc.advanceExceedsTotal && (
            <div
              role="alert"
              className="rounded-md bg-[#991B1B]/90 border border-[#FCA5A5] px-2.5 py-1 text-xs font-semibold text-[#FEE2E2] leading-snug"
            >
              {tc.errAdvanceTooHigh}
            </div>
          )}
        </div>

        {/* ACTIVE FIELD LARGE DISPLAY (always LTR): field label + ~20px grey expression line + 44-52px bold auto-shrinking number */}
        <div
          ref={activeDisplayWrapRef}
          className={`px-2.5 pt-2 pb-1 bg-[#F7F9F8] ${
            isCompactDevice && keypadOpen ? 'sticky top-0 z-10' : ''
          }`}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              replaceNextRef.current = true;
              if (isCompactDevice) showKeypad();
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && isCompactDevice) {
                replaceNextRef.current = true;
                showKeypad();
              }
            }}
            dir="ltr"
            className="rounded-2xl bg-white border-2 border-[var(--theme-primary)] ring-2 ring-[var(--theme-primary)]/15 px-3.5 py-2 shadow-2xs cursor-pointer"
          >
            <input
              type="text"
              inputMode="none"
              readOnly
              tabIndex={-1}
              aria-label={activeFieldLabel}
              value={activeRawValue}
              className="sr-only"
            />
            <div className="flex items-center justify-between gap-2 min-h-[22px]">
              <span className="calc-tight-line text-xs font-bold text-[var(--theme-primary)] truncate">
                <bdi className="bidi-plain">{activeFieldLabel}</bdi>
              </span>
              {activeRawValue ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    replaceNextRef.current = false;
                    getSetter(activeField)('');
                  }}
                  aria-label={t.gaveSheet.clearAmountAria}
                  className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>

            {/* Grey expression line (~20px) */}
            <div className="min-h-[24px] w-full text-right overflow-x-auto whitespace-nowrap">
              {activeIsExpr ? (
                <span className="text-[19px] sm:text-[20px] font-semibold font-num text-[#64748B] leading-tight">
                  {renderFormattedExpressionTokens(activeRawValue)}
                  {activeSuffix ? <span className="ml-0.5">{activeSuffix}</span> : null}
                </span>
              ) : (
                <span className="text-[19px] sm:text-[20px] font-num text-transparent select-none leading-tight">
                  0
                </span>
              )}
            </div>

            {/* Large bold current number (44-52px, auto-shrinking, thousands separators) */}
            <div className="w-full flex items-baseline justify-end gap-1.5 min-w-0 overflow-hidden">
              {activePrefix ? (
                <span
                  className={`text-xl sm:text-2xl font-extrabold font-num shrink-0 leading-none ${
                    activeRawValue ? 'text-[var(--theme-primary)]' : 'text-[#94A3B8]'
                  }`}
                >
                  {activePrefix}
                </span>
              ) : null}
              <span
                className={`${activeReadoutSizeClass} font-extrabold font-num tracking-tight whitespace-nowrap leading-none ${
                  activeRawValue ? 'text-[#0F1F1A]' : 'text-[#94A3B8]'
                }`}
              >
                {activeMainNumber}
                {activeSuffix}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Simple Tap-Target Field Rows (active row highlights without duplicating value from large display) */}
        <div className="px-2.5 pt-1 pb-2 space-y-1.5">
          {/* Row 1: Cost price of goods */}
          <div
            ref={(el) => {
              rowRefs.current.cost = el;
            }}
            role="button"
            tabIndex={0}
            aria-pressed={activeField === 'cost'}
            onClick={() => selectField('cost')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectField('cost');
            }}
            className={`rounded-xl border px-2.5 py-1 min-h-[42px] flex items-center justify-between gap-2 cursor-pointer transition ${
              activeField === 'cost'
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] ring-2 ring-[var(--theme-primary)]/20'
                : 'border-[#DDE5E1] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-5 h-5 rounded-md bg-[#E9EFEC] text-[#334155] font-bold font-num text-[10px] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {tc.rsPrefix}
              </span>
              <span
                className={`calc-tight-line text-xs font-bold truncate ${
                  activeField === 'cost' ? 'text-[var(--theme-primary)]' : 'text-[#334155]'
                }`}
              >
                {tc.costPriceRow}
              </span>
            </div>
            {activeField === 'cost' ? (
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--theme-primary)] shrink-0"
              />
            ) : (
              renderFieldValue(costRaw, costEval, 'money')
            )}
          </div>

          {/* Row 2: + Profit (or = Final price) with Rs / % / Final switch */}
          <div
            ref={(el) => {
              rowRefs.current.profit = el;
            }}
            role="button"
            tabIndex={0}
            aria-pressed={activeField === 'profit'}
            onClick={() => selectField('profit')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectField('profit');
            }}
            className={`rounded-xl border px-2.5 py-1 min-h-[42px] flex items-center justify-between gap-1.5 cursor-pointer transition ${
              activeField === 'profit'
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] ring-2 ring-[var(--theme-primary)]/20'
                : 'border-[#DDE5E1] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-5 h-5 rounded-md bg-[#D1FAE5] text-[var(--theme-primary-text)] font-bold font-num text-xs flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {profitMode === 'final' ? '=' : '+'}
              </span>
              <span
                className={`calc-tight-line text-xs font-bold truncate ${
                  activeField === 'profit' ? 'text-[var(--theme-primary)]' : 'text-[#334155]'
                }`}
              >
                {profitFieldLabel}
              </span>
              <div
                className="inline-flex items-center rounded-md bg-[#E9EFEC] p-0.5 shrink-0"
                dir="ltr"
                onClick={(e) => e.stopPropagation()}
              >
                {(
                  [
                    ['rs', tc.switchRs],
                    ['percent', tc.switchPercent],
                    ['final', tc.switchFinalPrice],
                  ] as const
                ).map(([modeKey, label]) => (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => {
                      setProfitMode(modeKey);
                      setProfitRaw('');
                      selectField('profit');
                    }}
                    className={`calc-tight-line min-h-[24px] px-1.5 rounded text-[10px] font-bold transition whitespace-nowrap ${
                      profitMode === modeKey
                        ? 'bg-[var(--theme-primary)] text-white'
                        : 'text-[#334155] hover:text-[#0F1F1A]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {activeField === 'profit' ? (
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--theme-primary)] shrink-0"
              />
            ) : (
              renderFieldValue(
                profitRaw,
                profitEval,
                profitMode === 'percent' ? 'percent' : 'money'
              )
            )}
          </div>

          {/* Row 3: − Advance (optional) */}
          <div
            ref={(el) => {
              rowRefs.current.advance = el;
            }}
            role="button"
            tabIndex={0}
            aria-pressed={activeField === 'advance'}
            onClick={() => selectField('advance')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectField('advance');
            }}
            className={`rounded-xl border px-2.5 py-1 min-h-[42px] flex items-center justify-between gap-2 cursor-pointer transition ${
              activeField === 'advance'
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] ring-2 ring-[var(--theme-primary)]/20'
                : 'border-[#DDE5E1] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-5 h-5 rounded-md bg-[#FEE2E2] text-[#991B1B] font-bold font-num text-xs flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                −
              </span>
              <span
                className={`calc-tight-line text-xs font-bold truncate ${
                  activeField === 'advance' ? 'text-[var(--theme-primary)]' : 'text-[#334155]'
                }`}
              >
                {tc.advanceRow}
              </span>
            </div>
            {activeField === 'advance' ? (
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--theme-primary)] shrink-0"
              />
            ) : (
              renderFieldValue(advanceRaw, advanceEval, 'money')
            )}
          </div>

          {/* Row 4: ÷ Monthly installment (months are always calculated from monthly installment) */}
          <div
            ref={(el) => {
              rowRefs.current.row4 = el;
            }}
            role="button"
            tabIndex={0}
            aria-pressed={activeField === 'row4'}
            onClick={() => selectField('row4')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectField('row4');
            }}
            className={`rounded-xl border px-2.5 py-1 min-h-[42px] flex items-center justify-between gap-2 cursor-pointer transition ${
              activeField === 'row4'
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] ring-2 ring-[var(--theme-primary)]/20'
                : 'border-[#DDE5E1] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-5 h-5 rounded-md bg-[#FEF3C7] text-[#92400E] font-bold font-num text-xs flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                ÷
              </span>
              <span
                className={`calc-tight-line text-xs font-bold truncate ${
                  activeField === 'row4' ? 'text-[var(--theme-primary)]' : 'text-[#334155]'
                }`}
              >
                {tc.monthlyRow}
              </span>
            </div>
            {activeField === 'row4' ? (
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--theme-primary)] shrink-0"
              />
            ) : (
              renderFieldValue(row4Raw, row4Eval, 'money', true)
            )}
          </div>
        </div>

        {/* On phones/tablets: Action buttons scroll cleanly with the form so nothing is obscured when keypad is hidden */}
        {isCompactDevice && (
          <div className="px-2.5 pt-1 pb-2">{actionButtonsBar}</div>
        )}
      </div>

      {/* DESKTOP LAYOUT: Action bar with compact Hide/Show toggle above keypad (keyboard stays active when hidden) */}
      {!isCompactDevice && (
        <div className="shrink-0 flex flex-col lg:w-[380px] lg:border-s lg:border-[#DDE5E1] lg:bg-white lg:justify-end">
          <div className="shrink-0 bg-white border-t border-[#DDE5E1] lg:border-t-0 px-2 py-1.5 lg:p-3 space-y-1.5">
            {actionButtonsBar}
            <button
              type="button"
              onClick={() => setDesktopKeypadOpen((prev) => !prev)}
              aria-expanded={desktopKeypadOpen}
              className="w-full min-h-[28px] px-2 rounded-lg border border-[#DDE5E1] bg-[#F7F9F8] hover:bg-[var(--theme-primary-soft)] text-[11px] font-bold text-[#334155] flex items-center justify-center gap-1.5 transition"
            >
              {desktopKeypadOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  <span>{tc.hideKeypadBtn}</span>
                </>
              ) : (
                <>
                  <Calculator className="w-3.5 h-3.5 shrink-0 text-[var(--theme-primary)]" />
                  <span>{tc.showKeypadBtn}</span>
                </>
              )}
            </button>
          </div>
          <DigiCalculatorKeypad
            accent="green"
            compact
            desktopCompact
            showDesktopToggle={false}
            hidden={!desktopKeypadOpen}
            activeRawValue={activeRawValue}
            onKeyPress={handleDigiKeypadPress}
            onRecallMemory={(valStr) => {
              replaceNextRef.current = true;
              getSetter(activeField)(valStr);
            }}
            enableKeyboard={!customerPickerOpen && !noteModalOpen}
            backspaceAriaLabel={t.pin.backspaceLabel}
            enterAriaLabel={tc.keyNext}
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
              <span>{tc.hideKeypadBtn}</span>
            </button>
          </div>
          <DigiCalculatorKeypad
            accent="green"
            compact
            desktopCompact
            showDesktopToggle={false}
            activeRawValue={activeRawValue}
            onKeyPress={handleDigiKeypadPress}
            onRecallMemory={(valStr) => {
              replaceNextRef.current = true;
              getSetter(activeField)(valStr);
            }}
            enableKeyboard={!customerPickerOpen && !noteModalOpen}
            backspaceAriaLabel={t.pin.backspaceLabel}
            enterAriaLabel={tc.keyNext}
          />
        </div>
      )}

      {/* PHONE / TABLET FLOATING "SHOW KEYPAD" BUTTON WHEN HIDDEN */}
      {isCompactDevice && !effectiveKeypadOpen && (
        <button
          type="button"
          onClick={showKeypad}
          className="absolute bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 min-h-[44px] px-4 rounded-full bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg inline-flex items-center gap-2 transition whitespace-nowrap"
        >
          <Calculator className="w-4 h-4 shrink-0" />
          <span>{tc.showKeypadBtn}</span>
        </button>
      )}

      {/* Customer Picker Modal */}
      {customerPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#EBF0EE] flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-base font-bold text-[#0F1F1A]">
                {tc.selectCustomerModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setCustomerPickerOpen(false)}
                aria-label={t.close}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-[#EBF0EE] shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#4A5D56] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={pickerSearchRef}
                  type="text"
                  autoFocus
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  onKeyDown={onPickerSearchKeyDown}
                  placeholder={tc.searchCustomerPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-[#F7F9F8] ps-9 pe-3 text-base focus:outline-none focus:border-[var(--theme-primary)] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#EBF0EE] pb-safe-modal">
              <button
                ref={setPickerRowRef(0)}
                type="button"
                onClick={() => {
                  setSelectedCustomerId('');
                  setCustomerPickerOpen(false);
                }}
                onKeyDown={onPickerRowKeyDown(0)}
                className={`w-full px-4 py-3 text-start text-sm font-semibold flex items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)] ${
                  !selectedCustomerId
                    ? 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary)]'
                    : 'text-[#4A5D56] hover:bg-[#F7F9F8]'
                }`}
              >
                <span>{tc.noCustomerOption}</span>
              </button>

              {filteredCustomers.map((c, idx) => (
                <button
                  key={c.id}
                  ref={setPickerRowRef(idx + 1)}
                  type="button"
                  onClick={() => {
                    setSelectedCustomerId(c.id);
                    setCustomerPickerOpen(false);
                  }}
                  onKeyDown={onPickerRowKeyDown(idx + 1)}
                  className={`w-full px-4 py-3 text-start flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)] ${
                    selectedCustomerId === c.id
                      ? 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary)]'
                      : 'hover:bg-[#F7F9F8]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F1F1A] truncate">
                      <bdi className="bidi-plain">{c.name}</bdi>
                    </p>
                    {c.phone && (
                      <p className="text-xs font-num text-[#4A5D56]" dir="ltr">
                        {c.phone}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Optional Note Input Sheet */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setNoteModalOpen(false);
            }}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-5 pb-safe-modal shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F1F1A]">{tc.noteModalTitle}</h3>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                aria-label={t.close}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              dir="auto"
              autoFocus
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              placeholder={tc.notePlaceholder}
              className="bidi-plain w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
            />

            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)]"
              >
                {t.save}
              </button>
              {itemNote && (
                <button
                  type="button"
                  onClick={() => {
                    setItemNote('');
                    setNoteModalOpen(false);
                  }}
                  className="min-h-[46px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#B91C1C]"
                >
                  {tc.clearCustomerBtn}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
