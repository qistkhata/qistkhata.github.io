import React from 'react';
import { Wallet } from 'lucide-react';
import { DEFAULT_WALLET_ACCOUNT_ID } from '../db/indexedDb';
import { getTranslations } from '../i18n/translations';
import type { Language, WalletAccount } from '../types/models';
import { getWalletAccountDisplayName } from '../utils/wallet';

const NONE_VALUE = '__NONE__';

interface WalletAccountSelectRowProps {
  lang: Language;
  accounts: WalletAccount[];
  selectedAccountId: string | null;
  onChange: (nextAccountId: string | null) => void;
  onFocusSelect?: () => void;
}

export const WalletAccountSelectRow: React.FC<WalletAccountSelectRowProps> = ({
  lang,
  accounts,
  selectedAccountId,
  onChange,
  onFocusSelect,
}) => {
  const tw = getTranslations(lang).wallet;
  const effectiveAccounts: WalletAccount[] =
    accounts.length > 0
      ? accounts
      : [
          {
            id: DEFAULT_WALLET_ACCOUNT_ID,
            name: 'Cash in hand',
            type: 'cash',
            openingBalance: 0,
            createdAt: '',
            updatedAt: '',
            deletedAt: null,
          },
        ];

  const selectValue =
    selectedAccountId === null
      ? NONE_VALUE
      : effectiveAccounts.some((a) => a.id === selectedAccountId)
        ? selectedAccountId
        : effectiveAccounts[0].id;

  return (
    <div className="rounded-xl bg-white border border-[#DDE5E1] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-1.5 text-[#4A5D56] shrink-0">
        <Wallet className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
        <label className="font-semibold">{tw.walletAccountRowLabel}:</label>
      </div>
      <select
        aria-label={tw.walletAccountRowLabel}
        value={selectValue}
        onFocus={onFocusSelect}
        onChange={(e) => {
          const val = e.target.value;
          onChange(val === NONE_VALUE ? null : val);
        }}
        className="min-h-[34px] max-w-[62%] rounded-lg border border-[#CBD5E1] bg-[#F7F9F8] px-2 text-xs font-bold text-[#0F1F1A] truncate"
      >
        {effectiveAccounts.map((acc) => (
          <option key={acc.id} value={acc.id}>
            {getWalletAccountDisplayName(acc, lang)}
          </option>
        ))}
        <option value={NONE_VALUE}>{tw.doNotAddToWallet}</option>
      </select>
    </div>
  );
};
