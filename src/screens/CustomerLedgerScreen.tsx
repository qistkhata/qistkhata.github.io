import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  Edit3,
  FileText,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CalcAmountBox } from '../components/CalcAmountBox';
import { ConfirmModal } from '../components/ConfirmModal';
import { DigiCalculatorKeypad, type DigiKeypadKey } from '../components/DigiCalculatorKeypad';
import { EntryDetailsModal } from '../components/EntryDetailsModal';
import { classifyCustomerForPdfImport } from '../db/indexedDb';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import {
  DigiKhataPdfPreviewScreen,
  type ExistingCustomerOption,
} from './DigiKhataPdfPreviewScreen';
import type { Business, Customer, Language, LedgerEntry } from '../types/models';
import { getCustomerDisplayName, isCashCustomerId } from '../utils/cashCustomer';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
} from '../utils/calcExpression';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from '../components/DiscardChangesModal';
import {
  type ActiveInstallmentPlan,
  type BillSummaryParams,
  type ComputedLedgerEntry,
  buildSmsUrl,
  buildWhatsAppReminderMessage,
  buildWhatsAppUrl,
  calculateBalancePlan,
  computeCustomerLedger,
  formatDate,
  formatExactPKR,
  formatItemLine,
  formatItemsSummary,
  formatPKR,
  getCustomerWhatsAppPhone,
  isImportedLedgerEntry,
  normalizeDecimal,
  toAsciiDigits,
  useLocalTodayISO,
} from '../utils/formatters';
import { getValidDateBounds, isValidAppDateISO } from '../utils/localDate';
import { supportsPrint } from '../utils/platform';
import {
  ensureUrduFontsLoaded,
  generateLedgerStatementImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';

interface CustomerLedgerScreenProps {
  lang: Language;
  business: Business;
  customer: Customer;
  ledgerEntries: LedgerEntry[];
  onBack: () => void;
  onOpenEditCustomer: (customer: Customer) => void;
  onUpdateCustomerPlan: (
    customer: Customer,
    monthlyInstallment: number | undefined,
    nextDueDate: string | undefined,
    targetPlanId?: string
  ) => Promise<void>;
  onOpenGave: () => void;
  onOpenGot: () => void;
  onOpenBillPreview: (bill: BillSummaryParams) => void;
  onUpdateEntry: (entry: LedgerEntry) => Promise<void>;
  onOpenEditSale?: (
    customerId: string,
    entry: ComputedLedgerEntry,
    linkedAdvanceEntry: ComputedLedgerEntry | null
  ) => void;
  onDeleteEntry: (entryIds: string[]) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onRefreshData?: () => Promise<void>;
  onShowToast: (msg: string, isError?: boolean) => void;
}

export const CustomerLedgerScreen: React.FC<CustomerLedgerScreenProps> = ({
  lang,
  business,
  customer,
  ledgerEntries,
  onBack,
  onOpenEditCustomer,
  onUpdateCustomerPlan,
  onOpenGave,
  onOpenGot,
  onOpenBillPreview,
  onUpdateEntry,
  onOpenEditSale,
  onDeleteEntry,
  onDeleteCustomer,
  onRefreshData,
  onShowToast,
}) => {
  const t = getTranslations(lang);
  const tl = t.ledger;
  const isRtl = getLanguageDir(lang) === 'rtl';
  const today = useLocalTodayISO();

  const [sharingImage, setSharingImage] = useState(false);
  const [confirmDeleteCust, setConfirmDeleteCust] = useState(false);
  const [deletingCust, setDeletingCust] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<ComputedLedgerEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);
  const [detailsEntry, setDetailsEntry] = useState<ComputedLedgerEntry | null>(null);

  // Edit Entry modal state
  const [editingEntry, setEditingEntry] = useState<ComputedLedgerEntry | null>(null);
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Installment Plan / Set Due Date modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planKeypadOpen, setPlanKeypadOpen] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string | undefined>(undefined);
  const [planMonthlyStr, setPlanMonthlyStr] = useState('');
  const [planDueDate, setPlanDueDate] = useState('');
  const [planError, setPlanError] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  const editReplaceNextRef = useRef(true);
  const planReplaceNextRef = useRef(true);
  const editInitialRef = useRef('');
  const planInitialRef = useRef('');
  const [discardTarget, setDiscardTarget] = useState<'edit' | 'plan' | null>(null);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);

  const summary = useMemo(
    () => computeCustomerLedger(customer, ledgerEntries, today),
    [customer, ledgerEntries, today]
  );

  const installmentPlans = useMemo(
    () => summary.activePlans.filter((p) => !p.isUdhaar),
    [summary.activePlans]
  );
  const udhaarPlans = useMemo(
    () => summary.activePlans.filter((p) => Boolean(p.isUdhaar)),
    [summary.activePlans]
  );

  const hasInstallmentPlan =
    installmentPlans.length > 0 ||
    Boolean(customer.monthlyInstallment && customer.monthlyInstallment > 0);

  const installmentMonthly =
    installmentPlans.reduce((sum, p) => sum + p.monthlyAmount, 0) ||
    customer.monthlyInstallment ||
    0;

  const installmentDueDate = useMemo(() => {
    if (!hasInstallmentPlan) return undefined;
    const futureDates = installmentPlans
      .map((p) => p.nextFutureDueDate)
      .filter((d): d is string => Boolean(d));
    if (futureDates.length > 0) {
      return futureDates.reduce((min, d) => (d < min ? d : min), futureDates[0]);
    }
    const allDates = installmentPlans
      .map((p) => p.nextDueDate)
      .filter((d): d is string => Boolean(d));
    if (allDates.length > 0) {
      return allDates.reduce((min, d) => (d < min ? d : min), allDates[0]);
    }
    return customer.nextDueDate || customer.firstDueDate || undefined;
  }, [hasInstallmentPlan, installmentPlans, customer.nextDueDate, customer.firstDueDate]);

  const udhaarDueDate = useMemo(() => {
    const futureDates = udhaarPlans
      .map((p) => p.nextFutureDueDate)
      .filter((d): d is string => Boolean(d));
    if (futureDates.length > 0) {
      return futureDates.reduce((min, d) => (d < min ? d : min), futureDates[0]);
    }
    const allDates = udhaarPlans
      .map((p) => p.nextDueDate)
      .filter((d): d is string => Boolean(d));
    if (allDates.length > 0) {
      return allDates.reduce((min, d) => (d < min ? d : min), allDates[0]);
    }
    return undefined;
  }, [udhaarPlans]);

  const pdfImportEligibility = useMemo(() => {
    if (isCashCustomerId(customer.id)) return null;
    return classifyCustomerForPdfImport(customer.id, ledgerEntries);
  }, [customer.id, ledgerEntries]);

  const canShowImportPdfBtn =
    pdfImportEligibility === 'empty' || pdfImportEligibility === 'opening_only';

  const lockedPdfCustomer = useMemo<ExistingCustomerOption>(
    () => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      currentBalance: summary.balance,
      importMode: pdfImportEligibility ?? 'blocked',
    }),
    [customer.id, customer.name, customer.phone, summary.balance, pdfImportEligibility]
  );

  const activePlan = useMemo(
    () =>
      summary.receivable > 0 &&
      summary.effectiveMonthlyInstallment &&
      summary.effectiveMonthlyInstallment > 0
        ? calculateBalancePlan(summary.receivable, summary.effectiveMonthlyInstallment)
        : null,
    [summary.receivable, summary.effectiveMonthlyInstallment]
  );

  // Build direct synchronous WhatsApp & SMS links (ALWAYS clickable, even when phone is empty!)
  const waPhone = getCustomerWhatsAppPhone(customer);
  const reminderText = buildWhatsAppReminderMessage(
    {
      phone: waPhone,
      customerName: customer.name,
      totalBalance: summary.balance,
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
  const directWaHref = buildWhatsAppUrl(waPhone, reminderText);
  const directSmsHref = buildSmsUrl(customer.phone, reminderText);
  const cleanCallPhone = toAsciiDigits(customer.phone || '').replace(/[^\d+]/g, '');

  const evalRupees = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? Math.max(0, Math.round(res.value)) : 0;
  };

  const applyCalcKeyToSetter = (
    setter: React.Dispatch<React.SetStateAction<string>>,
    key: DigiKeypadKey,
    replaceRef: React.MutableRefObject<boolean>
  ) => {
    if (key === 'M+' || key === 'M-') return;
    if (key === '=' || key === 'ENTER') {
      replaceRef.current = true;
      setter((prev) => {
        if (!prev) return prev;
        const res = evaluateCalcExpression(prev);
        if (!res.valid || res.value === null) return prev;
        return formatEvaluatedFieldValue(res.value, 'money');
      });
      return;
    }
    const replaceNow = replaceRef.current;
    replaceRef.current = false;
    setter((prev) => applyCalcKeyWithReplace(prev, key, replaceNow).value);
  };

  const getPlanTitle = (plan: ActiveInstallmentPlan): string => {
    if (plan.isSavedPlan) return tl.savedPlanLabel;
    if (plan.isUdhaar) {
      return plan.label ? `${tl.udhaarLabel} — ${plan.label}` : tl.udhaarLabel;
    }
    return plan.label || (plan.saleDate ? formatDate(plan.saleDate, lang) : tl.monthlyPlanLabel);
  };

  const editingPlan = selectedPlanId
    ? summary.activePlans.find((p) => p.id === selectedPlanId)
    : summary.activePlans.length === 1
      ? summary.activePlans[0]
      : undefined;

  const isUdhaarModal = Boolean(
    editingPlan?.isUdhaar ||
    (!editingPlan && summary.activePlans.length > 0 && summary.activePlans.every((p) => p.isUdhaar)) ||
    (!editingPlan && summary.activePlans.length === 0 && (!customer.monthlyInstallment || customer.monthlyInstallment <= 0))
  );

  const populatePlanFields = (plan: ActiveInstallmentPlan | undefined) => {
    planReplaceNextRef.current = true;
    if (plan) {
      const m = !plan.isUdhaar && plan.monthlyAmount > 0 ? String(Math.round(plan.monthlyAmount)) : '';
      const d = plan.nextDueDate || '';
      setSelectedPlanId(plan.id);
      setPlanMonthlyStr(m);
      setPlanDueDate(d);
      planInitialRef.current = JSON.stringify([m, d]);
    } else {
      const m = customer.monthlyInstallment && customer.monthlyInstallment > 0
        ? String(Math.round(customer.monthlyInstallment))
        : '';
      const d = summary.computedNextDueDate || customer.nextDueDate || '';
      setSelectedPlanId(undefined);
      setPlanMonthlyStr(m);
      setPlanDueDate(d);
      planInitialRef.current = JSON.stringify([m, d]);
    }
  };

  const openPlanEditor = (planId?: string) => {
    const targetPlan =
      (planId ? summary.activePlans.find((p) => p.id === planId) : undefined) ||
      (summary.activePlans.length > 0 ? summary.activePlans[0] : undefined);
    populatePlanFields(targetPlan);
    setPlanError('');
    setPlanKeypadOpen(true);
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanError('');
    const trimmedDue = planDueDate.trim();
    const dateBounds = getValidDateBounds();
    if (trimmedDue && !isValidAppDateISO(trimmedDue)) {
      setPlanError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      return;
    }
    setSavingPlan(true);
    try {
      const monthlyVal = isUdhaarModal
        ? undefined
        : evalRupees(planMonthlyStr);
      await onUpdateCustomerPlan(
        customer,
        monthlyVal && monthlyVal > 0 ? monthlyVal : undefined,
        trimmedDue || undefined,
        editingPlan?.id
      );
      setPlanModalOpen(false);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleShareStatementImage = async () => {
    setSharingImage(true);
    try {
      const img = await generateLedgerStatementImage({
        lang,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
        customer: {
          ...customer,
          nextDueDate: summary.nextFutureDueDate,
        },
        entriesAsc: summary.entriesAsc,
        totalBalance: summary.balance,
      });
      const outcome = await shareOrDownloadImage(
        img.blob,
        `khata-${customer.name.replace(/\s+/g, '-')}-${today}.png`,
        `${business.name} - ${customer.name}`
      );
      if (outcome === 'shared') onShowToast(tl.feedbackShared);
      else if (outcome === 'downloaded') onShowToast(tl.feedbackDownloaded);
    } finally {
      setSharingImage(false);
    }
  };

  const handleReportPdf = async () => {
    if (supportsPrint()) {
      await ensureUrduFontsLoaded();
      window.print();
    } else {
      await handleShareStatementImage();
    }
  };

  const handleEntryClick = (entry: ComputedLedgerEntry) => {
    const planMonthly = summary.effectiveMonthlyInstallment;

    // Build a bill/receipt summary including Previous Balance, plan details, items, and shop info
    if (entry.type === 'gave_cash') {
      onOpenBillPreview({
        customerName: customer.name,
        customerPhone: waPhone,
        itemNote: entry.note,
        items: entry.items,
        date: entry.date,
        method: entry.method || 'cash',
        isCashSale: true,
        isSale: true,
        previousBalance: entry.balanceBefore,
        thisSale: entry.amount,
        paymentReceived: entry.amount,
        totalDueNow: entry.runningBalance,
        showPreviousBalanceBreakdown: entry.balanceBefore !== 0 || summary.salesCount > 1,
        monthlyInstallment: planMonthly,
        remainingMonths: summary.remainingMonths,
        lastInstallment: summary.lastInstallment,
        nextDueDate: summary.nextFutureDueDate,
        nextPaymentAmount: summary.nextFutureDueAmount,
        activePlans: summary.activePlans,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
      });
      return;
    }

    if (entry.type === 'gave_installment') {
      // Check if there is a linked advance payment entry right after it
      const linkedAdv = summary.entriesAsc.find(
        (e) => e.linkedEntryId === entry.id && e.type === 'got'
      );
      const advancePaid = linkedAdv ? linkedAdv.amount : 0;
      const totalAfter = linkedAdv ? linkedAdv.runningBalance : entry.runningBalance;
      onOpenBillPreview({
        customerName: customer.name,
        customerPhone: waPhone,
        itemNote: entry.note,
        items: entry.items,
        date: entry.date,
        receiptNo: linkedAdv?.receiptNo,
        isSale: true,
        previousBalance: entry.balanceBefore,
        thisSale: entry.amount,
        paymentReceived: advancePaid > 0 ? advancePaid : undefined,
        totalDueNow: totalAfter,
        showPreviousBalanceBreakdown: entry.balanceBefore !== 0 || summary.salesCount > 1,
        monthlyInstallment: planMonthly,
        remainingMonths: summary.remainingMonths,
        lastInstallment: summary.lastInstallment,
        nextDueDate: summary.nextFutureDueDate,
        nextPaymentAmount: summary.nextFutureDueAmount,
        activePlans: summary.activePlans,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
      });
      return;
    }

    // 'got' payment entry
    onOpenBillPreview({
      customerName: customer.name,
      customerPhone: waPhone,
      itemNote: entry.note,
      items: entry.items,
      date: entry.date,
      receiptNo: entry.receiptNo,
      method: entry.method || 'cash',
      isSale: false,
      previousBalance: entry.balanceBefore,
      paymentReceived: entry.amount,
      totalDueNow: entry.runningBalance,
      showPreviousBalanceBreakdown: entry.balanceBefore !== 0 || summary.salesCount > 1,
      monthlyInstallment: planMonthly,
      remainingMonths: summary.remainingMonths,
      lastInstallment: summary.lastInstallment,
      nextDueDate: summary.nextFutureDueDate,
      nextPaymentAmount: summary.nextFutureDueAmount,
      activePlans: summary.activePlans,
      shopName: business.name,
      shopPhone: business.phone,
      shopAddress: business.address,
    });
  };

  const openEditEntry = (entry: ComputedLedgerEntry) => {
    if (
      (entry.type === 'gave_cash' || entry.type === 'gave_installment') &&
      onOpenEditSale
    ) {
      const linkedAdv =
        entry.type === 'gave_installment'
          ? summary.entriesAsc.find(
              (e) => e.linkedEntryId === entry.id && e.type === 'got'
            ) ?? null
          : null;
      onOpenEditSale(customer.id, entry, linkedAdv);
      return;
    }
    editReplaceNextRef.current = true;
    const initAmt = String(normalizeDecimal(entry.amount));
    const initNote = entry.note || '';
    const initDate = entry.date;
    setEditingEntry(entry);
    setEditAmountStr(initAmt);
    setEditNote(initNote);
    setEditDate(initDate);
    setEditError('');
    editInitialRef.current = JSON.stringify([initAmt, initNote, initDate]);
  };

  const isPlanDirty =
    planModalOpen && JSON.stringify([planMonthlyStr, planDueDate]) !== planInitialRef.current;
  const isEditDirty =
    Boolean(editingEntry) &&
    JSON.stringify([editAmountStr, editNote, editDate]) !== editInitialRef.current;

  const requestClosePlan = () => {
    if (savingPlan) return;
    handleBackOrCloseWithDirty(
      isPlanDirty,
      () => setDiscardTarget('plan'),
      () => setPlanModalOpen(false)
    );
  };

  const requestCloseEdit = () => {
    if (savingEdit) return;
    handleBackOrCloseWithDirty(
      isEditDirty,
      () => setDiscardTarget('edit'),
      () => setEditingEntry(null)
    );
  };

  useBackHandler(planModalOpen, BACK_PRIORITY.DIALOG, requestClosePlan);

  useBackHandler(Boolean(editingEntry), BACK_PRIORITY.DIALOG, requestCloseEdit);

  const handleSaveEditedEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const evalRes = evaluateCalcExpression(editAmountStr);
    const amount =
      evalRes.valid && evalRes.value !== null
        ? normalizeDecimal(Math.max(0, evalRes.value))
        : 0;
    if (amount <= 0) {
      setEditError(tl.editEntryErrAmount);
      return;
    }
    const effectiveDate = editDate || editingEntry.date;
    const dateBounds = getValidDateBounds();
    if (!isValidAppDateISO(effectiveDate)) {
      setEditError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      return;
    }
    const { balanceBefore: _bb, runningBalance: _rb, ...baseEntry } = editingEntry;
    const updated: LedgerEntry = {
      ...baseEntry,
      amount,
      note: editNote.trim() || undefined,
      date: editDate || editingEntry.date,
      updatedAt: new Date().toISOString(),
      deletedAt: editingEntry.deletedAt ?? null,
    };
    setSavingEdit(true);
    try {
      await onUpdateEntry(updated);
      setEditingEntry(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDeleteEntry = async () => {
    if (!entryToDelete) return;
    setDeletingEntry(true);
    try {
      const idsToDelete = [entryToDelete.id];
      // If deleting a gave_installment entry, also delete its linked advance entry so math stays clean
      if (entryToDelete.type === 'gave_installment') {
        const linked = summary.entriesAsc.filter((e) => e.linkedEntryId === entryToDelete.id);
        for (const l of linked) idsToDelete.push(l.id);
      }
      await onDeleteEntry(idsToDelete);
      setEntryToDelete(null);
    } finally {
      setDeletingEntry(false);
    }
  };

  const handleConfirmDeleteCustomer = async () => {
    setDeletingCust(true);
    try {
      await onDeleteCustomer(customer.id);
    } finally {
      setDeletingCust(false);
    }
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const isCashCustomer = isCashCustomerId(customer.id);
  const displayCustomerName = getCustomerDisplayName(customer, lang);
  const isAdvance = !isCashCustomer && summary.balance < -0.001;
  const isSettled = !isCashCustomer && Math.abs(summary.balance) <= 0.001;
  const hasBalance = !isCashCustomer && summary.balance > 0.001;

  return (
    <div className="space-y-4 pb-action-bar-safe">
      {/* Screen Header: Back, Customer Name, Edit/Delete, Total Balance */}
      <div className="no-print rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
        <div className="p-4 flex items-start justify-between gap-3 border-b border-[#EBF0EE]">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="min-h-[42px] min-w-[42px] -ms-1.5 flex items-center justify-center rounded-xl text-[#0F1F1A] hover:bg-[#F1F5F3] shrink-0"
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-[#0F1F1A] truncate">
                  <bdi className="bidi-plain">{displayCustomerName}</bdi>
                </h1>
                {isCashCustomer && (
                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] text-[11px] font-bold">
                    {t.simpleCash.cashCustomerBadge}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4A5D56] mt-0.5">
                {customer.phone && (
                  <span className="font-num" dir="ltr">
                    {customer.phone}
                  </span>
                )}
                {customer.address && (
                  <bdi className="bidi-plain">{customer.address}</bdi>
                )}
                {customer.guarantorName && (
                  <span>
                    {tl.guarantorPrefix}{' '}
                    <bdi className="bidi-plain">{customer.guarantorName}</bdi>
                  </span>
                )}
              </div>
            </div>
          </div>

          {!isCashCustomer && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onOpenEditCustomer(customer)}
                aria-label={t.edit}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteCust(true)}
                aria-label={tl.deleteCustomerLabel}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Total Balance Display */}
        <div
          className={`px-4 py-4 flex items-center justify-between gap-3 ${
            isAdvance
              ? 'bg-[#ECFDF5] text-[#065F46] border-y border-[#A7F3D0]'
              : hasBalance
                ? 'bg-[var(--card-balance-bg)] text-[var(--card-balance-fg)]'
                : 'bg-[var(--card-collection-bg)] text-[var(--card-collection-fg)]'
          }`}
        >
          <div>
            <p className="text-xs font-bold opacity-90">
              {isAdvance ? tl.advanceBalanceLabel : tl.totalBalanceLabel}
            </p>
            <p
              className="text-2xl sm:text-3xl font-extrabold font-num mt-0.5"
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
          </div>
          {isAdvance && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#D1FAE5] text-[#065F46] border border-[#A7F3D0]">
              {tl.advanceBadge}
            </span>
          )}
          {isSettled && (
            <span className="text-xs font-bold text-[#1C5E36]">{tl.settledBadge}</span>
          )}
        </div>

        {/* Installment Plan Strip (Monthly Installment, Remaining Months & Next Due Date with Edit link) */}
        {isCashCustomer ? (
          <div className="px-4 py-2.5 border-t border-[#EBF0EE] bg-[#F7F9F8] text-xs text-[#4A5D56]">
            {t.simpleCash.cashCustomerLockedHint}
          </div>
        ) : (
        <div data-testid="customer-summary-strip" className="px-4 py-3 border-t border-[#EBF0EE] bg-white space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div>
                <span className="text-[#4A5D56]">{tl.monthlyPlanLabel}: </span>
                <strong className="font-num text-[#0F1F1A]" dir="ltr">
                  {hasInstallmentPlan && installmentMonthly > 0
                    ? formatPKR(installmentMonthly)
                    : tl.noPlanSet}
                </strong>
              </div>
              {hasInstallmentPlan && (
                <div>
                  <span className="text-[#4A5D56]">{tl.nextDueDateLabel}: </span>
                  <strong className="text-[#0F1F1A]">
                    {installmentDueDate ? formatDate(installmentDueDate, lang) : tl.noDueDateSet}
                  </strong>
                </div>
              )}
              {udhaarDueDate && (
                <div>
                  <span className="text-[#4A5D56]">{tl.udhaarDueDateLabel}: </span>
                  <strong className="text-[#0F1F1A]">
                    {formatDate(udhaarDueDate, lang)}
                  </strong>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openPlanEditor()}
              className="min-h-[34px] px-2 text-xs font-bold text-[#0B6B4F] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{tl.changeDueDateBtn}</span>
            </button>
          </div>

          {summary.isOverdue && summary.computedNextDueDate && (
            <p className="text-xs font-bold text-[#B91C1C]">
              {tl.overdueSinceLine(
                formatPKR(summary.overdueAmount),
                formatDate(summary.computedNextDueDate, lang)
              )}
            </p>
          )}
          {summary.isDueToday && (
            <p className="text-xs font-bold text-[#B45309]">
              {tl.dueTodayAmountLine(formatPKR(summary.dueTodayAmount))}
            </p>
          )}

          {summary.activePlans.length > 0 ? (
            <div className="pt-1.5 border-t border-[#EBF0EE] space-y-2">
              {summary.activePlans.length > 1 && (
                <p className="text-[11px] font-bold text-[#4A5D56]">
                  {tl.activePlansHeading(summary.activePlans.length)}
                </p>
              )}
              {summary.activePlans.map((plan) => {
                const planTitle = getPlanTitle(plan);
                const planEntry = !plan.isSavedPlan
                  ? summary.entriesAsc.find((e) => e.id === plan.id)
                  : undefined;
                return (
                  <div
                    key={plan.id}
                    className="rounded-lg bg-[#F7F9F8] border border-[#EBF0EE] px-2.5 py-2 space-y-1 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F1F1A] truncate">
                        <bdi className="bidi-plain">{planTitle}</bdi>
                        {!plan.isSavedPlan && (plan.label || plan.isUdhaar) && plan.saleDate ? (
                          <span className="font-normal text-[#64748B]">
                            {' '}
                            · {formatDate(plan.saleDate, lang)}
                          </span>
                        ) : null}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold font-num text-[#DC2626]" dir="ltr">
                          {formatPKR(plan.remainingAmount)}
                        </span>
                        {planEntry ? (
                          <button
                            type="button"
                            onClick={() => openEditEntry(planEntry)}
                            className="text-[11px] font-bold text-[#0B6B4F] hover:underline inline-flex items-center gap-0.5"
                          >
                            <Pencil className="w-3 h-3 shrink-0" />
                            <span>{tl.editBillBtn}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openPlanEditor(plan.id)}
                            className="text-[11px] font-bold text-[#0B6B4F] hover:underline inline-flex items-center gap-0.5"
                          >
                            <Pencil className="w-3 h-3 shrink-0" />
                            <span>{tl.changeDueDateBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[#4A5D56]">
                      {plan.isUdhaar ? (
                        <span>{tl.udhaarSingleLabel}</span>
                      ) : (
                        <span>
                          {tl.monthlyPlanLabel}:{' '}
                          <strong className="font-num text-[#0F1F1A]" dir="ltr">
                            {formatPKR(plan.monthlyAmount)}
                          </strong>
                          {' · '}
                          {tl.planMonthsLeft(plan.monthsLeft)}
                        </span>
                      )}
                      {plan.nextFutureDueDate && (
                        <span>
                          {plan.isUdhaar ? tl.udhaarDueDateLabel : tl.nextDueDateLabel}:{' '}
                          <strong className="text-[#0F1F1A]">
                            {formatDate(plan.nextFutureDueDate, lang)}
                          </strong>
                        </span>
                      )}
                    </div>
                    {plan.overdueAmount > 0 && plan.overdueSinceDate && (
                      <p className="font-bold text-[#B91C1C]">
                        {tl.overdueSinceLine(
                          formatPKR(plan.overdueAmount),
                          formatDate(plan.overdueSinceDate, lang)
                        )}
                      </p>
                    )}
                    {plan.dueTodayAmount > 0 && (
                      <p className="font-bold text-[#B45309]">
                        {tl.dueTodayAmountLine(formatPKR(plan.dueTodayAmount))}
                      </p>
                    )}
                  </div>
                );
              })}
              {summary.unplannedDebt > 0 && (
                <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#4A5D56]">
                  <span>{tl.unplannedDebtLabel}</span>
                  <strong className="font-num text-[#0F1F1A]" dir="ltr">
                    {formatPKR(summary.unplannedDebt)}
                  </strong>
                </div>
              )}
            </div>
          ) : (
            activePlan &&
            activePlan.months > 0 && (
              <p className="text-[11px] font-semibold text-[#4A5D56] font-num">
                {activePlan.months === 1
                  ? tl.combinedPlanSingle(
                      formatPKR(activePlan.remaining),
                      formatPKR(activePlan.lastInstallment)
                    )
                  : activePlan.hasDifferentLast
                    ? tl.combinedPlanWithLast(
                        formatPKR(activePlan.remaining),
                        activePlan.months,
                        formatPKR(activePlan.regularAmount),
                        formatPKR(activePlan.lastInstallment)
                      )
                    : tl.combinedPlanEven(
                        formatPKR(activePlan.remaining),
                        activePlan.months,
                        formatPKR(activePlan.regularAmount)
                      )}
              </p>
            )
          )}
        </div>
        )}

        {/* Action Buttons Row: Report (PDF), Reminder (WhatsApp - ALWAYS CLICKABLE!), Call, SMS */}
        <div className="p-3 border-t border-[#EBF0EE] grid grid-cols-2 min-[380px]:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleReportPdf}
            className="min-h-[54px] px-2 py-2 rounded-xl border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] flex flex-col items-center justify-center gap-1 text-[#0F1F1A] text-center transition"
          >
            <FileText className="w-4 h-4 text-[#0B6B4F] shrink-0" />
            <span className="text-[11px] font-bold leading-tight">
              {tl.reportPdfBtn}
            </span>
          </button>

          {/* Direct synchronous <a> link for WhatsApp — disabled for advance / settled customers */}
          {hasBalance ? (
            <a
              href={directWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[54px] px-2 py-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] hover:bg-[#D1FAE5] flex flex-col items-center justify-center gap-1 text-[#065F46] text-center transition"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {tl.reminderBtn}
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                onShowToast(
                  isAdvance ? tl.advanceNoReminderNeeded : tl.settledNoReminderNeeded
                )
              }
              className="min-h-[54px] px-2 py-2 rounded-xl border border-[#DDE5E1] bg-white opacity-60 cursor-not-allowed flex flex-col items-center justify-center gap-1 text-[#64748B] text-center transition"
              title={isAdvance ? tl.advanceNoReminderNeeded : tl.settledNoReminderNeeded}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {tl.reminderBtn}
              </span>
            </button>
          )}

          {cleanCallPhone ? (
            <a
              href={`tel:${cleanCallPhone}`}
              className="min-h-[54px] px-2 py-2 rounded-xl border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] flex flex-col items-center justify-center gap-1 text-[#0F1F1A] text-center transition"
            >
              <Phone className="w-4 h-4 text-[#0B6B4F] shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {tl.callBtn}
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                onShowToast(tl.noPhoneForCall);
                onOpenEditCustomer(customer);
              }}
              className="min-h-[54px] px-2 py-2 rounded-xl border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] flex flex-col items-center justify-center gap-1 text-[#4A5D56] text-center transition"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {tl.callBtn}
              </span>
            </button>
          )}

          {hasBalance ? (
            <a
              href={directSmsHref}
              className="min-h-[54px] px-2 py-2 rounded-xl border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] flex flex-col items-center justify-center gap-1 text-[#0F1F1A] text-center transition"
            >
              <MessageSquare className="w-4 h-4 text-[#0B6B4F] shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {tl.smsBtn}
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                onShowToast(
                  isAdvance ? tl.advanceNoReminderNeeded : tl.settledNoReminderNeeded
                )
              }
              className="min-h-[54px] px-2 py-2 rounded-xl border border-[#DDE5E1] bg-white opacity-60 cursor-not-allowed flex flex-col items-center justify-center gap-1 text-[#64748B] text-center transition"
              title={isAdvance ? tl.advanceNoReminderNeeded : tl.settledNoReminderNeeded}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {tl.smsBtn}
              </span>
            </button>
          )}
        </div>

        {/* Import PDF button — shown ONLY for empty (Case 2) or opening-only (Case 3) customers */}
        {canShowImportPdfBtn && (
          <div className="px-3 pb-3">
            <button
              type="button"
              onClick={() => setPdfImportOpen(true)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] hover:bg-[#ECFDF5] hover:border-[#A7F3D0] text-xs font-bold text-[#0B6B4F] inline-flex items-center justify-center gap-2 transition"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>{tl.importPdfBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* Entries Header + Share Statement Image */}
      <div className="no-print flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-bold text-[#4A5D56]">
          {tl.entriesHeading(summary.entriesDesc.length)}
        </h2>
        <button
          type="button"
          disabled={sharingImage}
          onClick={handleShareStatementImage}
          className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-[#0B6B4F] hover:bg-[#ECFDF5] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
        >
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span>{sharingImage ? tl.preparingImage : tl.shareImageBtn}</span>
        </button>
      </div>

      {/* Ledger Entries List (Newest First): Totals + Sticky 3-Column Header + Compact Rows */}
      {summary.entriesDesc.length === 0 ? (
        <div className="no-print rounded-2xl bg-white border border-[#DDE5E1] p-8 mb-4 text-center">
          <p className="text-sm font-medium text-[#4A5D56]">{tl.noEntries}</p>
        </div>
      ) : (
        <div className="no-print rounded-2xl bg-white border border-[#DDE5E1]">
          {/* Top Totals Strip: Total Gave & Total Got */}
          <div
            data-testid="ledger-totals"
            className="rounded-t-2xl bg-[#F7F9F8] border-b border-[#EBF0EE] px-3 sm:px-4 py-2.5 grid grid-cols-2 gap-3"
          >
            <div className="min-w-0 text-start">
              <p className="text-[11px] font-bold text-[#4A5D56] truncate">
                {tl.totalGaveLabel}
              </p>
              <p
                data-testid="ledger-total-gave"
                className="text-sm sm:text-base font-extrabold font-num text-[#DC2626] mt-0.5 truncate"
                dir="ltr"
              >
                {formatExactPKR(summary.totalGaveInstallment)}
              </p>
              {summary.totalGaveCash > 0 && (
                <p className="text-[10px] font-medium text-[#64748B] font-num">
                  {tl.cashSalesNote(formatExactPKR(summary.totalGaveCash))}
                </p>
              )}
            </div>
            <div className="min-w-0 text-end">
              <p className="text-[11px] font-bold text-[#4A5D56] truncate">
                {tl.totalGotLabel}
              </p>
              <p
                data-testid="ledger-total-got"
                className="text-sm sm:text-base font-extrabold font-num text-[#0B6B4F] mt-0.5 truncate"
                dir="ltr"
              >
                {formatExactPKR(summary.totalGot)}
              </p>
            </div>
          </div>

          {/* Sticky 3-Column Header (automatically mirrors in RTL for Urdu & Pashto) */}
          <div
            data-testid="ledger-sticky-header"
            className="sticky top-[calc(55px+env(safe-area-inset-top,0px))] z-20 bg-[#EDF2F0] border-b border-[#CBD5E1] px-3 sm:px-4 py-2 grid grid-cols-[minmax(0,1fr)_88px_88px] sm:grid-cols-[minmax(0,1fr)_128px_128px] gap-2 items-center text-[11px] font-bold text-[#4A5D56]"
          >
            <span className="text-start truncate">
              {tl.colDate} / {tl.colBalance}
            </span>
            <span className="text-end text-[#B91C1C] truncate">{tl.colGave}</span>
            <span className="text-end text-[#0B6B4F] truncate">{tl.colGot}</span>
          </div>

          {/* Compact Entry Rows (newest first; never hiding old entries) */}
          <div>
            {summary.entriesDesc.map((entry, idx) => {
              const isGaveInst = entry.type === 'gave_installment';
              const isCash = entry.type === 'gave_cash';
              const isGot = entry.type === 'got';
              const isLast = idx === summary.entriesDesc.length - 1;

              const isImported = isImportedLedgerEntry(entry);
              const isInstallments = isGaveInst && !entry.isUdhaar;
              const isCostMissing =
                (isGaveInst || isCash) &&
                !(typeof entry.costPrice === 'number' && entry.costPrice > 0);
              const hasTags = isImported || isInstallments || isCostMissing;

              const itemsSummary = formatItemsSummary(
                entry.items,
                t.itemsSheet.moreItemsSuffix
              );
              const hasNote = Boolean(entry.note && entry.note.trim());
              const settledHere =
                Math.abs(entry.balanceBefore) > 0.001 &&
                Math.abs(entry.runningBalance) < 0.001;

              return (
                <React.Fragment key={entry.id}>
                  {settledHere && (
                    <div
                      data-testid="khata-settled-line"
                      className="flex items-center gap-2 px-3 sm:px-4 py-1.5 bg-[#ECFDF5] border-b border-[#A7F3D0] text-[11px] font-bold text-[#065F46]"
                    >
                      <span className="h-px flex-1 bg-[#6EE7B7]" aria-hidden="true" />
                      <span className="whitespace-nowrap">
                        {tl.khataSettledLine} · {formatDate(entry.date, lang)}
                      </span>
                      <span className="h-px flex-1 bg-[#6EE7B7]" aria-hidden="true" />
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="ledger-row"
                    data-entry-id={entry.id}
                    onClick={() => setDetailsEntry(entry)}
                    className={`w-full px-3 sm:px-4 py-2.5 grid grid-cols-[minmax(0,1fr)_88px_88px] sm:grid-cols-[minmax(0,1fr)_128px_128px] gap-2 items-center text-start hover:bg-[#F7F9F8] active:bg-[#EFF5F2] transition ${
                      isLast ? 'rounded-b-2xl' : 'border-b border-[#EBF0EE]'
                    }`}
                  >
                    {/* Col 1: Date + Running Balance (+ optional note/items + relevant tags only) */}
                    <div className="min-w-0 text-start space-y-0.5">
                      <p className="text-xs font-bold text-[#0F1F1A] leading-snug">
                        {formatDate(entry.date, lang)}
                      </p>
                      <p className="text-[11px] font-semibold text-[#4A5D56] leading-snug">
                        {entry.runningBalance < -0.001
                          ? `${tl.advanceBalanceLabel}: `
                          : `${tl.runningBalanceLabel}: `}
                        <span
                          data-testid="ledger-row-balance"
                          className={`font-num ${
                            entry.runningBalance < -0.001
                              ? 'text-[#065F46] font-bold'
                              : 'text-[#0F1F1A]'
                          }`}
                          dir="ltr"
                        >
                          {entry.runningBalance < -0.001
                            ? formatPKR(Math.abs(entry.runningBalance))
                            : formatPKR(entry.runningBalance)}
                        </span>
                        {entry.runningBalance < -0.001 && (
                          <span className="ms-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                            {tl.advanceBadge}
                          </span>
                        )}
                      </p>
                      {(itemsSummary || hasNote) && (
                        <p
                          dir="auto"
                          className="bidi-plain text-[11px] text-[#64748B] truncate leading-snug"
                        >
                          {itemsSummary || entry.note}
                        </p>
                      )}
                      {hasTags && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {isImported && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-semibold text-[#475569] leading-none">
                              {tl.importedBadge}
                            </span>
                          )}
                          {isInstallments && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] font-semibold text-[#1D4ED8] leading-none">
                              {tl.installmentsTag}
                            </span>
                          )}
                          {isCostMissing && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[10px] font-semibold text-[#B45309] leading-none">
                              {tl.costNotEnteredBadge}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Col 2: I Gave (red for installment/udhaar, muted for cash sale) */}
                    <div className="text-end self-center min-w-0">
                      {isGaveInst || isCash ? (
                        <span
                          data-testid="ledger-row-gave"
                          className={`text-xs sm:text-sm font-num whitespace-nowrap ${
                            isGaveInst
                              ? 'font-bold text-[#DC2626]'
                              : 'font-semibold text-[#475569]'
                          }`}
                          dir="ltr"
                        >
                          {formatExactPKR(entry.amount)}
                        </span>
                      ) : (
                        <span className="text-xs text-[#CBD5E1]" aria-hidden="true">
                          —
                        </span>
                      )}
                    </div>

                    {/* Col 3: I Got (green) */}
                    <div className="text-end self-center min-w-0">
                      {isGot ? (
                        <span
                          data-testid="ledger-row-got"
                          className="text-xs sm:text-sm font-bold font-num text-[#0B6B4F] whitespace-nowrap"
                          dir="ltr"
                        >
                          {formatExactPKR(entry.amount)}
                        </span>
                      ) : (
                        <span className="text-xs text-[#CBD5E1]" aria-hidden="true">
                          —
                        </span>
                      )}
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Fixed Bottom Action Bar: Red "I GAVE" and Green "I GOT" — hidden for fixed Cash customer */}
      {!isCashCustomer && (
        <div className="no-print fixed bottom-0 inset-x-0 lg:start-64 lg:end-0 z-40 fixed-bottom-bar bg-white border-t border-[#DDE5E1] px-page-safe pt-3 shadow-[0_-2px_10px_rgba(15,31,26,0.06)]">
          <div className="max-w-5xl mx-auto grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenGave}
              className="min-h-[54px] px-2.5 py-1.5 rounded-xl bg-[#DC2626] text-white font-bold text-sm sm:text-base hover:bg-[#B91C1C] active:scale-[0.98] transition shadow-sm text-center leading-snug"
            >
              {tl.iGaveBtn}
            </button>
            <button
              type="button"
              onClick={onOpenGot}
              className="min-h-[54px] px-2.5 py-1.5 rounded-xl bg-[#0B6B4F] text-white font-bold text-sm sm:text-base hover:bg-[#08543D] active:scale-[0.98] transition shadow-sm text-center leading-snug"
            >
              {tl.iGotBtn}
            </button>
          </div>
        </div>
      )}

      {/* Printable PDF Customer Statement (All entries with running balance + Total due now) */}
      <div className="hidden print-only space-y-4">
        <div className="border-b-2 border-[#0B6B4F] pb-3 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold">
              <bdi className="bidi-plain">{business.name}</bdi>
            </h1>
            <p className="text-sm text-[#4A5D56]">
              {tl.printSubtitle}
              {business.phone ? ` · ${business.phone}` : ''}
            </p>
          </div>
          <div className="text-end text-xs text-[#4A5D56]">
            <p>
              {tl.datePrefix} {formatDate(today, lang)}
            </p>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 border border-[#CBD5E1] rounded-xl p-3">
          <div className="space-y-0.5 text-sm">
            <p className="text-base font-bold">
              <bdi className="bidi-plain">{customer.name}</bdi>
            </p>
            {customer.phone && (
              <p className="text-xs text-[#4A5D56]">
                {tl.phonePrefix}{' '}
                <span className="font-num" dir="ltr">
                  {customer.phone}
                </span>
              </p>
            )}
            {customer.address && (
              <p className="text-xs text-[#4A5D56]">
                {tl.addressPrefix} <bdi className="bidi-plain">{customer.address}</bdi>
              </p>
            )}
            {customer.guarantorName && (
              <p className="text-xs text-[#4A5D56]">
                {tl.guarantorPrefix}{' '}
                <bdi className="bidi-plain">{customer.guarantorName}</bdi>
                {customer.guarantorPhone ? ` (${customer.guarantorPhone})` : ''}
              </p>
            )}
          </div>
          <div className="text-end text-xs space-y-1">
            {summary.effectiveMonthlyInstallment && summary.effectiveMonthlyInstallment > 0 && (
              <p>
                {tl.monthlyPlanLabel}:{' '}
                <strong className="font-num" dir="ltr">
                  {formatPKR(summary.effectiveMonthlyInstallment)}
                </strong>
              </p>
            )}
            {summary.isOverdue && summary.computedNextDueDate && (
              <p className="font-bold text-[#B91C1C]">
                {tl.overdueSinceLine(
                  formatPKR(summary.overdueAmount),
                  formatDate(summary.computedNextDueDate, lang)
                )}
              </p>
            )}
            {summary.isDueToday && (
              <p className="font-bold text-[#B45309]">
                {tl.dueTodayAmountLine(formatPKR(summary.dueTodayAmount))}
              </p>
            )}
            {summary.nextFutureDueDate && (
              <p>
                {tl.nextDueDateLabel}:{' '}
                <strong>{formatDate(summary.nextFutureDueDate, lang)}</strong>
              </p>
            )}
          </div>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#CBD5E1] bg-[#F7F9F8]">
              <th className="py-2 px-2 text-start">{t.canvasLedger.colDate}</th>
              <th className="py-2 px-2 text-start">{t.canvasLedger.colDetail}</th>
              <th className="py-2 px-2 text-end">{t.canvasLedger.colGave}</th>
              <th className="py-2 px-2 text-end">{t.canvasLedger.colGot}</th>
              <th className="py-2 px-2 text-end">{t.canvasLedger.colBalance}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF0EE]">
            {summary.entriesAsc.map((e) => {
              const typeLabel =
                e.type === 'gave_cash'
                  ? t.canvasLedger.entryPurchaseCash
                  : e.type === 'gave_installment'
                    ? e.isUdhaar
                      ? t.canvasLedger.entryPurchaseUdhaar
                      : t.canvasLedger.entryPurchaseInstallment
                    : e.isAdvance
                      ? tl.entryAdvance
                      : t.canvasLedger.entryPayment;
              return (
                <tr key={e.id}>
                  <td className="py-2 px-2 whitespace-nowrap">{formatDate(e.date, lang)}</td>
                  <td className="py-2 px-2">
                    <div>
                      {typeLabel}
                      {e.note ? (
                        <>
                          {' · '}
                          <bdi className="bidi-plain">{e.note}</bdi>
                        </>
                      ) : null}
                    </div>
                    {e.items && e.items.length > 0 && (
                      <div className="mt-0.5 space-y-0.5 text-xs text-[#4A5D56]">
                        {e.items.map((it) => (
                          <div key={it.id} dir="auto" className="bidi-plain">
                            {formatItemLine(it)}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-2 text-end font-num" dir="ltr">
                    {e.type !== 'got' ? formatExactPKR(e.amount) : '—'}
                  </td>
                  <td className="py-2 px-2 text-end font-num" dir="ltr">
                    {e.type === 'got' ? formatExactPKR(e.amount) : '—'}
                  </td>
                  <td
                    className={`py-2 px-2 text-end font-bold font-num ${
                      e.runningBalance < -0.001 ? 'text-[#0B6B4F]' : ''
                    }`}
                    dir="ltr"
                  >
                    {e.runningBalance < -0.001
                      ? `${formatPKR(Math.abs(e.runningBalance))} (${tl.advanceBadge})`
                      : formatPKR(e.runningBalance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#0F1F1A] bg-[#F7F9F8]">
              <td colSpan={4} className="py-2.5 px-2 font-bold text-base">
                {isAdvance ? tl.advanceBalanceLabel : tl.totalDueNowLabel}
              </td>
              <td
                className={`py-2.5 px-2 text-end font-bold font-num text-base ${
                  isAdvance ? 'text-[#0B6B4F]' : 'text-[#B91C1C]'
                }`}
                dir="ltr"
              >
                {formatPKR(isAdvance ? Math.abs(summary.balance) : summary.receivable)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Installment Plan / Set Due Date Modal */}
      {planModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full sm:max-w-md max-h-[96dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden my-auto"
          >
            <div className="px-5 py-3 border-b border-[#EBF0EE] flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-[#0F1F1A]">
                {isUdhaarModal ? tl.udhaarDueDateModalTitle : tl.planModalTitle}
              </h3>
              <button
                type="button"
                onClick={requestClosePlan}
                aria-label={t.close}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSavePlan} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-3">
                {summary.activePlans.length > 1 && (
                  <div>
                    <label className="block text-xs font-bold text-[#4A5D56] mb-1">
                      {tl.planSelectLabel}
                    </label>
                    <select
                      value={editingPlan?.id || ''}
                      onChange={(e) => {
                        const nextPlan = summary.activePlans.find(
                          (p) => p.id === e.target.value
                        );
                        populatePlanFields(nextPlan);
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                    >
                      {summary.activePlans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {getPlanTitle(plan)}
                          {!plan.isSavedPlan && plan.saleDate
                            ? ` (${formatDate(plan.saleDate, lang)})`
                            : ''}
                          {' — '}
                          {formatPKR(plan.remainingAmount)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!isUdhaarModal && (
                  <CalcAmountBox
                    variant="compact"
                    accent="green"
                    label={tl.planMonthlyInputLabel}
                    rawValue={planMonthlyStr}
                    active={true}
                    placeholder="500"
                    onFocusField={() => {
                      planReplaceNextRef.current = true;
                      setPlanKeypadOpen(true);
                    }}
                    onClearField={() => {
                      planReplaceNextRef.current = false;
                      setPlanMonthlyStr('');
                    }}
                    clearAriaLabel={t.gaveSheet.clearAmountAria}
                  />
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[#4A5D56]">
                      {isUdhaarModal ? tl.udhaarDueDateInputLabel : tl.planDueDateInputLabel}
                    </label>
                    {planDueDate && (
                      <button
                        type="button"
                        onClick={() => setPlanDueDate('')}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline"
                      >
                        {tl.planClearDueDate}
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    dir="ltr"
                    min={getValidDateBounds().min}
                    max={getValidDateBounds().max}
                    value={planDueDate}
                    onChange={(e) => {
                      setPlanError('');
                      setPlanDueDate(e.target.value);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-base font-num focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
                {planError && (
                  <p className="text-xs font-bold text-[#B91C1C]" role="alert">
                    {planError}
                  </p>
                )}

                {!isUdhaarModal && (
                  <div className="pt-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-[#4A5D56]">
                        {tl.planMonthlyInputLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPlanKeypadOpen((v) => !v)}
                        className="text-xs font-bold text-[#0B6B4F] hover:underline inline-flex items-center gap-1 py-0.5"
                      >
                        <Calculator className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {planKeypadOpen
                            ? t.calculator.hideKeypadBtn
                            : t.calculator.showKeypadBtn}
                        </span>
                      </button>
                    </div>
                    {planKeypadOpen && (
                      <DigiCalculatorKeypad
                        accent="green"
                        compact
                        desktopCompact
                        showDesktopToggle={false}
                        activeRawValue={planMonthlyStr}
                        onKeyPress={(k) =>
                          applyCalcKeyToSetter(setPlanMonthlyStr, k, planReplaceNextRef)
                        }
                        onRecallMemory={(valStr) => {
                          planReplaceNextRef.current = true;
                          setPlanMonthlyStr(valStr);
                        }}
                        backspaceAriaLabel={t.pin.backspaceLabel}
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="shrink-0 bg-white border-t border-[#EBF0EE] px-4 py-2.5 flex items-center gap-2.5 z-10 shadow-[0_-2px_6px_rgba(0,0,0,0.04)]">
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="flex-1 min-h-[44px] rounded-full bg-[#15803D] text-white font-bold text-sm hover:bg-[#166534] disabled:opacity-60 shadow-sm"
                >
                  {savingPlan ? t.saving : t.save}
                </button>
                <button
                  type="button"
                  onClick={requestClosePlan}
                  className="min-h-[44px] px-4 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Entry Modal (Amount with Built-in Calculator Keypad, Note, Date) */}
      {editingEntry && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full sm:max-w-md max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[#EBF0EE] flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-[#0F1F1A]">{tl.editEntryTitle}</h3>
              <button
                type="button"
                onClick={requestCloseEdit}
                aria-label={t.close}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSaveEditedEntry} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-3">
                <CalcAmountBox
                  variant="compact"
                  accent={editingEntry.type === 'got' ? 'green' : 'red'}
                  label={tl.editEntryAmountLabel}
                  rawValue={editAmountStr}
                  active={true}
                  decimal
                  placeholder="0"
                  onFocusField={() => {
                    editReplaceNextRef.current = true;
                  }}
                  onClearField={() => {
                    editReplaceNextRef.current = false;
                    setEditAmountStr('');
                  }}
                  clearAriaLabel={t.gaveSheet.clearAmountAria}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#4A5D56] mb-1">
                      {tl.editEntryNoteLabel}
                    </label>
                    <input
                      type="text"
                      dir="auto"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-base focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#4A5D56] mb-1">
                      {tl.editEntryDateLabel}
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      min={getValidDateBounds().min}
                      max={getValidDateBounds().max}
                      value={editDate}
                      onChange={(e) => {
                        setEditError('');
                        if (e.target.value) setEditDate(e.target.value);
                      }}
                      className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-base font-num focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>
                </div>

                {editError && (
                  <p className="text-xs font-bold text-[#B91C1C]" role="alert">
                    {editError}
                  </p>
                )}
              </div>

              <div className="shrink-0 bg-white border-t border-[#EBF0EE] px-4 py-2 flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className={`flex-1 min-h-[44px] rounded-full text-white font-bold text-sm disabled:opacity-60 ${
                    editingEntry.type === 'got'
                      ? 'bg-[#15803D] hover:bg-[#166534]'
                      : 'bg-[#B91C1C] hover:bg-[#991B1B]'
                  }`}
                >
                  {savingEdit ? t.saving : t.save}
                </button>
                <button
                  type="button"
                  onClick={requestCloseEdit}
                  className="min-h-[44px] px-4 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
                >
                  {t.cancel}
                </button>
              </div>

              <DigiCalculatorKeypad
                accent={editingEntry.type === 'got' ? 'green' : 'red'}
                compact
                desktopCompact
                hideKeypadLabel={t.calculator.hideKeypadBtn}
                showKeypadLabel={t.calculator.showKeypadBtn}
                activeRawValue={editAmountStr}
                onKeyPress={(k) => {
                  if (editError) setEditError('');
                  applyCalcKeyToSetter(setEditAmountStr, k, editReplaceNextRef);
                }}
                onRecallMemory={(valStr) => {
                  editReplaceNextRef.current = true;
                  setEditAmountStr(valStr);
                }}
                backspaceAriaLabel={t.pin.backspaceLabel}
              />
            </form>
          </div>
        </div>
      )}

      {/* Entry Details Modal */}
      <EntryDetailsModal
        mode="customer"
        entry={detailsEntry}
        customerMonthlyInstallment={customer.monthlyInstallment}
        linkedAdvanceAmount={
          detailsEntry && detailsEntry.type === 'gave_installment'
            ? summary.entriesAsc.find(
                (e) => e.linkedEntryId === detailsEntry.id && e.type === 'got'
              )?.amount ?? detailsEntry.advanceAmount
            : undefined
        }
        lang={lang}
        onOpenReceipt={handleEntryClick}
        onEdit={openEditEntry}
        onDelete={(e) => setEntryToDelete(e)}
        onClose={() => setDetailsEntry(null)}
      />

      {/* Confirm Delete Entry */}
      <ConfirmModal
        lang={lang}
        open={Boolean(entryToDelete)}
        title={tl.deleteEntryTitle}
        message={tl.deleteEntryMessage}
        confirmLabel={tl.deleteConfirmBtn}
        danger
        busy={deletingEntry}
        onConfirm={handleConfirmDeleteEntry}
        onCancel={() => setEntryToDelete(null)}
      />

      {/* Confirm Delete Customer */}
      <ConfirmModal
        lang={lang}
        open={confirmDeleteCust}
        title={tl.deleteTitle}
        message={tl.deleteMessage(customer.name)}
        confirmLabel={tl.deleteConfirmBtn}
        danger
        busy={deletingCust}
        onConfirm={handleConfirmDeleteCustomer}
        onCancel={() => setConfirmDeleteCust(false)}
      />

      <DiscardChangesModal
        lang={lang}
        open={discardTarget !== null}
        onCancel={() => setDiscardTarget(null)}
        onDiscard={() => {
          const target = discardTarget;
          setDiscardTarget(null);
          if (target === 'plan') setPlanModalOpen(false);
          if (target === 'edit') setEditingEntry(null);
        }}
      />

      <DigiKhataPdfPreviewScreen
        lang={lang}
        open={pdfImportOpen}
        activeBusinessId={business.id}
        activeBusinessName={business.name}
        existingCustomers={[lockedPdfCustomer]}
        lockedCustomer={lockedPdfCustomer}
        singleFileOnly
        onDataChanged={onRefreshData}
        onClose={() => setPdfImportOpen(false)}
      />
    </div>
  );
};
