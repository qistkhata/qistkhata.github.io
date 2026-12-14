import { DEFAULT_WALLET_ACCOUNT_ID } from '../db/indexedDb';
import { getTranslations } from '../i18n/translations';
import type {
  Language,
  WalletAccount,
  WalletCategory,
  WalletEntry,
} from '../types/models';
import { parseLocalDateParts } from './localDate';

export function getWalletAccountDisplayName(
  account: WalletAccount,
  lang: Language
): string {
  if (account.id === DEFAULT_WALLET_ACCOUNT_ID && account.name === 'Cash in hand') {
    return getTranslations(lang).wallet.defaultCashAccount;
  }
  return account.name;
}

export function getWalletCategoryDisplayName(
  category: WalletCategory,
  lang: Language
): string {
  const tw = getTranslations(lang).wallet;
  if (category.isDefault && tw.defaultCategories[category.id]) {
    return tw.defaultCategories[category.id];
  }
  return category.name;
}

export function computeWalletAccountBalances(
  accounts: WalletAccount[],
  entries: WalletEntry[]
): {
  balancesById: Record<string, number>;
  totalMoney: number;
} {
  const balancesById: Record<string, number> = {};
  for (const acc of accounts) {
    balancesById[acc.id] = Number.isFinite(acc.openingBalance)
      ? Math.round(acc.openingBalance)
      : 0;
  }

  for (const e of entries) {
    const amt = Math.max(0, Math.round(e.amount || 0));
    if (e.kind === 'in') {
      if (balancesById[e.accountId] !== undefined) {
        balancesById[e.accountId] += amt;
      }
    } else if (e.kind === 'out') {
      if (balancesById[e.accountId] !== undefined) {
        balancesById[e.accountId] -= amt;
      }
    } else if (e.kind === 'transfer') {
      if (balancesById[e.accountId] !== undefined) {
        balancesById[e.accountId] -= amt;
      }
      if (e.toAccountId && balancesById[e.toAccountId] !== undefined) {
        balancesById[e.toAccountId] += amt;
      }
    }
  }

  const totalMoney = Object.values(balancesById).reduce((sum, val) => sum + val, 0);
  return { balancesById, totalMoney };
}

export interface WalletBreakdownRow {
  categoryId: string;
  label: string;
  amount: number;
  percent: number;
}

export type WalletSourceFilter = 'all' | 'personal' | 'business';

export interface MonthlyWalletSummary {
  income: number;
  expense: number;
  saved: number;
  isOverspent: boolean;
  incomeBySource: WalletBreakdownRow[];
  expenseByCategory: WalletBreakdownRow[];
  monthEntries: WalletEntry[];
}

export function computeMonthlyWalletSummary(
  entries: WalletEntry[],
  categories: WalletCategory[],
  year: number,
  month1Based: number,
  lang: Language,
  sourceFilter: WalletSourceFilter = 'all'
): MonthlyWalletSummary {
  const catMap = new Map<string, WalletCategory>();
  for (const c of categories) {
    catMap.set(c.id, c);
  }

  const monthEntries = entries
    .filter((e) => {
      const parts = parseLocalDateParts(e.date);
      if (!parts) return false;
      if (parts[0] !== year || parts[1] !== month1Based) return false;
      if (sourceFilter === 'personal') return e.source !== 'business';
      if (sourceFilter === 'business') return e.source === 'business';
      return true;
    })
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  let income = 0;
  let expense = 0;
  const incomeMap = new Map<string, number>();
  const expenseMap = new Map<string, number>();

  for (const e of monthEntries) {
    const amt = Math.max(0, Math.round(e.amount || 0));
    if (e.kind === 'in') {
      income += amt;
      const cid = e.categoryId || 'wcat_in_other';
      incomeMap.set(cid, (incomeMap.get(cid) || 0) + amt);
    } else if (e.kind === 'out') {
      expense += amt;
      const cid = e.categoryId || 'wcat_out_other';
      expenseMap.set(cid, (expenseMap.get(cid) || 0) + amt);
    }
    // Transfers are intentionally excluded from income and expense totals
  }

  const tw = getTranslations(lang).wallet;
  const buildBreakdown = (
    map: Map<string, number>,
    total: number,
    fallbackOtherId: string
  ): WalletBreakdownRow[] => {
    const rows: WalletBreakdownRow[] = [];
    for (const [categoryId, amount] of map.entries()) {
      if (amount <= 0) continue;
      const cat = catMap.get(categoryId);
      const label = cat
        ? getWalletCategoryDisplayName(cat, lang)
        : tw.defaultCategories[categoryId] || tw.defaultCategories[fallbackOtherId] || 'Other';
      const percent = total > 0 ? Math.round((amount / total) * 100) : 0;
      rows.push({ categoryId, label, amount, percent });
    }
    rows.sort((a, b) => b.amount - a.amount);
    return rows;
  };

  const saved = income - expense;

  return {
    income,
    expense,
    saved,
    isOverspent: expense > income,
    incomeBySource: buildBreakdown(incomeMap, income, 'wcat_in_other'),
    expenseByCategory: buildBreakdown(expenseMap, expense, 'wcat_out_other'),
    monthEntries,
  };
}

export function accountHasWalletEntries(
  accountId: string,
  entries: WalletEntry[]
): boolean {
  return entries.some(
    (e) => e.accountId === accountId || e.toAccountId === accountId
  );
}

export function categoryHasWalletEntries(
  categoryId: string,
  entries: WalletEntry[]
): boolean {
  return entries.some((e) => e.categoryId === categoryId);
}

export function getDefaultWalletAccountId(
  accounts: WalletAccount[],
  entries: WalletEntry[],
  preferredAccountId?: string
): string {
  if (preferredAccountId && accounts.some((a) => a.id === preferredAccountId)) {
    return preferredAccountId;
  }
  if (entries.length > 0) {
    const latest = [...entries].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    )[0];
    if (latest && accounts.some((a) => a.id === latest.accountId)) {
      return latest.accountId;
    }
  }
  return accounts[0]?.id || '';
}

export function getDefaultBusinessWalletAccountId(
  accounts: WalletAccount[],
  settingsDefaultId?: string
): string {
  if (settingsDefaultId && accounts.some((a) => a.id === settingsDefaultId)) {
    return settingsDefaultId;
  }
  return accounts[0]?.id || DEFAULT_WALLET_ACCOUNT_ID;
}
