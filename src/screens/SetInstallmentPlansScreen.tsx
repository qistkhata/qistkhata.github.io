import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Save,
} from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Customer, Language, LedgerEntry } from '../types/models';
import { computeCustomerLedger, formatPKR } from '../utils/formatters';
import {
  getValidDateBounds,
  isValidAppDateISO,
  useLocalTodayISO,
} from '../utils/localDate';
import {
  resolveNativeReplaceChange,
  resolveNativeReplaceKeyDown,
} from '../utils/nativeNumericReplace';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from '../components/DiscardChangesModal';

interface SetInstallmentPlansScreenProps {
  lang: Language;
  open: boolean;
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  onSavePlan: (
    customer: Customer,
    monthlyAmount: number,
    firstDueDate: string
  ) => Promise<void>;
  onClose: () => void;
}

const LABELS: Record<
  Language,
  {
    title: string;
    subtitle: string;
    empty: string;
    balanceLabel: string;
    monthlyLabel: string;
    nextDueLabel: string;
    saveBtn: string;
    savedBadge: string;
    saving: string;
    invalidHint: string;
    previewLine: (months: number, regular: string, last: string, hasDiff: boolean) => string;
    closeAria: string;
    planSavedTag: string;
  }
> = {
  ur: {
    title: 'قسط کے منصوبے مقرر کریں',
    subtitle: 'صرف بقایا والے گاہک دکھائے جا رہے ہیں۔ محفوظ شدہ پلان ری کنسلیئیشن سے تبدیل نہیں ہوتا۔',
    empty: 'اس کاروبار میں بقایا والا کوئی گاہک موجود نہیں۔',
    balanceLabel: 'بقایا',
    monthlyLabel: 'ماہانہ قسط',
    nextDueLabel: 'اگلی قسط کی تاریخ',
    saveBtn: 'محفوظ کریں',
    savedBadge: 'محفوظ ہو گیا',
    saving: 'محفوظ...',
    invalidHint: 'درست ماہانہ رقم اور تاریخ درج کریں۔',
    previewLine: (months, regular, last, hasDiff) =>
      months === 1
        ? `1 قسط: آخری ${last}`
        : hasDiff
          ? `${months} مہینے باقی · ${regular}/ماہ · آخری قسط ${last}`
          : `${months} مہینے باقی · ${regular}/ماہ`,
    closeAria: 'بند کریں',
    planSavedTag: 'منصوبہ محفوظ',
  },
  roman: {
    title: 'Set installment plans',
    subtitle: 'Sirf balance > 0 wale customers. Saved plan reconciliation se clear ya overwrite nahi hota.',
    empty: 'Is business mein balance > 0 wala koi customer nahi hai.',
    balanceLabel: 'Balance',
    monthlyLabel: 'Monthly installment',
    nextDueLabel: 'Next due date',
    saveBtn: 'Save',
    savedBadge: 'Saved',
    saving: 'Saving...',
    invalidHint: 'Sahi monthly amount aur date likhein.',
    previewLine: (months, regular, last, hasDiff) =>
      months === 1
        ? `1 month left · Last ${last}`
        : hasDiff
          ? `${months} months left · ${regular}/mo · Last ${last}`
          : `${months} months left · ${regular}/mo`,
    closeAria: 'Band karein',
    planSavedTag: 'Saved plan',
  },
  en: {
    title: 'Set installment plans',
    subtitle: 'Customers with balance > 0. Saved plans are never cleared or overwritten by reconciliation.',
    empty: 'No customers with a balance > 0 in this business.',
    balanceLabel: 'Balance',
    monthlyLabel: 'Monthly installment',
    nextDueLabel: 'Next due date',
    saveBtn: 'Save',
    savedBadge: 'Saved',
    saving: 'Saving...',
    invalidHint: 'Enter a valid monthly amount and date.',
    previewLine: (months, regular, last, hasDiff) =>
      months === 1
        ? `1 month left · Last installment ${last}`
        : hasDiff
          ? `${months} months left · ${regular}/mo · Last installment ${last}`
          : `${months} months left · ${regular}/mo`,
    closeAria: 'Close',
    planSavedTag: 'Plan saved',
  },
  ps: {
    title: 'د قسطونو پلانونه وټاکئ',
    subtitle: 'یوازې هغه پیرودونکي ښودل کېږي چې باقي یې تر صفر زیات وي. خوندي شوی پلان د حساب له برابرولو سره نه بدلېږي.',
    empty: 'په دې کاروبار کې د باقي لرونکی کوم پیرودونکی نشته.',
    balanceLabel: 'باقي',
    monthlyLabel: 'میاشتنۍ قسط',
    nextDueLabel: 'د راتلونکې قسط نېټه',
    saveBtn: 'خوندي کول',
    savedBadge: 'خوندي شو',
    saving: 'خوندي کېږي...',
    invalidHint: 'سمه میاشتنۍ اندازه او نېټه ولیکئ.',
    previewLine: (months, regular, last, hasDiff) =>
      months === 1
        ? `1 قسط: وروستۍ ${last}`
        : hasDiff
          ? `${months} میاشتې پاتې · ${regular}/میاشت · وروستۍ قسط ${last}`
          : `${months} میاشتې پاتې · ${regular}/میاشت`,
    closeAria: 'بندول',
    planSavedTag: 'پلان خوندي دی',
  },
};

