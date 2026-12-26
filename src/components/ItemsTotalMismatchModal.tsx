import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { formatExactPKR } from '../utils/formatters';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

interface ItemsTotalMismatchModalProps {
  open: boolean;
  lang: Language;
  enteredAmount: number;
  itemsTotal: number;
  accent?: 'red' | 'green';
  onUseItemsTotal: () => void;
  onSaveAnyway: () => void;
  onCancel: () => void;
}

export const ItemsTotalMismatchModal: React.FC<ItemsTotalMismatchModalProps> = ({
  open,
  lang,
  enteredAmount,
  itemsTotal,
  accent = 'red',
  onUseItemsTotal,
  onSaveAnyway,
  onCancel,
}) => {
  useBackHandler(open, BACK_PRIORITY.CONFIRM_DIALOG, onCancel);

  if (!open) return null;
  const t = getTranslations(lang);
  const ti = t.itemsSheet;
  const dir = getLanguageDir(lang);

  const enteredStr = formatExactPKR(enteredAmount);
  const totalStr = formatExactPKR(itemsTotal);
  const primaryBtnClass =
    accent === 'red'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
      : 'bg-[#15803D] hover:bg-[#166534]';

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white border border-[#F59E0B] p-5 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#0F1F1A] leading-snug">
              {ti.mismatchTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.close}
            className="min-h-[36px] min-w-[36px] -m-1 flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#334155] leading-relaxed">
          {ti.mismatchBody(enteredStr, totalStr)}
        </p>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onUseItemsTotal}
            className={`w-full min-h-[46px] rounded-xl px-4 py-2 text-sm font-bold text-white transition ${primaryBtnClass}`}
          >
            {ti.useItemsTotalBtn(totalStr)}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSaveAnyway}
              className="min-h-[44px] rounded-xl border border-[#F59E0B] bg-[#FFFBEB] px-3 py-2 text-sm font-bold text-[#B45309] hover:bg-[#FEF3C7] transition"
            >
              {ti.saveAnywayBtn}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F3] transition"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
