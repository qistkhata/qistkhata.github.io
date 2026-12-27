import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  scrollElementIntoVisibleArea,
  useHideableKeypad,
} from '../hooks/useHideableKeypad';
import { useVisualViewportFit } from '../hooks/useVisualViewportFit';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type {
  Language,
  WalletAccount,
  WalletCategory,
  WalletCategoryKind,
  WalletEntry,
  WalletEntryKind,
} from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  hasCalcOperator,
} from '../utils/calcExpression';
import { markEnterActionHandled } from '../utils/keyboardEnter';
import { formatDate, formatNumber, generateId } from '../utils/formatters';
import {
  getLocalTodayISO,
  getValidDateBounds,
  isValidAppDateISO,
  normalizeLocalDateISO,
} from '../utils/localDate';
import {
  getWalletAccountDisplayName,
  getWalletCategoryDisplayName,
} from '../utils/wallet';
import { CalcAmountBox } from './CalcAmountBox';
import { ConfirmModal } from './ConfirmModal';
import { DigiCalculatorKeypad, type DigiKeypadKey } from './DigiCalculatorKeypad';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from './DiscardChangesModal';

interface WalletEntrySheetProps {
  open: boolean;
  kind: WalletEntryKind;
  editingEntry: WalletEntry | null;
  lang: Language;
  accounts: WalletAccount[];
  balancesById: Record<string, number>;
  categories: WalletCategory[];
  defaultAccountId: string;
  onSaveEntry: (entry: WalletEntry, isEdit: boolean) => Promise<void>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
  onQuickAddCategory: (kind: WalletCategoryKind, name: string) => Promise<WalletCategory>;
  onClose: () => void;
}

function formatSignedRs(val: number): string {
  const rounded = Math.round(val);
  return rounded < 0
    ? `-Rs. ${formatNumber(Math.abs(rounded))}`
    : `Rs. ${formatNumber(rounded)}`;
}

