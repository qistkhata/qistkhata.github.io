import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Briefcase,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Link2,
  Pencil,
  Plus,
  Smartphone,
  Tags,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { WalletEntrySheet } from '../components/WalletEntrySheet';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type {
  AppSettings,
  Language,
  WalletAccount,
  WalletAccountType,
  WalletCategory,
  WalletCategoryKind,
  WalletEntry,
  WalletEntryKind,
} from '../types/models';
import { formatDate, formatNumber, generateId } from '../utils/formatters';
import { getLocalTodayISO, parseLocalDateParts } from '../utils/localDate';
import {
  resolveNativeReplaceChange,
  resolveNativeReplaceKeyDown,
} from '../utils/nativeNumericReplace';
import {
  type WalletSourceFilter,
  accountHasWalletEntries,
  categoryHasWalletEntries,
  computeMonthlyWalletSummary,
  computeWalletAccountBalances,
  getDefaultBusinessWalletAccountId,
  getDefaultWalletAccountId,
  getWalletAccountDisplayName,
  getWalletCategoryDisplayName,
} from '../utils/wallet';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from '../components/DiscardChangesModal';

interface WalletScreenProps {
  lang: Language;
  settings: AppSettings;
  walletAccounts: WalletAccount[];
  walletCategories: WalletCategory[];
  walletEntries: WalletEntry[];
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onEnsureWalletDefaults: () => Promise<void>;
  onSaveAccount: (account: WalletAccount, isNew: boolean) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onSaveCategory: (category: WalletCategory, isNew: boolean) => Promise<void>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
  onSaveEntry: (entry: WalletEntry, isEdit: boolean) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onShowToast: (text: string, isError?: boolean) => void;
}

const LAST_ACCOUNT_KEY = 'qistkhata_last_wallet_account_id';

function formatSignedRs(val: number): string {
  const rounded = Math.round(val);
  return rounded < 0
    ? `-Rs. ${formatNumber(Math.abs(rounded))}`
    : `Rs. ${formatNumber(rounded)}`;
}

function getAccountTypeIcon(type: WalletAccountType) {
  switch (type) {
    case 'bank':
      return Building2;
    case 'mobile':
      return Smartphone;
    case 'cash':
      return Banknote;
    default:
      return Wallet;
  }
}