export const SetInstallmentPlansScreen: React.FC<SetInstallmentPlansScreenProps> = ({
  lang,
  open,
  customers,
  ledgerEntries,
  onSavePlan,
  onClose,
}) => {
  const today = useLocalTodayISO();
  const [monthlyInputs, setMonthlyInputs] = useState<Record<string, string>>({});
  const [dateInputs, setDateInputs] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({});
  const [errorIds, setErrorIds] = useState<Record<string, string>>({});
  const [discardOpen, setDiscardOpen] = useState(false);
  const armedMonthlyIdRef = useRef<string | null>(null);

  const owingRows = useMemo(() => {
    return customers
      .map((customer) => ({
        customer,
        summary: computeCustomerLedger(customer, ledgerEntries, today),
      }))
      .filter((row) => row.summary.receivable > 0)
      .sort((a, b) => a.customer.name.localeCompare(b.customer.name));
  }, [customers, ledgerEntries, today]);

  const hasDirtyRows = open && Object.values(dirtyMap).some(Boolean);

  const requestClose = () => {
    if (savingId) return;
    handleBackOrCloseWithDirty(
      hasDirtyRows,
      () => setDiscardOpen(true),
      () => {
        setDirtyMap({});
        onClose();
      }
    );
  };

  useBackHandler(open, BACK_PRIORITY.SHEET, requestClose);

  if (!open) return null;

  const ui = LABELS[lang] || LABELS.en;
  const dir = getLanguageDir(lang);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const t = getTranslations(lang);
  const dateBounds = getValidDateBounds();

  const handleSaveRow = async (customer: Customer, monthlyStr: string, dateStr: string) => {
    const monthly = Math.round(Number(monthlyStr));
    if (!Number.isFinite(monthly) || monthly <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      setErrorIds((prev) => ({ ...prev, [customer.id]: ui.invalidHint }));
      return;
    }
    if (!isValidAppDateISO(dateStr)) {
      setErrorIds((prev) => ({
        ...prev,
        [customer.id]: t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear),
      }));
      return;
    }

    setSavingId(customer.id);
    setErrorIds((prev) => {
      if (!(customer.id in prev)) return prev;
      const next = { ...prev };
      delete next[customer.id];
      return next;
    });
    try {
      await onSavePlan(customer, monthly, dateStr);
      setSavedIds((prev) => ({ ...prev, [customer.id]: true }));
      setDirtyMap((prev) => ({ ...prev, [customer.id]: false }));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-[#F4F7F5] flex flex-col overflow-hidden"
    >
      <header className="bg-white border-b border-[#DDE5E1] px-4 py-3 flex items-center gap-3 shrink-0 shadow-2xs">
        <button
          type="button"
          onClick={requestClose}
          aria-label={ui.closeAria}
          className="min-h-[42px] min-w-[42px] rounded-xl border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] flex items-center justify-center text-[#0F1F1A] shrink-0"
        >
          <BackIcon className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-base sm:text-lg font-bold text-[#0F1F1A] truncate">
            {ui.title}
          </h1>
          <p className="text-[11px] text-[#4A5D56] leading-snug">{ui.subtitle}</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
        <div className="max-w-3xl mx-auto space-y-3 pb-8">
          {owingRows.length === 0 ? (
            <div className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] p-8 text-center">
              <Calendar className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
              <p className="text-sm text-[#4A5D56]">{ui.empty}</p>
            </div>
          ) : (
            owingRows.map(({ customer, summary }) => {
              const defaultMonthly =
                customer.savedPlanMonthly ?? customer.monthlyInstallment ?? '';
              const defaultDate =
                customer.savedPlanFirstDueDate ?? summary.computedNextDueDate ?? '';

              const monthlyVal =
                customer.id in monthlyInputs
                  ? monthlyInputs[customer.id]
                  : defaultMonthly
                    ? String(defaultMonthly)
                    : '';
              const dateVal =
                customer.id in dateInputs ? dateInputs[customer.id] : defaultDate;

              const previewMonthly = Math.round(Number(monthlyVal));
              const previewMonths =
                previewMonthly > 0 ? Math.ceil(summary.receivable / previewMonthly) : 0;
              const previewLast =
                previewMonths > 0
                  ? summary.receivable - previewMonthly * (previewMonths - 1)
                  : 0;
              const rowErr = errorIds[customer.id];
              const isSaving = savingId === customer.id;
              const justSaved = Boolean(savedIds[customer.id]);

              return (
                <div
                  key={customer.id}
                  className="rounded-2xl bg-white border border-[#DDE5E1] p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-bold text-[#0F1F1A] truncate" dir="auto">
                        {customer.name}
                      </p>
                      {summary.hasSavedPlan && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--theme-primary-text)] mt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{ui.planSavedTag}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-[10px] font-semibold text-[#64748B]">
                        {ui.balanceLabel}
                      </p>
                      <p className="text-sm sm:text-base font-extrabold font-num text-[#DC2626]" dir="ltr">
                        {formatPKR(summary.receivable)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end">
                    <label className="space-y-1">
                      <span className="block text-[11px] font-semibold text-[#4A5D56]">
                        {ui.monthlyLabel}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        value={monthlyVal}
                        onPointerDown={() => {
                          armedMonthlyIdRef.current = customer.id;
                        }}
                        onFocus={() => {
                          armedMonthlyIdRef.current = customer.id;
                        }}
                        onBlur={() => {
                          if (armedMonthlyIdRef.current === customer.id) {
                            armedMonthlyIdRef.current = null;
                          }
                        }}
                        onKeyDown={(e) => {
                          const res = resolveNativeReplaceKeyDown(
                            e.key,
                            armedMonthlyIdRef.current === customer.id,
                            e.ctrlKey || e.metaKey || e.altKey
                          );
                          armedMonthlyIdRef.current = res.nextArmed ? customer.id : null;
                          if (res.handled && res.nextValue !== undefined) {
                            e.preventDefault();
                            const nextVal = res.nextValue;
                            setMonthlyInputs((prev) => ({ ...prev, [customer.id]: nextVal }));
                            setSavedIds((prev) => ({ ...prev, [customer.id]: false }));
                            setDirtyMap((prev) => ({ ...prev, [customer.id]: true }));
                          }
                        }}
                        onChange={(e) => {
                          const ne = e.nativeEvent as InputEvent;
                          const res = resolveNativeReplaceChange(
                            e.target.value,
                            armedMonthlyIdRef.current === customer.id,
                            ne.inputType,
                            ne.data,
                            false
                          );
                          armedMonthlyIdRef.current = res.nextArmed ? customer.id : null;
                          setMonthlyInputs((prev) => ({ ...prev, [customer.id]: res.nextValue }));
                          setSavedIds((prev) => ({ ...prev, [customer.id]: false }));
                          setDirtyMap((prev) => ({ ...prev, [customer.id]: true }));
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-num font-bold text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                        placeholder="0"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-[11px] font-semibold text-[#4A5D56]">
                        {ui.nextDueLabel}
                      </span>
                      <input
                        type="date"
                        dir="ltr"
                        min={dateBounds.min}
                        max={dateBounds.max}
                        value={dateVal}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDateInputs((prev) => ({ ...prev, [customer.id]: v }));
                          setSavedIds((prev) => ({ ...prev, [customer.id]: false }));
                          setDirtyMap((prev) => ({ ...prev, [customer.id]: true }));
                          setErrorIds((prev) => {
                            if (!(customer.id in prev)) return prev;
                            const next = { ...prev };
                            delete next[customer.id];
                            return next;
                          });
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-num text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleSaveRow(customer, monthlyVal, dateVal)}
                      className="min-h-[42px] px-4 rounded-xl bg-[var(--theme-primary)] text-white text-xs font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {justSaved ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <Save className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {isSaving ? ui.saving : justSaved ? ui.savedBadge : ui.saveBtn}
                      </span>
                    </button>
                  </div>

                  {previewMonths > 0 && (
                    <p className="text-[11px] font-semibold text-[#4A5D56] font-num">
                      {ui.previewLine(
                        previewMonths,
                        formatPKR(previewMonthly),
                        formatPKR(previewLast),
                        previewMonths > 1 && previewLast !== previewMonthly
                      )}
                    </p>
                  )}

                  {rowErr && (
                    <p className="text-[11px] font-bold text-[#B91C1C]">{rowErr}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <DiscardChangesModal
        lang={lang}
        open={discardOpen}
        onCancel={() => setDiscardOpen(false)}
        onDiscard={() => {
          setDiscardOpen(false);
          setDirtyMap({});
          setMonthlyInputs({});
          setDateInputs({});
          onClose();
        }}
      />
    </div>
  );
};