export const WalletEntrySheet: React.FC<WalletEntrySheetProps> = ({
  open,
  kind,
  editingEntry,
  lang,
  accounts,
  balancesById,
  categories,
  defaultAccountId,
  onSaveEntry,
  onDeleteEntry,
  onQuickAddCategory,
  onClose,
}) => {
  const t = getTranslations(lang);
  const tw = t.wallet;
  const dir = getLanguageDir(lang);

  const effectiveKind: WalletEntryKind = editingEntry ? editingEntry.kind : kind;
  const isEdit = Boolean(editingEntry);

  const [amountRaw, setAmountRaw] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(getLocalTodayISO());
  const [note, setNote] = useState('');
  const [noteFocused, setNoteFocused] = useState(false);
  const [dateFocused, setDateFocused] = useState(false);
  const [addingCatOpen, setAddingCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const amountFieldRef = useRef<HTMLDivElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const lastSessionKeyRef = useRef<string | null>(null);
  const replaceNextRef = useRef(true);

  useVisualViewportFit(open, sheetRef);

  const [discardOpen, setDiscardOpen] = useState(false);
  const savingRef = useRef(false);
  const initialSnapshotRef = useRef('');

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

  const matchingCategories = useMemo(() => {
    if (effectiveKind === 'transfer') return [];
    return categories.filter((c) => c.kind === effectiveKind && !c.isSystem);
  }, [categories, effectiveKind]);

  useEffect(() => {
    if (!open) {
      lastSessionKeyRef.current = null;
      return;
    }
    const sessionKey = `${editingEntry?.id || 'new'}:${kind}`;
    if (lastSessionKeyRef.current === sessionKey) return;
    lastSessionKeyRef.current = sessionKey;
    setError('');
    setSaving(false);
    setConfirmDeleteOpen(false);
    setDiscardOpen(false);
    setAddingCatOpen(false);
    setNewCatName('');
    setNoteFocused(false);
    setDateFocused(false);
    replaceNextRef.current = true;
    setKeypadOpen(true);
    if (
      sheetRef.current &&
      !sheetRef.current.contains(document.activeElement)
    ) {
      sheetRef.current.focus({ preventScroll: true });
    }

    if (editingEntry) {
      const initAmt = editingEntry.amount > 0 ? String(Math.round(editingEntry.amount)) : '';
      const initAcc = editingEntry.accountId || defaultAccountId || accounts[0]?.id || '';
      const initToAcc =
        editingEntry.toAccountId ||
        accounts.find((a) => a.id !== editingEntry.accountId)?.id ||
        '';
      const initCat = editingEntry.categoryId || '';
      const initDate = normalizeLocalDateISO(editingEntry.date);
      const initNote = editingEntry.note || '';
      setAmountRaw(initAmt);
      setAccountId(initAcc);
      setToAccountId(initToAcc);
      setCategoryId(initCat);
      setDate(initDate);
      setNote(initNote);
      initialSnapshotRef.current = JSON.stringify([initAmt, initAcc, initToAcc, initCat, initDate, initNote]);
    } else {
      const initialAcc = defaultAccountId || accounts[0]?.id || '';
      const otherAcc = accounts.find((a) => a.id !== initialAcc)?.id || '';
      const firstCat = categories.find((c) => c.kind === kind && !c.isSystem);
      const initCat = firstCat?.id || '';
      const initDate = getLocalTodayISO();
      setAmountRaw('');
      setAccountId(initialAcc);
      setToAccountId(otherAcc);
      setCategoryId(initCat);
      setDate(initDate);
      setNote('');
      initialSnapshotRef.current = JSON.stringify(['', initialAcc, otherAcc, initCat, initDate, '']);
    }
  }, [open, editingEntry, kind, defaultAccountId, accounts, categories, setKeypadOpen]);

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

  const evalAmount = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? Math.max(0, Math.round(res.value)) : 0;
  };

  const evaluateInPlace = useCallback(() => {
    setAmountRaw((prev) => {
      if (!prev) return prev;
      const res = evaluateCalcExpression(prev);
      if (!res.valid || res.value === null) return prev;
      return formatEvaluatedFieldValue(res.value, 'money');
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

  const currentSnapshot = JSON.stringify([amountRaw, accountId, toAccountId, categoryId, date, note]);
  const isDirty = open && currentSnapshot !== initialSnapshotRef.current;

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

  if (!open) return null;

  const currentAmount = evalAmount(amountRaw);
  const amountFormatted = formatNumber(currentAmount);

  const headerBg =
    effectiveKind === 'out'
      ? 'bg-[#B91C1C]'
      : effectiveKind === 'in'
        ? 'bg-[#15803D]'
        : 'bg-[#0F2A22]';
  const accentColor: 'red' | 'green' = effectiveKind === 'out' ? 'red' : 'green';
  const primaryBtnBg =
    effectiveKind === 'out'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
      : effectiveKind === 'in'
        ? 'bg-[#15803D] hover:bg-[#166534]'
        : 'bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)]';

  const headerTitle = isEdit
    ? effectiveKind === 'in'
      ? tw.editEntryTitleIn
      : effectiveKind === 'out'
        ? tw.editEntryTitleOut
        : tw.editEntryTitleTransfer
    : effectiveKind === 'in'
      ? tw.entryTitleIn(amountFormatted)
      : effectiveKind === 'out'
        ? tw.entryTitleOut(amountFormatted)
        : tw.entryTitleTransfer(amountFormatted);

  const handleQuickAddCatSubmit = async () => {
    if (effectiveKind === 'transfer') return;
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setError(tw.categoryNameRequired);
      return;
    }
    try {
      const created = await onQuickAddCategory(effectiveKind, trimmed);
      setCategoryId(created.id);
      setNewCatName('');
      setAddingCatOpen(false);
      setError('');
    } catch {
      setError(tw.saveFailed);
    }
  };

  const handleSave = async () => {
    if (savingRef.current || saving) return;
    setError('');
    const finalAmount = evalAmount(amountRaw);
    if (finalAmount <= 0) {
      setError(tw.amountRequired);
      return;
    }
    if (!accountId) {
      setError(tw.accountRequired);
      return;
    }
    if (effectiveKind === 'transfer') {
      if (!toAccountId) {
        setError(tw.accountRequired);
        return;
      }
      if (accountId === toAccountId) {
        setError(tw.accountsMustDiffer);
        return;
      }
    } else if (!categoryId) {
      setError(tw.categoryRequired);
      return;
    }

    const dateBounds = getValidDateBounds();
    if (!isValidAppDateISO(date)) {
      setError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      return;
    }

    const nowISO = new Date().toISOString();
    const entry: WalletEntry = {
      id: editingEntry?.id || generateId('we'),
      kind: effectiveKind,
      accountId,
      toAccountId: effectiveKind === 'transfer' ? toAccountId : undefined,
      amount: finalAmount,
      categoryId: effectiveKind === 'transfer' ? undefined : categoryId,
      note: note.trim() || undefined,
      date: normalizeLocalDateISO(date),
      createdAt: editingEntry?.createdAt || nowISO,
      updatedAt: nowISO,
      deletedAt: editingEntry?.deletedAt ?? null,
      source: editingEntry?.source || 'manual',
    };

    savingRef.current = true;
    markEnterActionHandled();
    setSaving(true);
    try {
      await onSaveEntry(entry, isEdit);
    } catch {
      setError(tw.saveFailed);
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
    void handleSave();
  };

  const handleConfirmDelete = async () => {
    if (!editingEntry || !onDeleteEntry) return;
    setSaving(true);
    try {
      await onDeleteEntry(editingEntry.id);
      setConfirmDeleteOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const scrollBottomPadding = isCompactDevice
    ? effectiveKeypadOpen
      ? keypadHeight + 20
      : 84
    : 16;

  const dateBounds = getValidDateBounds();

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col bg-[#F7F9F8] text-[#0F1F1A] h-[100dvh] overflow-hidden lg:bg-black/40 lg:items-center lg:justify-center lg:p-6"
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        className="flex-1 min-h-0 flex flex-col w-full h-full lg:flex-none lg:h-auto lg:max-h-[90dvh] lg:max-w-4xl lg:rounded-2xl lg:bg-[#F7F9F8] lg:overflow-hidden lg:shadow-2xl outline-none"
      >
      {/* Dynamic Colored Header */}
      <header
        className={`shrink-0 ${headerBg} text-white pt-safe shadow-xs`}
      >
        <div className="max-w-2xl lg:max-w-none mx-auto min-h-[56px] px-2.5 sm:px-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleHeaderBack}
            aria-label={t.back}
            className="w-10 h-10 rounded-full hover:bg-white/15 active:bg-white/25 flex items-center justify-center shrink-0 transition"
          >
            <BackIcon className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm sm:text-base font-bold truncate leading-snug">
              <bdi className="bidi-plain">{headerTitle}</bdi>
            </h1>
          </div>
          {isEdit && onDeleteEntry && (
            <button
              type="button"
              onClick={() => {
                if (isCompactDevice) hideKeypad();
                setConfirmDeleteOpen(true);
              }}
              aria-label={tw.deleteEntryBtn}
              className="w-10 h-10 rounded-full hover:bg-white/15 active:bg-white/25 flex items-center justify-center shrink-0 transition"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content + Keypad Container */}
      <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row max-w-2xl lg:max-w-none w-full mx-auto">
        <div
          ref={scrollRef}
          style={{ paddingBottom: `${scrollBottomPadding}px` }}
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 pt-3 space-y-3"
        >
          {/* Large Calculator Amount Display */}
          <div ref={amountFieldRef}>
            <CalcAmountBox
              variant="primary"
              accent={accentColor}
              label={tw.amountLabel}
              rawValue={amountRaw}
              active={effectiveKeypadOpen && !noteFocused && !dateFocused && !addingCatOpen}
              onFocusField={() => {
                setNoteFocused(false);
                setDateFocused(false);
                replaceNextRef.current = true;
                if (isCompactDevice) showKeypad();
              }}
              onClearField={() => {
                setAmountRaw('');
                replaceNextRef.current = false;
                if (isCompactDevice) showKeypad();
              }}
              clearAriaLabel={t.close}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] px-3 py-2 text-xs font-bold text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          {/* Transfer: From Account & To Account */}
          {effectiveKind === 'transfer' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white border border-[#DDE5E1] p-3 space-y-1.5">
                <label className="block text-xs font-bold text-[#4A5D56]">
                  {tw.fromAccountLabel}
                </label>
                <select
                  value={accountId}
                  onFocus={() => {
                    if (isCompactDevice) hideKeypad();
                  }}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setAccountId(nextFrom);
                    if (nextFrom === toAccountId) {
                      const alt = accounts.find((a) => a.id !== nextFrom);
                      if (alt) setToAccountId(alt.id);
                    }
                    setError('');
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-[#F7F9F8] px-2.5 text-sm font-bold text-[#0F1F1A]"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {getWalletAccountDisplayName(acc, lang)} ({formatSignedRs(balancesById[acc.id] ?? acc.openingBalance)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl bg-white border border-[#DDE5E1] p-3 space-y-1.5">
                <label className="block text-xs font-bold text-[#4A5D56]">
                  {tw.toAccountLabel}
                </label>
                <select
                  value={toAccountId}
                  onFocus={() => {
                    if (isCompactDevice) hideKeypad();
                  }}
                  onChange={(e) => {
                    setToAccountId(e.target.value);
                    setError('');
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-[#F7F9F8] px-2.5 text-sm font-bold text-[#0F1F1A]"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {getWalletAccountDisplayName(acc, lang)} ({formatSignedRs(balancesById[acc.id] ?? acc.openingBalance)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <>
              {/* Category Selector */}
              <div className="rounded-xl bg-white border border-[#DDE5E1] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#4A5D56]">
                    {tw.categoryLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isCompactDevice) hideKeypad();
                      setAddingCatOpen((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--theme-primary)] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tw.addCategoryBtn}</span>
                  </button>
                </div>

                {addingCatOpen && (
                  <div className="flex items-center gap-2 pb-1">
                    <input
                      type="text"
                      value={newCatName}
                      onFocus={() => {
                        setNoteFocused(true);
                        if (isCompactDevice) hideKeypad();
                      }}
                      onBlur={() => setNoteFocused(false)}
                      onChange={(e) => setNewCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleQuickAddCatSubmit();
                        }
                      }}
                      placeholder={tw.newCategoryPlaceholder}
                      className="flex-1 min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm bg-[#F7F9F8]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleQuickAddCatSubmit()}
                      className="min-h-[40px] px-3 rounded-lg bg-[var(--theme-primary)] text-white text-xs font-bold hover:bg-[var(--theme-primary-dark)]"
                    >
                      {tw.addCategoryBtn}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {matchingCategories.map((cat) => {
                    const selected = categoryId === cat.id;
                    const activeChipClass =
                      effectiveKind === 'out'
                        ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                        : 'bg-[#15803D] text-white border-[#15803D]';
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryId(cat.id);
                          setError('');
                        }}
                        className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-bold transition ${
                          selected
                            ? activeChipClass
                            : 'bg-[#F7F9F8] text-[#1E293B] border-[#DDE5E1] hover:border-[#94A3B8]'
                        }`}
                      >
                        <bdi className="bidi-plain">
                          {getWalletCategoryDisplayName(cat, lang)}
                        </bdi>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Account Selector */}
              <div className="rounded-xl bg-white border border-[#DDE5E1] p-3 space-y-1.5">
                <label className="block text-xs font-bold text-[#4A5D56]">
                  {tw.accountLabel}
                </label>
                <select
                  value={accountId}
                  onFocus={() => {
                    if (isCompactDevice) hideKeypad();
                  }}
                  onChange={(e) => {
                    setAccountId(e.target.value);
                    setError('');
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-[#F7F9F8] px-2.5 text-sm font-bold text-[#0F1F1A]"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {getWalletAccountDisplayName(acc, lang)} ({formatSignedRs(balancesById[acc.id] ?? acc.openingBalance)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Date & Note Compact Card */}
          <div className="rounded-xl bg-white border border-[#DDE5E1] divide-y divide-[#EBF0EE]">
            {/* Date Row */}
            <div className="px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4A5D56] shrink-0">
                <Calendar className="w-4 h-4 text-[var(--theme-primary)]" />
                <span>{tw.dateLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#64748B] hidden min-[380px]:inline">
                  {formatDate(date, lang)}
                </span>
                <input
                  ref={dateInputRef}
                  type="date"
                  dir="ltr"
                  min={dateBounds.min}
                  max={dateBounds.max}
                  value={date}
                  onFocus={() => {
                    setDateFocused(true);
                    if (isCompactDevice) hideKeypad();
                  }}
                  onBlur={() => setDateFocused(false)}
                  onChange={(e) => {
                    setError('');
                    if (e.target.value) setDate(e.target.value);
                  }}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-[#F7F9F8] px-2 text-xs sm:text-sm font-bold font-num text-[#0F1F1A]"
                />
              </div>
            </div>

            {/* Note Row */}
            <div className="px-3 py-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#64748B] shrink-0" />
              <input
                type="text"
                value={note}
                onFocus={() => {
                  setNoteFocused(true);
                  if (isCompactDevice) hideKeypad();
                }}
                onBlur={() => setNoteFocused(false)}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tw.notePlaceholder}
                aria-label={tw.noteLabel}
                className="flex-1 min-h-[38px] bg-transparent text-sm text-[#0F1F1A] placeholder:text-[#94A3B8] focus:outline-none"
              />
            </div>
          </div>

          {/* Save & Optional Delete buttons inside scroll flow on phones/tablets */}
          {isCompactDevice && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className={`w-full min-h-[48px] rounded-xl ${primaryBtnBg} active:scale-[0.99] text-white font-bold text-base shadow-xs transition disabled:opacity-60`}
              >
                {saving ? t.saving : isEdit ? tw.updateEntryBtn : tw.saveEntryBtn}
              </button>

              {isEdit && onDeleteEntry && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    hideKeypad();
                    setConfirmDeleteOpen(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] font-bold text-sm hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{tw.deleteEntryBtn}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* DESKTOP: Always-visible Save bar + Calculator Keypad */}
        {!isCompactDevice && (
          <div className="shrink-0 flex flex-col lg:w-[380px] lg:border-s lg:border-[#DDE5E1] lg:bg-white lg:justify-end">
            <div className="shrink-0 bg-white border-t border-[#DDE5E1] lg:border-t-0 px-3 py-2 lg:p-3 flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className={`flex-1 min-h-[46px] rounded-xl ${primaryBtnBg} active:scale-[0.99] text-white font-bold text-base shadow-xs transition disabled:opacity-60`}
              >
                {saving ? t.saving : isEdit ? tw.updateEntryBtn : tw.saveEntryBtn}
              </button>
              {isEdit && onDeleteEntry && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="min-h-[46px] px-4 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] font-bold text-sm hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t.delete}</span>
                </button>
              )}
            </div>

            <DigiCalculatorKeypad
              accent={accentColor}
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
              enableKeyboard={!noteFocused && !dateFocused && !addingCatOpen && !confirmDeleteOpen && !discardOpen}
              backspaceAriaLabel={t.pin.backspaceLabel}
            />
          </div>
        )}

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
              accent={accentColor}
              desktopCompact
              showDesktopToggle={false}
              activeRawValue={amountRaw}
              onKeyPress={handleKeypadPress}
              onEnterSubmit={handleEnterSubmit}
              onRecallMemory={(valStr) => {
                replaceNextRef.current = true;
                setAmountRaw(valStr);
              }}
              enableKeyboard={!noteFocused && !dateFocused && !addingCatOpen && !confirmDeleteOpen && !discardOpen}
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
              enableKeyboard={!noteFocused && !dateFocused && !addingCatOpen && !confirmDeleteOpen && !discardOpen}
            />
            <button
              type="button"
              onClick={showKeypad}
              className={`absolute bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 min-h-[44px] px-4 rounded-full ${primaryBtnBg} active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg inline-flex items-center gap-2 transition whitespace-nowrap`}
            >
              <Calculator className="w-4 h-4 shrink-0" />
              <span>{t.calculator.showKeypadBtn}</span>
            </button>
          </>
        )}
      </div>
      </div>

      {/* Delete Entry Confirmation */}
      <ConfirmModal
        lang={lang}
        open={confirmDeleteOpen}
        title={tw.deleteEntryTitle}
        message={tw.deleteEntryBody}
        confirmLabel={t.delete}
        danger
        busy={saving}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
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