export const WalletScreen: React.FC<WalletScreenProps> = ({
  lang,
  settings,
  walletAccounts,
  walletCategories,
  walletEntries,
  onSaveSettings,
  onEnsureWalletDefaults,
  onSaveAccount,
  onDeleteAccount,
  onSaveCategory,
  onDeleteCategory,
  onSaveEntry,
  onDeleteEntry,
  onShowToast,
}) => {
  const t = getTranslations(lang);
  const tw = t.wallet;
  const dir = getLanguageDir(lang);

  // Seed default "Cash in hand" account & default categories on first open
  useEffect(() => {
    if (walletAccounts.length === 0 || walletCategories.length === 0) {
      void onEnsureWalletDefaults();
    }
  }, [walletAccounts.length, walletCategories.length, onEnsureWalletDefaults]);

  const initialParts = parseLocalDateParts(getLocalTodayISO()) || [
    new Date().getFullYear(),
    new Date().getMonth() + 1,
    1,
  ];
  const [selectedYear, setSelectedYear] = useState<number>(initialParts[0]);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialParts[1]); // 1-12
  const [sourceFilter, setSourceFilter] = useState<WalletSourceFilter>('all');
  const [entryFilter, setEntryFilter] = useState<'all' | 'in' | 'out'>('all');

  const [lastUsedAccountId, setLastUsedAccountId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(LAST_ACCOUNT_KEY) || '';
    } catch {
      return '';
    }
  });

  // Entry sheet state (In / Out / Transfer, add or edit)
  const [entrySheet, setEntrySheet] = useState<{
    open: boolean;
    kind: WalletEntryKind;
    editingEntry: WalletEntry | null;
  }>({ open: false, kind: 'out', editingEntry: null });

  // Account Add / Edit Modal state
  const [accountModal, setAccountModal] = useState<{
    open: boolean;
    editing: WalletAccount | null;
    forBusinessDefault?: boolean;
  }>({ open: false, editing: null });
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<WalletAccountType>('cash');
  const [accOpening, setAccOpening] = useState('');
  const [accError, setAccError] = useState('');
  const [accBusy, setAccBusy] = useState(false);
  const [discardAccountOpen, setDiscardAccountOpen] = useState(false);
  const armedOpeningRef = useRef(false);
  const accInitialRef = useRef('');

  // Confirm delete account
  const [deletingAccount, setDeletingAccount] = useState<WalletAccount | null>(null);

  // Manage Categories Modal state
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [catTab, setCatTab] = useState<WalletCategoryKind>('out');
  const [newCatInput, setNewCatInput] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [deletingCategory, setDeletingCategory] = useState<WalletCategory | null>(null);

  const { balancesById, totalMoney } = useMemo(
    () => computeWalletAccountBalances(walletAccounts, walletEntries),
    [walletAccounts, walletEntries]
  );

  const monthlySummary = useMemo(
    () =>
      computeMonthlyWalletSummary(
        walletEntries,
        walletCategories,
        selectedYear,
        selectedMonth,
        lang,
        sourceFilter
      ),
    [walletEntries, walletCategories, selectedYear, selectedMonth, lang, sourceFilter]
  );

  const filteredEntries = useMemo(() => {
    if (entryFilter === 'all') return monthlySummary.monthEntries;
    return monthlySummary.monthEntries.filter((e) => e.kind === entryFilter);
  }, [monthlySummary.monthEntries, entryFilter]);

  const walletLinkBusiness = settings.walletLinkBusiness !== false;
  const defaultBusinessAccountId = useMemo(
    () =>
      getDefaultBusinessWalletAccountId(
        walletAccounts,
        settings.walletDefaultBusinessAccountId
      ),
    [walletAccounts, settings.walletDefaultBusinessAccountId]
  );

  const accountMap = useMemo(() => {
    const m = new Map<string, WalletAccount>();
    for (const a of walletAccounts) m.set(a.id, a);
    return m;
  }, [walletAccounts]);

  const categoryMap = useMemo(() => {
    const m = new Map<string, WalletCategory>();
    for (const c of walletCategories) m.set(c.id, c);
    return m;
  }, [walletCategories]);

  const defaultAccountId = useMemo(
    () => getDefaultWalletAccountId(walletAccounts, walletEntries, lastUsedAccountId),
    [walletAccounts, walletEntries, lastUsedAccountId]
  );

  const rememberAccount = (accId: string) => {
    setLastUsedAccountId(accId);
    try {
      window.localStorage.setItem(LAST_ACCOUNT_KEY, accId);
    } catch {
      // ignore storage errors
    }
  };

  // Month navigation
  const handleShiftMonth = (delta: number) => {
    let nextMonth = selectedMonth + delta;
    let nextYear = selectedYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setSelectedMonth(nextMonth);
    setSelectedYear(nextYear);
  };

  // Account modal open/save/delete
  const openAddAccount = (forBusinessDefault = false) => {
    const initType: WalletAccountType = forBusinessDefault ? 'cash' : 'bank';
    setAccName('');
    setAccType(initType);
    setAccOpening('');
    setAccError('');
    setDiscardAccountOpen(false);
    accInitialRef.current = JSON.stringify(['', initType, '']);
    setAccountModal({ open: true, editing: null, forBusinessDefault });
  };

  const openEditAccount = (acc: WalletAccount) => {
    const initName = getWalletAccountDisplayName(acc, lang);
    const initOpening = acc.openingBalance ? String(acc.openingBalance) : '0';
    setAccName(initName);
    setAccType(acc.type);
    setAccOpening(initOpening);
    setAccError('');
    setDiscardAccountOpen(false);
    accInitialRef.current = JSON.stringify([initName, acc.type, initOpening]);
    setAccountModal({ open: true, editing: acc, forBusinessDefault: false });
  };

  const isAccountDirty =
    accountModal.open &&
    JSON.stringify([accName, accType, accOpening]) !== accInitialRef.current;

  const requestCloseAccountModal = () => {
    if (accBusy) return;
    handleBackOrCloseWithDirty(
      isAccountDirty,
      () => setDiscardAccountOpen(true),
      () => setAccountModal({ open: false, editing: null })
    );
  };

  useBackHandler(
    accountModal.open && !discardAccountOpen,
    BACK_PRIORITY.DIALOG,
    requestCloseAccountModal
  );

  useBackHandler(
    categoriesModalOpen && !deletingCategory,
    BACK_PRIORITY.DIALOG,
    () => setCategoriesModalOpen(false)
  );

  const handleSubmitAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accName.trim();
    if (!trimmed) {
      setAccError(tw.accountNameRequired);
      return;
    }
    const parsedOpening = accOpening.trim() === '' ? 0 : Math.round(Number(accOpening));
    const safeOpening = Number.isFinite(parsedOpening) ? parsedOpening : 0;

    setAccBusy(true);
    try {
      const isNew = !accountModal.editing;
      const shouldSetAsBusinessDefault = Boolean(accountModal.forBusinessDefault && isNew);
      const nowISO = new Date().toISOString();
      const account: WalletAccount = {
        id: accountModal.editing?.id || generateId('wa'),
        name: trimmed,
        type: accType,
        openingBalance: safeOpening,
        createdAt: accountModal.editing?.createdAt || nowISO,
        updatedAt: nowISO,
        deletedAt: accountModal.editing?.deletedAt ?? null,
      };
      await onSaveAccount(account, isNew);
      if (shouldSetAsBusinessDefault) {
        await onSaveSettings({
          ...settings,
          walletDefaultBusinessAccountId: account.id,
        });
      }
      setAccountModal({ open: false, editing: null, forBusinessDefault: false });
      onShowToast(tw.accountSaved);
    } catch {
      setAccError(tw.saveFailed);
    } finally {
      setAccBusy(false);
    }
  };

  const handleRequestDeleteAccount = (acc: WalletAccount) => {
    if (walletAccounts.length <= 1) {
      onShowToast(tw.cannotDeleteLastAccount, true);
      return;
    }
    if (accountHasWalletEntries(acc.id, walletEntries)) {
      onShowToast(tw.cannotDeleteAccountHasEntries, true);
      return;
    }
    setDeletingAccount(acc);
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deletingAccount) return;
    await onDeleteAccount(deletingAccount.id);
    setDeletingAccount(null);
    onShowToast(tw.accountDeleted);
  };

  // Entry actions
  const handleOpenEntry = (kind: WalletEntryKind) => {
    if (kind === 'transfer' && walletAccounts.length < 2) {
      onShowToast(tw.needTwoAccountsForTransfer, true);
      return;
    }
    setEntrySheet({ open: true, kind, editingEntry: null });
  };

  const handleSaveWalletEntry = async (entry: WalletEntry, isEdit: boolean) => {
    await onSaveEntry(entry, isEdit);
    rememberAccount(entry.accountId);
    setEntrySheet((prev) => ({ ...prev, open: false, editingEntry: null }));
    onShowToast(isEdit ? tw.entryUpdated : tw.entrySaved);
  };

  const handleDeleteWalletEntry = async (entryId: string) => {
    await onDeleteEntry(entryId);
    setEntrySheet((prev) => ({ ...prev, open: false, editingEntry: null }));
    onShowToast(tw.entryDeleted);
  };

  // Categories management
  const handleQuickAddCategory = async (
    kind: WalletCategoryKind,
    name: string
  ): Promise<WalletCategory> => {
    const created: WalletCategory = {
      id: generateId(`wcat_${kind}`),
      kind,
      name: name.trim(),
      isDefault: false,
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };
    await onSaveCategory(created, true);
    onShowToast(tw.categorySaved);
    return created;
  };

  const handleAddCategoryFromModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatInput.trim();
    if (!trimmed) {
      onShowToast(tw.categoryNameRequired, true);
      return;
    }
    await handleQuickAddCategory(catTab, trimmed);
    setNewCatInput('');
  };

  const handleSaveRenameCategory = async (cat: WalletCategory) => {
    const trimmed = editingCatName.trim();
    if (!trimmed) {
      onShowToast(tw.categoryNameRequired, true);
      return;
    }
    await onSaveCategory(
      {
        ...cat,
        name: trimmed,
        updatedAt: new Date().toISOString(),
        deletedAt: cat.deletedAt ?? null,
      },
      false
    );
    setEditingCatId(null);
    setEditingCatName('');
    onShowToast(tw.categorySaved);
  };

  const handleRequestDeleteCategory = (cat: WalletCategory) => {
    if (cat.isDefault || cat.isSystem) return;
    if (categoryHasWalletEntries(cat.id, walletEntries)) {
      onShowToast(tw.cannotDeleteCategoryHasEntries, true);
      return;
    }
    setDeletingCategory(cat);
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    await onDeleteCategory(deletingCategory.id);
    setDeletingCategory(null);
    onShowToast(tw.categoryDeleted);
  };

  const tabCategories = useMemo(
    () => walletCategories.filter((c) => c.kind === catTab),
    [walletCategories, catTab]
  );

  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const monthLabel = `${t.months[selectedMonth - 1] || ''} ${selectedYear}`;

  return (
    <div className="space-y-4 pb-8">
      {/* 1. TOP TOTAL MONEY & ACCOUNTS CARD */}
      <section className="rounded-2xl bg-gradient-to-br from-[var(--theme-primary)] to-[var(--theme-primary-dark)] text-white p-4 sm:p-5 shadow-md space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--theme-primary-on-dark)] flex items-center gap-1.5">
              <Wallet className="w-4 h-4 shrink-0" />
              <span>{tw.totalMoney}</span>
            </p>
            <p
              dir="ltr"
              className="mt-1 text-2xl sm:text-3xl font-extrabold font-num tracking-tight leading-tight inline-block"
            >
              {formatSignedRs(totalMoney)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAddAccount(false)}
            className="min-h-[38px] px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{tw.addAccountBtn.replace(/^\+\s*/, '')}</span>
          </button>
        </div>

        {/* Accounts List */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--theme-primary-on-dark)]">
            {tw.accountsTitle}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {walletAccounts.map((acc) => {
              const Icon = getAccountTypeIcon(acc.type);
              const bal = balancesById[acc.id] ?? acc.openingBalance;
              const displayName = getWalletAccountDisplayName(acc, lang);
              return (
                <div
                  key={acc.id}
                  className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[var(--theme-primary-on-dark)]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate leading-snug">
                        <bdi className="bidi-plain">{displayName}</bdi>
                      </p>
                      <p className="text-[11px] text-[var(--theme-primary-on-dark)] leading-tight">
                        {tw.accountTypes[acc.type]}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      dir="ltr"
                      className={`text-sm font-extrabold font-num me-1 ${
                        bal < 0 ? 'text-[#FECACA]' : 'text-white'
                      }`}
                    >
                      {formatSignedRs(bal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditAccount(acc)}
                      aria-label={tw.renameAccount}
                      title={tw.renameAccount}
                      className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-[var(--theme-primary-on-dark)] hover:text-white transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDeleteAccount(acc)}
                      aria-label={tw.deleteAccount}
                      title={tw.deleteAccount}
                      className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-[#FECACA] hover:text-white transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. THREE ACTION BUTTONS: + Money In (green), - Money Out (red), Transfer (secondary) */}
      <section className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => handleOpenEntry('in')}
          className="min-h-[48px] px-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-1.5 transition"
        >
          <ArrowDownLeft className="w-4 h-4 shrink-0" />
          <span className="truncate">{tw.moneyInBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => handleOpenEntry('out')}
          className="min-h-[48px] px-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-1.5 transition"
        >
          <ArrowUpRight className="w-4 h-4 shrink-0" />
          <span className="truncate">{tw.moneyOutBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => handleOpenEntry('transfer')}
          className="min-h-[48px] px-2.5 rounded-xl bg-white hover:bg-[#F1F5F3] active:scale-[0.98] border border-[#CBD5E1] text-[#0F1F1A] font-bold text-xs sm:text-sm shadow-2xs flex items-center justify-center gap-1.5 transition"
        >
          <ArrowLeftRight className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
          <span className="truncate">{tw.transferBtn}</span>
        </button>
      </section>

      {/* 3. MONTH & YEAR SELECTOR + 3 SUMMARY CARDS */}
      <section className="rounded-2xl bg-white border border-[var(--theme-border)] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleShiftMonth(-1)}
            aria-label={tw.prevMonthAria}
            className="w-10 h-10 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-switcher-bg)] flex items-center justify-center text-[var(--theme-text)] transition"
          >
            <PrevIcon className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <select
              aria-label={tw.dateLabel}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] px-2.5 text-sm font-bold text-[var(--theme-text)]"
            >
              {t.months.map((mName, idx) => (
                <option key={idx} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              aria-label="Year"
              dir="ltr"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[38px] rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] px-2.5 text-sm font-bold font-num text-[var(--theme-text)]"
            >
              {Array.from({ length: 7 }, (_, i) => initialParts[0] - 3 + i).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => handleShiftMonth(1)}
            aria-label={tw.nextMonthAria}
            className="w-10 h-10 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-switcher-bg)] flex items-center justify-center text-[var(--theme-text)] transition"
          >
            <NextIcon className="w-5 h-5" />
          </button>
        </div>

        {/* All / Personal / Business Source Filter Chips */}
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: tw.sourceFilterAll },
              { id: 'personal', label: tw.sourceFilterPersonal },
              { id: 'business', label: tw.sourceFilterBusiness },
            ] as const
          ).map((chip) => {
            const active = sourceFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSourceFilter(chip.id)}
                className={`flex-1 min-h-[34px] px-3 rounded-lg text-xs font-bold transition ${
                  active
                    ? 'bg-[var(--theme-primary)] text-white shadow-2xs'
                    : 'bg-[var(--theme-switcher-bg)] text-[#334155] hover:bg-[var(--theme-border)]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Income / Expense / Net cash change */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
            <p className="text-xs font-bold text-[#065F46]">{tw.incomeLabel}</p>
            <p
              dir="ltr"
              className="mt-1 text-lg sm:text-xl font-extrabold font-num text-[#15803D] inline-block"
            >
              Rs. {formatNumber(monthlySummary.income)}
            </p>
          </div>

          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3">
            <p className="text-xs font-bold text-[#991B1B]">{tw.expenseLabel}</p>
            <p
              dir="ltr"
              className="mt-1 text-lg sm:text-xl font-extrabold font-num text-[#B91C1C] inline-block"
            >
              Rs. {formatNumber(monthlySummary.expense)}
            </p>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              monthlySummary.isOverspent
                ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                : 'bg-[#F0FDF4] border-[#BBF7D0]'
            }`}
          >
            <p
              className={`text-xs font-bold ${
                monthlySummary.isOverspent ? 'text-[#B91C1C]' : 'text-[#065F46]'
              }`}
            >
              {tw.savedLabel}
            </p>
            <p
              dir="ltr"
              className={`mt-1 text-lg sm:text-xl font-extrabold font-num inline-block ${
                monthlySummary.isOverspent ? 'text-[#B91C1C]' : 'text-[#0B6B4F]'
              }`}
            >
              {formatSignedRs(monthlySummary.saved)}
            </p>
          </div>
        </div>
      </section>

      {/* 4. INCOME BY SOURCE & EXPENSE BY CATEGORY (PLAIN CSS BARS) */}
      <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#4A5D56]">{monthLabel}</p>
          <button
            type="button"
            onClick={() => {
              setEditingCatId(null);
              setNewCatInput('');
              setCategoriesModalOpen(true);
            }}
            className="min-h-[34px] px-3 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-switcher-bg)] text-xs font-bold text-[var(--theme-primary)] inline-flex items-center gap-1.5 transition"
          >
            <Tags className="w-3.5 h-3.5 shrink-0" />
            <span>{tw.manageCategoriesBtn}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Income by source */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0F1F1A]">{tw.incomeBySource}</h2>
            {monthlySummary.incomeBySource.length === 0 ? (
              <p className="text-xs text-[#64748B] py-2">{tw.noIncomeThisMonth}</p>
            ) : (
              <div className="space-y-2.5">
                {monthlySummary.incomeBySource.map((row) => (
                  <div key={row.categoryId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F1F1A] truncate">
                        <bdi className="bidi-plain">{row.label}</bdi>
                      </span>
                      <span dir="ltr" className="font-bold font-num text-[#15803D] shrink-0">
                        Rs. {formatNumber(row.amount)}{' '}
                        <span className="text-[#64748B] font-semibold">({row.percent}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EBF0EE] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#15803D]"
                        style={{ width: `${Math.max(4, Math.min(100, row.percent))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Expense by category */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0F1F1A]">{tw.expenseByCategory}</h2>
            {monthlySummary.expenseByCategory.length === 0 ? (
              <p className="text-xs text-[#64748B] py-2">{tw.noExpenseThisMonth}</p>
            ) : (
              <div className="space-y-2.5">
                {monthlySummary.expenseByCategory.map((row) => (
                  <div key={row.categoryId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F1F1A] truncate">
                        <bdi className="bidi-plain">{row.label}</bdi>
                      </span>
                      <span dir="ltr" className="font-bold font-num text-[#B91C1C] shrink-0">
                        Rs. {formatNumber(row.amount)}{' '}
                        <span className="text-[#64748B] font-semibold">({row.percent}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#F1F5F3] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#B91C1C]"
                        style={{ width: `${Math.max(4, Math.min(100, row.percent))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. MONTH'S ENTRIES LIST WITH ALL / IN / OUT FILTER CHIPS */}
      <section className="rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
        <div className="p-4 border-b border-[#EBF0EE] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-[#0F1F1A]">
            {tw.entriesTitle}
          </h2>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: tw.filterAll },
                { id: 'in', label: tw.filterIn },
                { id: 'out', label: tw.filterOut },
              ] as const
            ).map((chip) => {
              const active = entryFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setEntryFilter(chip.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition ${
                    active
                      ? 'bg-[var(--theme-primary)] text-white'
                      : 'bg-[#F1F5F3] text-[#334155] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#64748B]">
            {tw.noEntriesThisMonth}
          </div>
        ) : (
          <div className="divide-y divide-[#EBF0EE]">
            {filteredEntries.map((entry) => {
              const fromAcc = accountMap.get(entry.accountId);
              const fromName = fromAcc
                ? getWalletAccountDisplayName(fromAcc, lang)
                : '';
              const toAcc = entry.toAccountId
                ? accountMap.get(entry.toAccountId)
                : undefined;
              const toName = toAcc ? getWalletAccountDisplayName(toAcc, lang) : '';

              const cat = entry.categoryId ? categoryMap.get(entry.categoryId) : undefined;
              const primaryLabel =
                entry.kind === 'transfer'
                  ? tw.transferArrow(fromName || '—', toName || '—')
                  : cat
                    ? getWalletCategoryDisplayName(cat, lang)
                    : tw.defaultCategories[entry.categoryId || ''] || tw.transferTag;

              const isIn = entry.kind === 'in';
              const isOut = entry.kind === 'out';
              const isTransfer = entry.kind === 'transfer';
              const isBusiness = entry.source === 'business';

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    if (isBusiness) {
                      onShowToast(tw.linkedEditHint);
                      return;
                    }
                    setEntrySheet({
                      open: true,
                      kind: entry.kind,
                      editingEntry: entry,
                    });
                  }}
                  className="w-full px-4 py-3 text-start hover:bg-[#F7F9F8] active:bg-[#EBF0EE] flex items-start justify-between gap-3 transition"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span
                      className={`w-9 h-9 mt-0.5 rounded-xl flex items-center justify-center shrink-0 ${
                        isIn
                          ? 'bg-[#ECFDF5] text-[#15803D]'
                          : isOut
                            ? 'bg-[#FEF2F2] text-[#B91C1C]'
                            : 'bg-[#F1F5F9] text-[#334155]'
                      }`}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : isOut ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowLeftRight className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#0F1F1A] leading-snug break-words">
                        <bdi className="bidi-plain">{primaryLabel}</bdi>
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#64748B] leading-snug">
                        <span className="break-words">
                          {isTransfer ? tw.transferTag : fromName} · {formatDate(entry.date, lang)}
                          {entry.note ? ` · ${entry.note}` : ''}
                        </span>
                        {isBusiness && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--theme-primary-text)] bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] px-1.5 py-0.5 rounded shrink-0">
                            <Briefcase className="w-2.5 h-2.5 shrink-0" />
                            <span>{tw.businessBadge}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    dir="ltr"
                    className={`pt-0.5 text-sm sm:text-base font-extrabold font-num shrink-0 ${
                      isIn
                        ? 'text-[#15803D]'
                        : isOut
                          ? 'text-[#B91C1C]'
                          : 'text-[#334155]'
                    }`}
                  >
                    {isIn ? '+' : isOut ? '-' : ''}Rs. {formatNumber(entry.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 6. BUSINESS MONEY LINK SETTINGS (SMALL SECTION INSIDE WALLET) */}
      <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0F1F1A] truncate">
                {tw.linkBusinessToggle}
              </h2>
              {!walletLinkBusiness && (
                <p className="text-[11px] text-[#64748B] leading-snug">
                  {tw.linkBusinessOffNote}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={walletLinkBusiness}
            aria-label={tw.linkBusinessToggle}
            onClick={() => {
              void onSaveSettings({
                ...settings,
                walletLinkBusiness: !walletLinkBusiness,
              });
            }}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              walletLinkBusiness ? 'bg-[var(--theme-primary)]' : 'bg-[#CBD5E1]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                walletLinkBusiness
                  ? dir === 'rtl'
                    ? '-translate-x-6'
                    : 'translate-x-6'
                  : dir === 'rtl'
                    ? '-translate-x-1'
                    : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {walletLinkBusiness && walletAccounts.length > 0 && (
          <div className="pt-2 border-t border-[#EBF0EE] space-y-1.5">
            <label className="block text-xs font-bold text-[#4A5D56]">
              {tw.defaultBusinessAccountLabel}
            </label>
            <div className="flex items-center gap-2">
              <select
                aria-label={tw.defaultBusinessAccountLabel}
                value={defaultBusinessAccountId}
                onChange={(e) => {
                  void onSaveSettings({
                    ...settings,
                    walletDefaultBusinessAccountId: e.target.value,
                  });
                }}
                className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-[#CBD5E1] bg-[#F7F9F8] px-3 text-xs sm:text-sm font-bold text-[#0F1F1A]"
              >
                {walletAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {getWalletAccountDisplayName(acc, lang)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => openAddAccount(true)}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] hover:brightness-95 text-xs font-bold text-[var(--theme-primary-text)] shrink-0 transition whitespace-nowrap"
              >
                {tw.addShopAccountBtn}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* FULL-SCREEN WALLET ENTRY SHEET (Money In / Money Out / Transfer + Edit/Delete) */}
      <WalletEntrySheet
        open={entrySheet.open}
        kind={entrySheet.kind}
        editingEntry={entrySheet.editingEntry}
        lang={lang}
        accounts={walletAccounts}
        balancesById={balancesById}
        categories={walletCategories}
        defaultAccountId={defaultAccountId}
        onSaveEntry={handleSaveWalletEntry}
        onDeleteEntry={handleDeleteWalletEntry}
        onQuickAddCategory={handleQuickAddCategory}
        onClose={() =>
          setEntrySheet((prev) => ({ ...prev, open: false, editingEntry: null }))
        }
      />

      {/* ADD / EDIT ACCOUNT MODAL */}
      {accountModal.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <form
            noValidate
            onSubmit={handleSubmitAccount}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-5 pb-safe-modal shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-[#0F1F1A]">
                {accountModal.editing ? tw.editAccountTitle : tw.addAccountTitle}
              </h3>
              <button
                type="button"
                onClick={requestCloseAccountModal}
                aria-label={t.close}
                className="w-10 h-10 rounded-lg flex items-center justify-center text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  {tw.accountNameLabel}
                </label>
                <input
                  type="text"
                  autoFocus
                  value={accName}
                  onChange={(e) => {
                    setAccName(e.target.value);
                    setAccError('');
                  }}
                  placeholder={
                    accountModal.forBusinessDefault
                      ? tw.shopCashPlaceholder
                      : tw.accountNamePlaceholder
                  }
                  className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  {tw.accountTypeLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['cash', 'bank', 'mobile', 'other'] as WalletAccountType[]).map(
                    (typeOpt) => (
                      <button
                        key={typeOpt}
                        type="button"
                        onClick={() => setAccType(typeOpt)}
                        className={`min-h-[42px] rounded-xl border text-xs font-bold transition ${
                          accType === typeOpt
                            ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                            : 'bg-[#F7F9F8] text-[#334155] border-[#DDE5E1]'
                        }`}
                      >
                        {tw.accountTypes[typeOpt]}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  {tw.openingBalanceLabel}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  value={accOpening}
                  onPointerDown={() => {
                    armedOpeningRef.current = true;
                  }}
                  onFocus={() => {
                    armedOpeningRef.current = true;
                  }}
                  onBlur={() => {
                    armedOpeningRef.current = false;
                  }}
                  onKeyDown={(e) => {
                    const res = resolveNativeReplaceKeyDown(
                      e.key,
                      armedOpeningRef.current,
                      e.ctrlKey || e.metaKey || e.altKey
                    );
                    armedOpeningRef.current = res.nextArmed;
                    if (res.handled && res.nextValue !== undefined) {
                      e.preventDefault();
                      setAccOpening(res.nextValue);
                    }
                  }}
                  onChange={(e) => {
                    const ne = e.nativeEvent as InputEvent;
                    const res = resolveNativeReplaceChange(
                      e.target.value,
                      armedOpeningRef.current,
                      ne.inputType,
                      ne.data,
                      true
                    );
                    armedOpeningRef.current = res.nextArmed;
                    setAccOpening(res.nextValue);
                  }}
                  placeholder="0"
                  className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num"
                />
              </div>
            </div>

            {accError && (
              <p className="text-xs font-bold text-[#B91C1C]" role="alert">
                {accError}
              </p>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={accBusy}
                className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white font-bold text-sm disabled:opacity-60"
              >
                {accBusy ? t.saving : t.save}
              </button>
              <button
                type="button"
                onClick={requestCloseAccountModal}
                className="min-h-[48px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155]"
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANAGE CATEGORIES MODAL */}
      {categoriesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden">
            <div className="p-4 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-[#0F1F1A]">
                {tw.manageCategoriesTitle}
              </h3>
              <button
                type="button"
                onClick={() => setCategoriesModalOpen(false)}
                aria-label={t.close}
                className="w-10 h-10 rounded-lg flex items-center justify-center text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* In / Out tabs */}
            <div className="px-4 pt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCatTab('in');
                  setEditingCatId(null);
                }}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-bold transition ${
                  catTab === 'in'
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#F1F5F3] text-[#334155]'
                }`}
              >
                {tw.inCategoriesTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCatTab('out');
                  setEditingCatId(null);
                }}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-bold transition ${
                  catTab === 'out'
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#F1F5F3] text-[#334155]'
                }`}
              >
                {tw.outCategoriesTab}
              </button>
            </div>

            {/* Add custom category form */}
            <form
              onSubmit={handleAddCategoryFromModal}
              className="p-4 pb-2 flex items-center gap-2"
            >
              <input
                type="text"
                value={newCatInput}
                onChange={(e) => setNewCatInput(e.target.value)}
                placeholder={tw.newCategoryPlaceholder}
                className="flex-1 min-h-[44px] rounded-xl border border-[#CBD5E1] px-3 text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white text-xs font-bold shrink-0"
              >
                {tw.addCategoryBtn}
              </button>
            </form>

            {/* Category list */}
            <div className="flex-1 overflow-y-auto px-4 pb-safe-modal pb-4 divide-y divide-[#EBF0EE]">
              {tabCategories.map((cat) => {
                const isEditing = editingCatId === cat.id;
                const displayName = getWalletCategoryDisplayName(cat, lang);
                return (
                  <div
                    key={cat.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveRenameCategory(cat);
                            }
                          }}
                          className="flex-1 min-h-[38px] rounded-lg border border-[var(--theme-primary)] px-2.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveRenameCategory(cat)}
                          aria-label={t.save}
                          className="w-9 h-9 rounded-lg bg-[var(--theme-primary)] text-white flex items-center justify-center shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          aria-label={t.cancel}
                          className="w-9 h-9 rounded-lg border border-[#CBD5E1] text-[#4A5D56] flex items-center justify-center shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F1F1A] truncate">
                            <bdi className="bidi-plain">{displayName}</bdi>
                          </span>
                          {cat.isSystem ? (
                            <span className="text-[10px] font-bold text-[var(--theme-primary-text)] bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] px-1.5 py-0.5 rounded shrink-0">
                              {tw.systemBadge}
                            </span>
                          ) : cat.isDefault ? (
                            <span className="text-[10px] font-bold text-[#64748B] bg-[#F1F5F9] px-1.5 py-0.5 rounded shrink-0">
                              {tw.defaultBadge}
                            </span>
                          ) : null}
                        </div>

                        {!cat.isDefault && !cat.isSystem && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setEditingCatName(cat.name);
                              }}
                              aria-label={t.edit}
                              className="w-8 h-8 rounded-lg hover:bg-[#F1F5F3] text-[#4A5D56] flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestDeleteCategory(cat)}
                              aria-label={t.delete}
                              className="w-8 h-8 rounded-lg hover:bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE ACCOUNT */}
      <ConfirmModal
        lang={lang}
        open={Boolean(deletingAccount)}
        title={tw.deleteAccountTitle}
        message={
          deletingAccount
            ? tw.deleteAccountBody(getWalletAccountDisplayName(deletingAccount, lang))
            : ''
        }
        confirmLabel={t.delete}
        danger
        onConfirm={() => void handleConfirmDeleteAccount()}
        onCancel={() => setDeletingAccount(null)}
      />

      {/* CONFIRM DELETE CATEGORY */}
      <ConfirmModal
        lang={lang}
        open={Boolean(deletingCategory)}
        title={tw.deleteCategoryTitle}
        message={deletingCategory ? tw.deleteCategoryBody(deletingCategory.name) : ''}
        confirmLabel={t.delete}
        danger
        onConfirm={() => void handleConfirmDeleteCategory()}
        onCancel={() => setDeletingCategory(null)}
      />

      <DiscardChangesModal
        lang={lang}
        open={discardAccountOpen}
        onCancel={() => setDiscardAccountOpen(false)}
        onDiscard={() => {
          setDiscardAccountOpen(false);
          setAccountModal({ open: false, editing: null });
        }}
      />
    </div>
  );
};
