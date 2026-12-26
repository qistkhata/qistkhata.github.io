import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

interface ConfirmModalProps {
  lang: Language;
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  requireConfirmWord?: string;
  confirmWordPrompt?: string;
  confirmWordPlaceholder?: string;
  backPriority?: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  lang,
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  busy = false,
  requireConfirmWord,
  confirmWordPrompt,
  confirmWordPlaceholder,
  backPriority = BACK_PRIORITY.CONFIRM_DIALOG,
  onConfirm,
  onCancel,
}) => {
  const [typedWord, setTypedWord] = useState('');

  useEffect(() => {
    if (!open) {
      setTypedWord('');
    }
  }, [open]);

  useBackHandler(open, backPriority, () => {
    if (!busy) {
      onCancel();
    }
  });

  if (!open) return null;
  const t = getTranslations(lang);
  const wordMismatch = Boolean(requireConfirmWord && typedWord !== requireConfirmWord);
  const confirmDisabled = busy || wordMismatch;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold text-[#0F1F1A]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[40px] min-w-[40px] -m-2 flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-3 text-sm text-[#334155] leading-relaxed whitespace-pre-line">
          {message}
        </p>

        {requireConfirmWord && (
          <div className="mt-4 space-y-1.5">
            {confirmWordPrompt && (
              <label className="block text-xs font-bold text-[#991B1B] leading-relaxed">
                {confirmWordPrompt}
              </label>
            )}
            <input
              type="text"
              dir="ltr"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={busy}
              value={typedWord}
              onChange={(e) => setTypedWord(e.target.value)}
              placeholder={confirmWordPlaceholder || requireConfirmWord}
              className="w-full min-h-[46px] rounded-xl border border-[#FCA5A5] bg-[#FEF2F2]/40 px-3.5 text-base font-bold tracking-wider text-[#0F1F1A] focus:outline-none focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/15"
            />
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={() => {
              if (!confirmDisabled) onConfirm();
            }}
            className={`flex-1 min-h-[48px] rounded-xl px-4 py-2.5 text-sm font-bold text-white transition disabled:opacity-45 disabled:cursor-not-allowed ${
              danger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)]'
            }`}
          >
            {busy ? t.pleaseWait : confirmLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F3] transition"
          >
            {cancelLabel || t.cancel}
          </button>
        </div>
      </div>
    </div>
  );
};
