import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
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
import { getTopOpenDialog } from '../utils/desktopShortcuts';
import {
  type BillSummaryParams,
  addMonthsISO,
  calculateGaveInstallmentPlan,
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
import {
  addDaysLocalISO,
  getValidDateBounds,
  isValidAppDateISO,
} from '../utils/localDate';
import { AddItemsSheet } from './AddItemsSheet';
import {
  computeBillItemsTotalCost,
  getBillItemsCostSignature,
} from '../utils/stock';
import type { BusinessItemSuggestion } from '../utils/itemSuggestions';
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

interface IGaveSheetProps {
  open: boolean;
  lang: Language;
  business: Business;
  customer: Customer;
  currentBalance: number;
  existingSalesCount: number;
  nextReceiptSeq: number;
  deviceId?: string;
  walletLinkEnabled?: boolean;
  walletAccounts?: WalletAccount[];
  defaultWalletAccountId?: string;
  itemSuggestions?: BusinessItemSuggestion[];
  stockItems?: StockItem[];
  ledgerEntries?: LedgerEntry[];
  supplierEntries?: SupplierEntry[];
  editingEntry?: (LedgerEntry & { balanceBefore?: number }) | null;
  linkedAdvanceEntry?: LedgerEntry | null;
  initialWalletAccountId?: string | null;
  onSaveEntries: (params: {
    entries: LedgerEntry[];
    updatedCustomer: Customer;
    receiptCountDelta: number;
    billSummary: BillSummaryParams;
    walletAccountId?: string | null;
  }) => Promise<void>;
  onSaveEdit?: (params: {
    entry: LedgerEntry;
    linkedAdvanceToUpsert?: LedgerEntry;
    linkedAdvanceIdsToDelete?: string[];
    receiptCountDelta: number;
    walletAccountId?: string | null;
  }) => Promise<void>;
  onClose: () => void;
}

type SaleMode = 'cash' | 'udhaar' | 'installments';
type ActiveField = 'amount' | 'cost' | 'advance' | 'monthly';

export const IGaveSheet: React.FC<IGaveSheetProps> = ({
  open,
  lang,
  business,
  customer,
  currentBalance,
  existingSalesCount,
  nextReceiptSeq,
  deviceId,
  walletLinkEnabled = false,
  walletAccounts = [],
  defaultWalletAccountId,
  itemSuggestions = [],
  stockItems = [],
  ledgerEntries = [],
  supplierEntries = [],
  editingEntry = null,
  linkedAdvanceEntry = null,
  initialWalletAccountId,
  onSaveEntries,
  onSaveEdit,
  onClose,
}) => {
  const t = getTranslations(lang);
  const tg = t.gaveSheet;
  const dir = getLanguageDir(lang);
  const isRtl = dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ChevronNextIcon = isRtl ? ChevronLeft : ChevronRight;
  const today = getTodayISO();
  const dateBounds = getValidDateBounds();

  const [activeField, setActiveField] = useState<ActiveField>('amount');
  const [amountRaw, setAmountRaw] = useState('');
  const [costRaw, setCostRaw] = useState('');
  const [items, setItems] = useState<EntryItem[]>([]);
  const [itemsSheetOpen, setItemsSheetOpen] = useState(false);
  const [note, setNote] = useState('');
  const [noteFocused, setNoteFocused] = useState(false);
  const [saleDate, setSaleDate] = useState(() => today);
  const [showSaleDatePicker, setShowSaleDatePicker] = useState(false);
  const [moreDetailsOpen, setMoreDetailsOpen] = useState(false);
  const [mode, setMode] = useState<SaleMode>('installments');
  const [udhaarPromiseDate, setUdhaarPromiseDate] = useState(() => addDaysLocalISO(today, 15));
  const [udhaarPromiseDateManual, setUdhaarPromiseDateManual] = useState(false);
  const [showUdhaarDatePicker, setShowUdhaarDatePicker] = useState(false);
  const [advanceRaw, setAdvanceRaw] = useState('');
  const [monthlyRaw, setMonthlyRaw] = useState('');
  const [firstDueDate, setFirstDueDate] = useState(() => addMonthsISO(today, 1));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedWalletAccountId, setSelectedWalletAccountId] = useState<string | null>(
    defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID
  );
  const [mismatchModalOpen, setMismatchModalOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const initialMonthlyRef = useRef('');
  const editInitialSnapshotRef = useRef('');
  const costManuallyEditedRef = useRef(false);
  const initialItemsCostSigRef = useRef('');
  const isEditMode = Boolean(editingEntry);
  const isImportedEdit = Boolean(
    editingEntry &&
      (editingEntry.source === 'digikhata_import' ||
        editingEntry.id.startsWith('le_dk_'))
  );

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
  const lastSessionKeyRef = useRef<string | null>(null);
  const replaceNextRef = useRef(true);
  const fieldRefs = useRef<Record<ActiveField, HTMLDivElement | null>>({
    amount: null,
    cost: null,
    advance: null,
    monthly: null,
  });

  useVisualViewportFit(open, dialogRef, undefined, scrollRef);
  const isKeyboardOpen = useIsKeyboardOpen(open && isCompactDevice);

  useEffect(() => {
    if (!open) {
      lastSessionKeyRef.current = null;
      return;
    }
    const sessionKey = editingEntry ? `edit:${editingEntry.id}` : `new:${customer.id}`;
    if (lastSessionKeyRef.current === sessionKey) return;
    lastSessionKeyRef.current = sessionKey;
    const todayStr = getTodayISO();
    setActiveField('amount');
    replaceNextRef.current = true;
    setKeypadOpen(true);

    if (editingEntry) {
      const lockedMode: SaleMode =
        editingEntry.type === 'gave_cash'
          ? 'cash'
          : editingEntry.isUdhaar
            ? 'udhaar'
            : 'installments';
      const initAmt = String(normalizeDecimal(editingEntry.amount));
      const initCost =
        typeof editingEntry.costPrice === 'number' && editingEntry.costPrice > 0
          ? String(normalizeDecimal(editingEntry.costPrice))
          : '';
      const initItems = editingEntry.items
        ? editingEntry.items.map((it) => ({ ...it }))
        : [];
      const initNote = editingEntry.note || '';
      const initDate = isValidAppDateISO(editingEntry.date) ? editingEntry.date : todayStr;
      const initAdvVal = linkedAdvanceEntry
        ? normalizeDecimal(linkedAdvanceEntry.amount)
        : editingEntry.advanceAmount && editingEntry.advanceAmount > 0
          ? normalizeDecimal(editingEntry.advanceAmount)
          : 0;
      const initAdv = initAdvVal > 0 ? String(initAdvVal) : '';
      const initMonthly =
        editingEntry.monthlyInstallmentSnapshot &&
        editingEntry.monthlyInstallmentSnapshot > 0
          ? String(Math.round(editingEntry.monthlyInstallmentSnapshot))
          : '';
      const initFirstDue =
        editingEntry.firstDueDate && isValidAppDateISO(editingEntry.firstDueDate)
          ? editingEntry.firstDueDate
          : addMonthsISO(initDate, 1);
      const initUdhaarPromise =
        editingEntry.firstDueDate && isValidAppDateISO(editingEntry.firstDueDate)
          ? editingEntry.firstDueDate
          : '';
      const isImported =
        editingEntry.source === 'digikhata_import' ||
        editingEntry.id.startsWith('le_dk_');
      const initWalletAcc = isImported
        ? null
        : initialWalletAccountId !== undefined
          ? initialWalletAccountId
          : walletLinkEnabled
            ? defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID
            : null;

      setAmountRaw(initAmt);
      setCostRaw(initCost);
      costManuallyEditedRef.current = false;
      initialItemsCostSigRef.current = getBillItemsCostSignature(initItems);
      setItems(initItems);
      setItemsSheetOpen(false);
      setNote(initNote);
      setNoteFocused(false);
      setSaleDate(initDate);
      setShowSaleDatePicker(false);
      setMoreDetailsOpen(Boolean(initCost));
      setMode(lockedMode);
      setUdhaarPromiseDate(initUdhaarPromise);
      setUdhaarPromiseDateManual(true);
      setShowUdhaarDatePicker(false);
      setAdvanceRaw(initAdv);
      initialMonthlyRef.current = initMonthly;
      setMonthlyRaw(initMonthly);
      setFirstDueDate(initFirstDue);
      setShowDatePicker(false);
      setSelectedWalletAccountId(initWalletAcc);
      setMismatchModalOpen(false);
      setDiscardOpen(false);
      setError('');
      editInitialSnapshotRef.current = JSON.stringify([
        initAmt,
        initCost,
        initItems,
        initNote,
        initDate,
        initAdv,
        initMonthly,
        initFirstDue,
        initUdhaarPromise,
        initWalletAcc,
      ]);
    } else {
      setAmountRaw('');
      setCostRaw('');
      costManuallyEditedRef.current = false;
      initialItemsCostSigRef.current = '';
      setItems([]);
      setItemsSheetOpen(false);
      setNote('');
      setNoteFocused(false);
      setSaleDate(todayStr);
      setShowSaleDatePicker(false);
      setMoreDetailsOpen(false);
      setMode('installments');
      setUdhaarPromiseDate(addDaysLocalISO(todayStr, 15));
      setUdhaarPromiseDateManual(false);
      setShowUdhaarDatePicker(false);
      setAdvanceRaw('');
      const initialMonthly =
        customer.monthlyInstallment && customer.monthlyInstallment > 0
          ? String(Math.round(customer.monthlyInstallment))
          : '';
      initialMonthlyRef.current = initialMonthly;
      setMonthlyRaw(initialMonthly);
      setFirstDueDate(addMonthsISO(todayStr, 1));
      setShowDatePicker(false);
      setSelectedWalletAccountId(
        walletLinkEnabled ? defaultWalletAccountId || DEFAULT_WALLET_ACCOUNT_ID : null
      );
      setMismatchModalOpen(false);
      setDiscardOpen(false);
      setError('');
      editInitialSnapshotRef.current = '';
    }
    if (
      sheetRef.current &&
      !sheetRef.current.contains(document.activeElement)
    ) {
      sheetRef.current.focus({ preventScroll: true });
    }
  }, [
    open,
    customer,
    editingEntry,
    linkedAdvanceEntry,
    initialWalletAccountId,
    setKeypadOpen,
    walletLinkEnabled,
    defaultWalletAccountId,
  ]);

  // Lock background page scrolling while full-screen transaction view is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Scroll active field into view smoothly (accounting for overlaid keypad on phones/tablets)
  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      const el = fieldRefs.current[activeField];
      if (isCompactDevice) {
        if (!keypadOpen) return;
        scrollElementIntoVisibleArea(scrollRef.current, el, keypadHeight, 0, 12);
      } else if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, activeField, isCompactDevice, keypadOpen, keypadHeight]);

  const focusNumericField = useCallback(
    (field: ActiveField) => {
      replaceNextRef.current = true;
      setActiveField(field);
      if (isCompactDevice) {
        showKeypad();
      }
    },
    [isCompactDevice, showKeypad]
  );

  const isDirty =
    open &&
    (isEditMode
      ? JSON.stringify([
          amountRaw,
          costRaw,
          items,
          note,
          saleDate,
          advanceRaw,
          monthlyRaw,
          firstDueDate,
          udhaarPromiseDate,
          selectedWalletAccountId,
        ]) !== editInitialSnapshotRef.current
      : amountRaw.trim() !== '' ||
        costRaw.trim() !== '' ||
        advanceRaw.trim() !== '' ||
        note.trim() !== '' ||
        items.length > 0 ||
        monthlyRaw !== initialMonthlyRef.current);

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

  const evalToRupees = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? Math.max(0, Math.round(res.value)) : 0;
  };

  const evalToAmount = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? normalizeDecimal(Math.max(0, res.value)) : 0;
  };

  const amount = evalToAmount(amountRaw);
  const costPrice = evalToAmount(costRaw);
  const advance = evalToRupees(advanceRaw);
  const monthly = evalToRupees(monthlyRaw);
  const itemsTotal = useMemo(
    () => normalizeDecimal(items.reduce((s, it) => s + it.total, 0)),
    [items]
  );
  const hasItemsMismatch =
    items.length > 0 && itemsTotal > 0 && Math.abs(amount - itemsTotal) > 0.001;
  const estimatedMarkup =
    costPrice > 0 && amount > 0 ? normalizeDecimal(amount - costPrice) : undefined;

  const plan = useMemo(
    () => calculateGaveInstallmentPlan(amount, advance, monthly),
    [amount, advance, monthly]
  );

  const fieldOrder: ActiveField[] = useMemo(() => {
    if (mode === 'installments') {
      return moreDetailsOpen
        ? ['amount', 'advance', 'monthly', 'cost']
        : ['amount', 'advance', 'monthly'];
    }
    return moreDetailsOpen ? ['amount', 'cost'] : ['amount'];
  }, [mode, moreDetailsOpen]);

  const getSetter = (field: ActiveField) => {
    switch (field) {
      case 'amount':
        return setAmountRaw;
      case 'cost':
        return setCostRaw;
      case 'advance':
        return setAdvanceRaw;
      case 'monthly':
        return setMonthlyRaw;
    }
  };

  const activeRawValue =
    activeField === 'amount'
      ? amountRaw
      : activeField === 'cost'
        ? costRaw
        : activeField === 'advance'
          ? advanceRaw
          : monthlyRaw;

  const evaluateFieldInPlace = useCallback((field: ActiveField) => {
    const setter = getSetter(field);
    setter((prev) => {
      if (!prev) return prev;
      const res = evaluateCalcExpression(prev);
      if (!res.valid || res.value === null) return prev;
      return formatEvaluatedFieldValue(res.value, field === 'amount' ? 'decimal' : 'money');
    });
  }, []);

  const handleKeypadPress = useCallback(
    (key: DigiKeypadKey) => {
      if (error) setError('');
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
          const idx = fieldOrder.indexOf(prev);
          if (idx >= 0 && idx < fieldOrder.length - 1) {
            return fieldOrder[idx + 1];
          }
          return prev;
        });
        return;
      }

      if (activeField === 'cost') {
        costManuallyEditedRef.current = true;
      }
      const setter = getSetter(activeField);
      const replaceNow = replaceNextRef.current;
      replaceNextRef.current = false;
      setter((prev) => applyCalcKeyWithReplace(prev, key, replaceNow).value);
    },
    [activeField, error, evaluateFieldInPlace, fieldOrder]
  );

  const selectSaleMode = useCallback(
    (nextMode: SaleMode) => {
      if (isEditMode) return;
      setMode(nextMode);
      setError('');
      if (
        (nextMode === 'cash' || nextMode === 'udhaar') &&
        (activeField === 'advance' || activeField === 'monthly')
      ) {
        replaceNextRef.current = true;
        setActiveField('amount');
      }
    },
    [activeField, isEditMode]
  );

  // You Gave desktop shortcuts (event.code, work even while typing, top dialog only):
  // Alt+1 Cash, Alt+2 Udhaar, Alt+3 Installments, Alt+I Add Items.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.isComposing || e.repeat) return;
      if (itemsSheetOpen || mismatchModalOpen || discardOpen) return;
      if (!dialogRef.current || getTopOpenDialog() !== dialogRef.current) return;

      if (e.code === 'Digit1' && !isEditMode) {
        e.preventDefault();
        e.stopPropagation();
        selectSaleMode('cash');
      } else if (e.code === 'Digit2' && !isEditMode) {
        e.preventDefault();
        e.stopPropagation();
        selectSaleMode('udhaar');
      } else if (e.code === 'Digit3' && !isEditMode) {
        e.preventDefault();
        e.stopPropagation();
        selectSaleMode('installments');
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        e.stopPropagation();
        setItemsSheetOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [open, itemsSheetOpen, mismatchModalOpen, discardOpen, selectSaleMode, isEditMode]);

  if (!open) return null;

  const newTotalDue = currentBalance + plan.remaining;

  const handleSave = async (bypassMismatchWarning = false) => {
    if (savingRef.current || saving) return;
    setError('');
    // Evaluate all fields cleanly before saving
    const finalAmount = evalToAmount(amountRaw);
    const finalCost = evalToAmount(costRaw);
    const finalAdvance = evalToRupees(advanceRaw);
    const finalMonthly = evalToRupees(monthlyRaw);

    if (finalAmount <= 0) {
      setError(tg.errAmountRequired);
      replaceNextRef.current = true;
      setActiveField('amount');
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

    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    const effectiveSaleDate = saleDate || getTodayISO();
    if (!isValidAppDateISO(effectiveSaleDate)) {
      setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      setShowSaleDatePicker(true);
      return;
    }
    if (mode === 'udhaar') {
      const checkPromise = udhaarPromiseDate.trim();
      if (checkPromise && !isValidAppDateISO(checkPromise)) {
        setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
        setShowUdhaarDatePicker(true);
        return;
      }
    }
    if (mode === 'installments') {
      const estRemaining = Math.max(0, finalAmount - finalAdvance);
      const allowBlankPlanOnOldEdit =
        isEditMode &&
        !(
          editingEntry?.monthlyInstallmentSnapshot &&
          editingEntry.monthlyInstallmentSnapshot > 0
        ) &&
        finalMonthly === 0;
      if (
        estRemaining > 0 &&
        !allowBlankPlanOnOldEdit &&
        !isValidAppDateISO(firstDueDate)
      ) {
        setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
        setShowDatePicker(true);
        return;
      }
    }
    const finalMarkup =
      finalCost > 0 && finalAmount > 0 ? normalizeDecimal(finalAmount - finalCost) : undefined;
    const savedItems = items.length > 0 ? items : undefined;

    if (isEditMode && editingEntry && onSaveEdit) {
      const { balanceBefore: _bb, ...baseEntry } = editingEntry;
      if (mode === 'cash') {
        const updatedCashEntry: LedgerEntry = {
          ...baseEntry,
          type: 'gave_cash',
          amount: finalAmount,
          costPrice: finalCost > 0 ? finalCost : undefined,
          markupAmount: finalMarkup,
          date: effectiveSaleDate,
          method: baseEntry.method || 'cash',
          note: note.trim() || undefined,
          items: savedItems,
          updatedAt: nowISO,
          deletedAt: baseEntry.deletedAt ?? null,
        };
        savingRef.current = true;
        markEnterActionHandled();
        setSaving(true);
        try {
          await onSaveEdit({
            entry: updatedCashEntry,
            receiptCountDelta: 0,
            walletAccountId: isImportedEdit
              ? null
              : walletLinkEnabled || initialWalletAccountId
                ? selectedWalletAccountId
                : null,
          });
          onClose();
        } finally {
          savingRef.current = false;
          setSaving(false);
        }
        return;
      }

      if (mode === 'udhaar') {
        const cleanPromiseDate = udhaarPromiseDate.trim() || undefined;
        const updatedUdhaarEntry: LedgerEntry = {
          ...baseEntry,
          type: 'gave_installment',
          isUdhaar: true,
          amount: finalAmount,
          costPrice: finalCost > 0 ? finalCost : undefined,
          markupAmount: finalMarkup,
          installmentMonths: cleanPromiseDate ? 1 : undefined,
          date: effectiveSaleDate,
          note: note.trim() || undefined,
          items: savedItems,
          monthlyInstallmentSnapshot: cleanPromiseDate ? finalAmount : undefined,
          firstDueDate: cleanPromiseDate,
          updatedAt: nowISO,
          deletedAt: baseEntry.deletedAt ?? null,
        };
        savingRef.current = true;
        markEnterActionHandled();
        setSaving(true);
        try {
          await onSaveEdit({
            entry: updatedUdhaarEntry,
            receiptCountDelta: 0,
            walletAccountId: null,
          });
          onClose();
        } finally {
          savingRef.current = false;
          setSaving(false);
        }
        return;
      }

      // Edit Installments mode
      if (finalAdvance > finalAmount) {
        setError(tg.errAdvanceTooHigh);
        replaceNextRef.current = true;
        setActiveField('advance');
        return;
      }
      const remaining = Math.max(0, finalAmount - finalAdvance);
      const allowBlankMonthlyOnOldEdit =
        !(
          editingEntry.monthlyInstallmentSnapshot &&
          editingEntry.monthlyInstallmentSnapshot > 0
        ) && finalMonthly === 0;
      if (remaining > 0 && finalMonthly <= 0 && !allowBlankMonthlyOnOldEdit) {
        setError(tg.errMonthlyRequired);
        replaceNextRef.current = true;
        setActiveField('monthly');
        return;
      }
      const finalPlan = calculateGaveInstallmentPlan(finalAmount, finalAdvance, finalMonthly);
      const nextFirstDue =
        remaining > 0
          ? finalMonthly > 0
            ? isValidAppDateISO(firstDueDate)
              ? firstDueDate
              : undefined
            : editingEntry.firstDueDate && isValidAppDateISO(editingEntry.firstDueDate)
              ? editingEntry.firstDueDate
              : undefined
          : undefined;

      const updatedInstEntry: LedgerEntry = {
        ...baseEntry,
        type: 'gave_installment',
        isUdhaar: false,
        amount: finalAmount,
        costPrice: finalCost > 0 ? finalCost : undefined,
        markupAmount: finalMarkup,
        installmentMonths: finalPlan.months > 0 ? finalPlan.months : undefined,
        date: effectiveSaleDate,
        note: note.trim() || undefined,
        items: savedItems,
        advanceAmount: finalAdvance,
        monthlyInstallmentSnapshot: finalMonthly > 0 ? finalMonthly : undefined,
        firstDueDate: nextFirstDue,
        updatedAt: nowISO,
        deletedAt: baseEntry.deletedAt ?? null,
      };

      let linkedAdvanceToUpsert: LedgerEntry | undefined;
      let linkedAdvanceIdsToDelete: string[] | undefined;
      let receiptCountDelta = 0;

      if (linkedAdvanceEntry) {
        if (finalAdvance > 0) {
          linkedAdvanceToUpsert = {
            ...linkedAdvanceEntry,
            amount: finalAdvance,
            date: effectiveSaleDate,
            note: note.trim() || undefined,
            updatedAt: nowISO,
            deletedAt: null,
          };
        } else {
          linkedAdvanceIdsToDelete = [linkedAdvanceEntry.id];
        }
      } else if (finalAdvance > 0 && !isImportedEdit) {
        const advReceiptNo = formatReceiptNo(nextReceiptSeq, effectiveSaleDate, deviceId);
        const advCreatedAt = new Date(
          Math.max(nowMs, Date.parse(editingEntry.createdAt) || 0) + 500
        ).toISOString();
        linkedAdvanceToUpsert = {
          id: generateId('le_adv'),
          businessId: business.id,
          customerId: customer.id,
          type: 'got',
          amount: finalAdvance,
          date: effectiveSaleDate,
          method: 'cash',
          isAdvance: true,
          linkedEntryId: editingEntry.id,
          receiptNo: advReceiptNo,
          note: note.trim() || undefined,
          createdAt: advCreatedAt,
          updatedAt: nowISO,
          deletedAt: null,
        };
        receiptCountDelta = 1;
      }

      savingRef.current = true;
      markEnterActionHandled();
      setSaving(true);
      try {
        await onSaveEdit({
          entry: updatedInstEntry,
          linkedAdvanceToUpsert,
          linkedAdvanceIdsToDelete,
          receiptCountDelta,
          walletAccountId: isImportedEdit
            ? null
            : walletLinkEnabled || initialWalletAccountId
              ? selectedWalletAccountId
              : null,
        });
        onClose();
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
      return;
    }

    if (mode === 'cash') {
      const cashEntry: LedgerEntry = {
        id: generateId('le'),
        businessId: business.id,
        customerId: customer.id,
        type: 'gave_cash',
        amount: finalAmount,
        costPrice: finalCost > 0 ? finalCost : undefined,
        markupAmount: finalMarkup,
        date: effectiveSaleDate,
        method: 'cash',
        note: note.trim() || undefined,
        items: savedItems,
        previousBalance: currentBalance,
        createdAt: nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      };

      const updatedCustomer: Customer = {
        ...customer,
        updatedAt: customer.updatedAt,
        deletedAt: customer.deletedAt ?? null,
      };

      const billSummary: BillSummaryParams = {
        customerName: customer.name,
        customerPhone: customer.phone,
        itemNote: note.trim() || undefined,
        items: savedItems,
        date: effectiveSaleDate,
        method: 'cash',
        isCashSale: true,
        isSale: true,
        previousBalance: currentBalance,
        thisSale: finalAmount,
        paymentReceived: finalAmount,
        totalDueNow: currentBalance,
        showPreviousBalanceBreakdown: currentBalance !== 0 || existingSalesCount > 0,
        monthlyInstallment: customer.monthlyInstallment,
        nextDueDate: customer.nextDueDate,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
      };

      savingRef.current = true;
      markEnterActionHandled();
      setSaving(true);
      try {
        await onSaveEntries({
          entries: [cashEntry],
          updatedCustomer,
          receiptCountDelta: 0,
          billSummary,
          walletAccountId: walletLinkEnabled ? selectedWalletAccountId : null,
        });
        onClose();
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
      return;
    }

    if (mode === 'udhaar') {
      const cleanPromiseDate = udhaarPromiseDate.trim() || undefined;
      const udhaarEntry: LedgerEntry = {
        id: generateId('le'),
        businessId: business.id,
        customerId: customer.id,
        type: 'gave_installment',
        isUdhaar: true,
        amount: finalAmount,
        costPrice: finalCost > 0 ? finalCost : undefined,
        markupAmount: finalMarkup,
        installmentMonths: cleanPromiseDate ? 1 : undefined,
        date: effectiveSaleDate,
        note: note.trim() || undefined,
        items: savedItems,
        previousBalance: currentBalance,
        monthlyInstallmentSnapshot: cleanPromiseDate ? finalAmount : undefined,
        firstDueDate: cleanPromiseDate,
        createdAt: nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      };

      const updatedCustomer: Customer = {
        ...customer,
        updatedAt: customer.updatedAt,
        deletedAt: customer.deletedAt ?? null,
      };

      const billSummary: BillSummaryParams = {
        customerName: customer.name,
        customerPhone: customer.phone,
        itemNote: note.trim() || undefined,
        items: savedItems,
        date: effectiveSaleDate,
        isSale: true,
        previousBalance: currentBalance,
        thisSale: finalAmount,
        totalDueNow: currentBalance + finalAmount,
        showPreviousBalanceBreakdown: currentBalance !== 0 || existingSalesCount > 0,
        nextDueDate: cleanPromiseDate,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
      };

      savingRef.current = true;
      markEnterActionHandled();
      setSaving(true);
      try {
        await onSaveEntries({
          entries: [udhaarEntry],
          updatedCustomer,
          receiptCountDelta: 0,
          billSummary,
          walletAccountId: null,
        });
        onClose();
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
      return;
    }

    // Installments mode
    if (finalAdvance > finalAmount) {
      setError(tg.errAdvanceTooHigh);
      replaceNextRef.current = true;
      setActiveField('advance');
      return;
    }

    const finalPlan = calculateGaveInstallmentPlan(finalAmount, finalAdvance, finalMonthly);
    const remaining = Math.max(0, finalAmount - finalAdvance);
    if (remaining > 0 && finalMonthly <= 0) {
      setError(tg.errMonthlyRequired);
      replaceNextRef.current = true;
      setActiveField('monthly');
      return;
    }

    const gaveId = generateId('le');
    const gaveEntry: LedgerEntry = {
      id: gaveId,
      businessId: business.id,
      customerId: customer.id,
      type: 'gave_installment',
      amount: finalAmount,
      costPrice: finalCost > 0 ? finalCost : undefined,
      markupAmount: finalMarkup,
      installmentMonths: finalPlan.months > 0 ? finalPlan.months : undefined,
      date: effectiveSaleDate,
      note: note.trim() || undefined,
      items: savedItems,
      previousBalance: currentBalance,
      advanceAmount: finalAdvance,
      monthlyInstallmentSnapshot: finalMonthly > 0 ? finalMonthly : undefined,
      firstDueDate: remaining > 0 ? firstDueDate : undefined,
      createdAt: nowISO,
      updatedAt: nowISO,
      deletedAt: null,
    };

    const entries: LedgerEntry[] = [gaveEntry];
    let receiptNo: string | undefined;

    if (finalAdvance > 0) {
      receiptNo = formatReceiptNo(nextReceiptSeq, effectiveSaleDate, deviceId);
      const advNowISO = new Date(nowMs + 500).toISOString();
      const advEntry: LedgerEntry = {
        id: generateId('le_adv'),
        businessId: business.id,
        customerId: customer.id,
        type: 'got',
        amount: finalAdvance,
        date: effectiveSaleDate,
        method: 'cash',
        isAdvance: true,
        linkedEntryId: gaveId,
        receiptNo,
        note: note.trim() || undefined,
        createdAt: advNowISO,
        updatedAt: advNowISO,
        deletedAt: null,
      };
      entries.push(advEntry);
    }

    const updatedCustomer: Customer = {
      ...customer,
      updatedAt: customer.updatedAt,
      deletedAt: customer.deletedAt ?? null,
    };

    const billSummary: BillSummaryParams = {
      customerName: customer.name,
      customerPhone: customer.phone,
      itemNote: note.trim() || undefined,
      items: savedItems,
      date: effectiveSaleDate,
      receiptNo,
      isSale: true,
      previousBalance: currentBalance,
      thisSale: finalAmount,
      paymentReceived: finalAdvance > 0 ? finalAdvance : undefined,
      totalDueNow: currentBalance + remaining,
      showPreviousBalanceBreakdown: currentBalance !== 0 || existingSalesCount > 0,
      monthlyInstallment: finalMonthly > 0 ? finalMonthly : undefined,
      nextDueDate: remaining > 0 ? firstDueDate : undefined,
      shopName: business.name,
      shopPhone: business.phone,
      shopAddress: business.address,
    };

    savingRef.current = true;
    markEnterActionHandled();
    setSaving(true);
    try {
      await onSaveEntries({
        entries,
        updatedCustomer,
        receiptCountDelta: finalAdvance > 0 ? 1 : 0,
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
    const rawByField: Record<ActiveField, string> = {
      amount: amountRaw,
      cost: costRaw,
      advance: advanceRaw,
      monthly: monthlyRaw,
    };
    const visibleOrder: ActiveField[] = [
      activeField,
      'amount',
      ...(costRaw.trim().length > 0 ? (['cost'] as ActiveField[]) : []),
      ...(mode === 'installments' ? (['advance', 'monthly'] as ActiveField[]) : []),
    ];
    for (const field of visibleOrder) {
      const raw = rawByField[field];
      if (raw && hasCalcOperator(raw)) {
        evaluateFieldInPlace(field);
        replaceNextRef.current = true;
        setActiveField(field);
        return;
      }
    }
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
        {/* Solid Deep Red DigiKhata Header (#B91C1C) */}
        <header className="shrink-0 pt-safe bg-[#B91C1C] text-white shadow-sm">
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
                {isEditMode
                  ? tg.editHeaderTitle(formatDecimalNumber(amount), customer.name)
                  : tg.headerLiveTitle(formatDecimalNumber(amount), customer.name)}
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
          <div
            ref={(el) => {
              fieldRefs.current.amount = el;
            }}
          >
            <CalcAmountBox
              variant="primary"
              accent="red"
              decimal
              label={tg.amountLabel}
              rawValue={amountRaw}
              active={activeField === 'amount' && !noteFocused && !showDatePicker && !showSaleDatePicker && !showUdhaarDatePicker}
              placeholder="0"
              onFocusField={() => focusNumericField('amount')}
              onClearField={() => {
                setAmountRaw('');
                focusNumericField('amount');
                replaceNextRef.current = false;
              }}
              clearAriaLabel={tg.clearAmountAria}
            />
          </div>

          {/* 2a. Add Items > Row (optional line items sheet) */}
          <button
            type="button"
            onClick={() => setItemsSheetOpen(true)}
            className={`w-full min-h-[44px] rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-start transition ${
              items.length > 0
                ? 'border-[#B91C1C] bg-[#FEF2F2]/60 text-[#0F1F1A]'
                : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Package
                className={`w-4 h-4 shrink-0 ${
                  items.length > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'
                }`}
              />
              <span className="text-sm font-semibold truncate">{t.itemsSheet.rowLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {items.length > 0 && (
                <span className="text-xs font-bold font-num text-[#B91C1C]">
                  {t.itemsSheet.rowSummary(
                    items.length,
                    formatExactPKR(itemsTotal)
                  )}
                </span>
              )}
              <kbd
                dir="ltr"
                aria-hidden="true"
                className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-bold font-num text-[#475569] leading-none"
              >
                Alt+I
              </kbd>
              <ChevronNextIcon className="w-4 h-4 text-[#64748B]" />
            </div>
          </button>

          {hasItemsMismatch && (
            <div
              role="status"
              className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-2.5 text-xs font-semibold text-[#B45309] space-y-2 leading-snug"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                <span className="flex-1">
                  {t.itemsSheet.mismatchInline(
                    formatExactPKR(amount),
                    formatExactPKR(itemsTotal)
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAmountRaw(String(itemsTotal));
                  replaceNextRef.current = true;
                  setActiveField('amount');
                }}
                className="w-full min-h-[36px] px-3 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition"
              >
                <span>{t.itemsSheet.useTotalBtn(formatExactPKR(itemsTotal))}</span>
              </button>
            </div>
          )}

          {/* 2b. Note Row (direct normal text keyboard) */}
          <div className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 min-h-[44px] focus-within:border-[#B91C1C] transition">
            <StickyNote
              className={`w-4 h-4 shrink-0 ${
                note.trim() ? 'text-[#B91C1C]' : 'text-[#64748B]'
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
              aria-label={tg.noteRowLabel}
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

          {/* 2c. Entry Date Row (default today, native date picker) */}
          <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-[#4A5D56]">
                <Calendar className="w-4 h-4 text-[#B91C1C] shrink-0" />
                <span>{tg.dateRowLabel}:</span>
                <strong className="text-[#0F1F1A]">{formatDate(saleDate, lang)}</strong>
              </div>
              <button
                type="button"
                onClick={() => setShowSaleDatePicker((v) => !v)}
                className="text-xs font-bold text-[#B91C1C] hover:underline py-0.5"
              >
                {showSaleDatePicker ? tg.hideDateLink : tg.changeDateLink}
              </button>
            </div>

            {showSaleDatePicker && (
              <input
                type="date"
                dir="ltr"
                min={dateBounds.min}
                max={dateBounds.max}
                value={saleDate}
                onChange={(e) => {
                  setError('');
                  const nextDate = e.target.value;
                  if (!nextDate) return;
                  setSaleDate(nextDate);
                  if (!udhaarPromiseDateManual && isValidAppDateISO(nextDate)) {
                    setUdhaarPromiseDate(addDaysLocalISO(nextDate, 15));
                  }
                }}
                className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 text-base font-num"
              />
            )}
          </div>

          {/* 3. Compact Sale Type Pill Toggle: Cash vs Udhaar vs Installments (locked in Edit mode) */}
          <div className="space-y-1">
            <div className="rounded-xl bg-[#E9EFEC] p-1 grid grid-cols-3 gap-1">
              <button
                type="button"
                disabled={isEditMode && mode !== 'cash'}
                aria-disabled={isEditMode}
                onClick={() => selectSaleMode('cash')}
                className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition truncate inline-flex items-center justify-center gap-1.5 ${
                  mode === 'cash'
                    ? 'bg-[#15803D] text-white shadow-xs'
                    : isEditMode
                      ? 'text-[#94A3B8] opacity-60 cursor-not-allowed'
                      : 'text-[#334155] hover:text-[#0F1F1A]'
                }`}
              >
                {isEditMode && mode === 'cash' && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{tg.modeCash}</span>
                {!isEditMode && (
                  <kbd
                    dir="ltr"
                    aria-hidden="true"
                    className={`hidden lg:inline-flex items-center px-1 py-0.5 rounded text-[9px] font-bold font-num border leading-none shrink-0 ${
                      mode === 'cash'
                        ? 'bg-white/20 border-white/30 text-white'
                        : 'bg-white border-[#CBD5E1] text-[#475569]'
                    }`}
                  >
                    Alt+1
                  </kbd>
                )}
              </button>
              <button
                type="button"
                disabled={isEditMode && mode !== 'udhaar'}
                aria-disabled={isEditMode}
                onClick={() => selectSaleMode('udhaar')}
                className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition truncate inline-flex items-center justify-center gap-1.5 ${
                  mode === 'udhaar'
                    ? 'bg-[#D97706] text-white shadow-xs'
                    : isEditMode
                      ? 'text-[#94A3B8] opacity-60 cursor-not-allowed'
                      : 'text-[#334155] hover:text-[#0F1F1A]'
                }`}
              >
                {isEditMode && mode === 'udhaar' && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{tg.modeUdhaar}</span>
                {!isEditMode && (
                  <kbd
                    dir="ltr"
                    aria-hidden="true"
                    className={`hidden lg:inline-flex items-center px-1 py-0.5 rounded text-[9px] font-bold font-num border leading-none shrink-0 ${
                      mode === 'udhaar'
                        ? 'bg-white/20 border-white/30 text-white'
                        : 'bg-white border-[#CBD5E1] text-[#475569]'
                    }`}
                  >
                    Alt+2
                  </kbd>
                )}
              </button>
              <button
                type="button"
                disabled={isEditMode && mode !== 'installments'}
                aria-disabled={isEditMode}
                onClick={() => selectSaleMode('installments')}
                className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition truncate inline-flex items-center justify-center gap-1.5 ${
                  mode === 'installments'
                    ? 'bg-[#B91C1C] text-white shadow-xs'
                    : isEditMode
                      ? 'text-[#94A3B8] opacity-60 cursor-not-allowed'
                      : 'text-[#334155] hover:text-[#0F1F1A]'
                }`}
              >
                {isEditMode && mode === 'installments' && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{tg.modeInstallments}</span>
                {!isEditMode && (
                  <kbd
                    dir="ltr"
                    aria-hidden="true"
                    className={`hidden lg:inline-flex items-center px-1 py-0.5 rounded text-[9px] font-bold font-num border leading-none shrink-0 ${
                      mode === 'installments'
                        ? 'bg-white/20 border-white/30 text-white'
                        : 'bg-white border-[#CBD5E1] text-[#475569]'
                    }`}
                  >
                    Alt+3
                  </kbd>
                )}
              </button>
            </div>
            {isEditMode && (
              <p className="text-[11px] font-medium text-[#64748B] px-1">
                {tg.saleTypeLockedHint}
              </p>
            )}
          </div>

          {/* Wallet account selector for Cash Sale */}
          {walletLinkEnabled && !isImportedEdit && mode === 'cash' && (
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

          {/* 4. Collapsed "More details" Row (contains Cost / Purchase Price) */}
          <div className="rounded-xl bg-white border border-[#DDE5E1] overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setMoreDetailsOpen((prev) => {
                  const next = !prev;
                  if (!next && activeField === 'cost') {
                    replaceNextRef.current = true;
                    setActiveField('amount');
                  }
                  return next;
                });
              }}
              className="w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold text-[#334155] hover:bg-[#F7F9F8] transition"
            >
              <span className="truncate">{tg.moreDetailsLabel}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {!moreDetailsOpen && costPrice > 0 && (
                  <span className="text-[11px] font-bold font-num text-[#0B6B4F]" dir="ltr">
                    {formatPKR(costPrice)}
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-[#64748B] transition-transform ${
                    moreDetailsOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {moreDetailsOpen && (
              <div
                ref={(el) => {
                  fieldRefs.current.cost = el;
                }}
                className="px-3 pb-3 pt-1 border-t border-[#F1F5F3]"
              >
                <CalcAmountBox
                  variant="compact"
                  accent="red"
                  label={tg.costPriceLabel}
                  rawValue={costRaw}
                  active={activeField === 'cost'}
                  placeholder="0"
                  onFocusField={() => focusNumericField('cost')}
                  onClearField={() => {
                    costManuallyEditedRef.current = true;
                    setCostRaw('');
                    focusNumericField('cost');
                    replaceNextRef.current = false;
                  }}
                  clearAriaLabel={tg.clearAmountAria}
                  subText={
                    estimatedMarkup !== undefined ? (
                      <p
                        className={`mt-1 text-[11px] font-bold ${
                          estimatedMarkup >= 0 ? 'text-[#0B6B4F]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {tg.profitPreview(formatExactPKR(estimatedMarkup))}
                      </p>
                    ) : null
                  }
                />
              </div>
            )}
          </div>

          {/* 5a. Udhaar Fields: Optional Promise Date + Live Summary */}
          {mode === 'udhaar' && (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-[#4A5D56]">
                    <Calendar className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span>{tg.udhaarPromiseDateLabel}:</span>
                    <strong className="text-[#0F1F1A]">
                      {udhaarPromiseDate
                        ? formatDate(udhaarPromiseDate, lang)
                        : tg.udhaarNoPromiseDate}
                    </strong>
                  </div>
                  <div className="flex items-center gap-3">
                    {udhaarPromiseDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setUdhaarPromiseDate('');
                          setUdhaarPromiseDateManual(true);
                          setShowUdhaarDatePicker(false);
                        }}
                        className="text-xs font-bold text-[#B91C1C] hover:underline py-0.5"
                      >
                        {tg.udhaarClearDateLink}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowUdhaarDatePicker((v) => !v)}
                      className="text-xs font-bold text-[#0B6B4F] hover:underline py-0.5"
                    >
                      {showUdhaarDatePicker
                        ? tg.hideDateLink
                        : udhaarPromiseDate
                          ? tg.changeDateLink
                          : tg.udhaarSetDateLink}
                    </button>
                  </div>
                </div>

                {showUdhaarDatePicker && (
                  <input
                    type="date"
                    dir="ltr"
                    min={dateBounds.min}
                    max={dateBounds.max}
                    value={udhaarPromiseDate}
                    onChange={(e) => {
                      setError('');
                      setUdhaarPromiseDate(e.target.value);
                      setUdhaarPromiseDateManual(true);
                    }}
                    className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 text-base font-num"
                  />
                )}
              </div>

              {amount > 0 && (
                <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-[#0F1F1A] font-num">
                    {udhaarPromiseDate
                      ? tg.udhaarSummaryWithDate(
                          formatPKR(amount),
                          formatDate(udhaarPromiseDate, lang)
                        )
                      : tg.udhaarSummaryNoDate(formatPKR(amount))}
                  </p>
                  {currentBalance > 0 && (
                    <p className="text-[11px] font-semibold text-[#991B1B]">
                      {tg.previousBalanceNotice(
                        formatPKR(currentBalance),
                        formatPKR(amount),
                        formatPKR(currentBalance + amount)
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5b. Installments Fields: Advance + Monthly Installment + Live Summary + First Due Date */}
          {mode === 'installments' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div
                  ref={(el) => {
                    fieldRefs.current.advance = el;
                  }}
                >
                  <CalcAmountBox
                    variant="compact"
                    accent="red"
                    label={tg.advanceLabel}
                    rawValue={advanceRaw}
                    active={activeField === 'advance'}
                    placeholder="0"
                    onFocusField={() => focusNumericField('advance')}
                    onClearField={() => {
                      setAdvanceRaw('');
                      focusNumericField('advance');
                      replaceNextRef.current = false;
                    }}
                    clearAriaLabel={tg.clearAmountAria}
                  />
                </div>

                <div
                  ref={(el) => {
                    fieldRefs.current.monthly = el;
                  }}
                >
                  <CalcAmountBox
                    variant="compact"
                    accent="red"
                    label={tg.monthlyLabel}
                    rawValue={monthlyRaw}
                    active={activeField === 'monthly'}
                    placeholder="0"
                    onFocusField={() => focusNumericField('monthly')}
                    onClearField={() => {
                      setMonthlyRaw('');
                      focusNumericField('monthly');
                      replaceNextRef.current = false;
                    }}
                    clearAriaLabel={tg.clearAmountAria}
                  />
                </div>
              </div>

              {/* Wallet account selector for Installment Advance (> 0) */}
              {walletLinkEnabled && !isImportedEdit && advance > 0 && (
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

              {/* Live Summary */}
              {amount > 0 &&
                (plan.remaining === 0 ||
                  plan.months > 0 ||
                  (currentBalance > 0 && plan.remaining > 0)) && (
                <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-1">
                  {plan.remaining === 0 ? (
                    <p className="text-xs font-bold text-[#0B6B4F]">
                      {tg.liveSummaryPaidFull}
                    </p>
                  ) : plan.months > 0 ? (
                    <p className="text-xs sm:text-sm font-bold text-[#0F1F1A] font-num">
                      {plan.months === 1
                        ? tg.liveSummarySingle(
                            formatPKR(plan.remaining),
                            formatPKR(plan.lastInstallment)
                          )
                        : !plan.hasDifferentLast
                          ? tg.liveSummaryEven(
                              formatPKR(plan.remaining),
                              plan.months,
                              formatPKR(plan.regularAmount)
                            )
                          : tg.liveSummaryMulti(
                              formatPKR(plan.remaining),
                              plan.months,
                              plan.regularCount,
                              formatPKR(plan.regularAmount),
                              formatPKR(plan.lastInstallment)
                            )}
                    </p>
                  ) : null}

                  {currentBalance > 0 && plan.remaining > 0 && (
                    <p className="text-[11px] font-semibold text-[#991B1B]">
                      {tg.previousBalanceNotice(
                        formatPKR(currentBalance),
                        formatPKR(plan.remaining),
                        formatPKR(newTotalDue)
                      )}
                    </p>
                  )}
                </div>
              )}

              {/* Long Plan Warning (> 36 months) */}
              {amount > 0 && plan.months > 36 && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#B45309] flex items-start gap-2 leading-snug"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                  <span>
                    {tg.longPlanWarning(
                      plan.months,
                      Math.floor(plan.months / 12),
                      plan.months % 12
                    )}
                  </span>
                </div>
              )}

              {/* Compact First Due Date Row */}
              <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-[#4A5D56]">
                    <Calendar className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                    <span>{tg.firstDueDatePrefix}</span>
                    <strong className="text-[#0F1F1A]">
                      {formatDate(firstDueDate, lang)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDatePicker((v) => !v)}
                    className="text-xs font-bold text-[#0B6B4F] hover:underline py-0.5"
                  >
                    {showDatePicker ? tg.hideDateLink : tg.changeDateLink}
                  </button>
                </div>

                {showDatePicker && (
                  <input
                    type="date"
                    dir="ltr"
                    min={dateBounds.min}
                    max={dateBounds.max}
                    value={firstDueDate}
                    onChange={(e) => {
                      setError('');
                      if (e.target.value) setFirstDueDate(e.target.value);
                    }}
                    className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 text-base font-num"
                  />
                )}
              </div>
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
                className="w-full min-h-[48px] rounded-full bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.99] text-white font-bold text-base shadow-sm transition disabled:opacity-60"
              >
                {saving
                  ? t.saving
                  : isEditMode
                    ? tg.saveChangesBtn
                    : mode === 'cash'
                      ? tg.saveCashBtn
                      : mode === 'udhaar'
                        ? tg.saveUdhaarBtn
                        : tg.saveInstallmentBtn}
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
                className="w-full min-h-[46px] rounded-full bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.99] text-white font-bold text-base shadow-sm transition disabled:opacity-60"
              >
                {saving
                  ? t.saving
                  : isEditMode
                    ? tg.saveChangesBtn
                    : mode === 'cash'
                      ? tg.saveCashBtn
                      : mode === 'udhaar'
                        ? tg.saveUdhaarBtn
                        : tg.saveInstallmentBtn}
              </button>
            </div>

            <DigiCalculatorKeypad
              accent="red"
              desktopCompact
              hideKeypadLabel={t.calculator.hideKeypadBtn}
              showKeypadLabel={t.calculator.showKeypadBtn}
              activeRawValue={activeRawValue}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              onRecallMemory={(valStr) => {
                if (activeField === 'cost') {
                  costManuallyEditedRef.current = true;
                }
                replaceNextRef.current = true;
                getSetter(activeField)(valStr);
              }}
              enableKeyboard={
                !itemsSheetOpen &&
                !mismatchModalOpen &&
                !noteFocused &&
                !showDatePicker &&
                !showSaleDatePicker &&
                !showUdhaarDatePicker &&
                !discardOpen
              }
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
              accent="red"
              desktopCompact
              showDesktopToggle={false}
              activeRawValue={activeRawValue}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              onRecallMemory={(valStr) => {
                if (activeField === 'cost') {
                  costManuallyEditedRef.current = true;
                }
                replaceNextRef.current = true;
                getSetter(activeField)(valStr);
              }}
              enableKeyboard={
                !itemsSheetOpen &&
                !mismatchModalOpen &&
                !noteFocused &&
                !showDatePicker &&
                !showSaleDatePicker &&
                !showUdhaarDatePicker &&
                !discardOpen
              }
              backspaceAriaLabel={t.pin.backspaceLabel}
            />
          </div>
        )}

        {/* PHONE / TABLET FLOATING "SHOW KEYPAD" BUTTON WHEN HIDDEN */}
        {isCompactDevice && !effectiveKeypadOpen && (
          <>
            <DigiCalculatorKeypad
              hidden
              activeRawValue={activeRawValue}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              enableKeyboard={
                !itemsSheetOpen &&
                !mismatchModalOpen &&
                !noteFocused &&
                !showDatePicker &&
                !showSaleDatePicker &&
                !showUdhaarDatePicker &&
                !discardOpen
              }
            />
            {!isKeyboardOpen && (
              <button
                type="button"
                onClick={showKeypad}
                className="absolute bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 min-h-[44px] px-4 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg inline-flex items-center gap-2 transition whitespace-nowrap"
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
        accent="red"
        initialItems={items}
        itemSuggestions={itemSuggestions}
        stockItems={stockItems}
        ledgerEntries={ledgerEntries}
        supplierEntries={supplierEntries}
        excludeEntryId={isEditMode ? editingEntry?.id : undefined}
        onSave={(nextItems, applyTotalAsAmount) => {
          setItems(nextItems);
          if (!costManuallyEditedRef.current) {
            const nextSig = getBillItemsCostSignature(nextItems);
            if (!isEditMode || nextSig !== initialItemsCostSigRef.current) {
              const autoCost = computeBillItemsTotalCost(nextItems);
              setCostRaw(autoCost !== undefined ? String(autoCost) : '');
            }
          }
          if (applyTotalAsAmount) {
            const sum = normalizeDecimal(nextItems.reduce((acc, it) => acc + it.total, 0));
            if (sum > 0) {
              setAmountRaw(String(sum));
              replaceNextRef.current = true;
              setActiveField('amount');
            }
          }
          setItemsSheetOpen(false);
        }}
        onClose={() => setItemsSheetOpen(false)}
      />

      <ItemsTotalMismatchModal
        open={mismatchModalOpen}
        lang={lang}
        accent="red"
        enteredAmount={amount}
        itemsTotal={itemsTotal}
        onUseItemsTotal={() => {
          setAmountRaw(String(itemsTotal));
          replaceNextRef.current = true;
          setActiveField('amount');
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
