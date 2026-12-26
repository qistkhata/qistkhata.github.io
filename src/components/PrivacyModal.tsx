import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

interface PrivacyModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ open, lang, onClose }) => {
  useBackHandler(open, BACK_PRIORITY.DIALOG, onClose);

  if (!open) return null;

  const t = getTranslations(lang);
  const tp = t.privacy;
  const dir = getLanguageDir(lang);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-[#F7F9F8] flex flex-col h-[100dvh] w-full max-w-full overflow-hidden"
    >
      <header className="pt-safe bg-white border-b border-[#DDE5E1] shrink-0">
        <div className="min-h-[54px] px-3 sm:px-6 max-w-3xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.back}
            className="w-10 h-10 rounded-xl hover:bg-[#F1F5F3] flex items-center justify-center text-[#0F1F1A] shrink-0 transition"
          >
            <BackIcon className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F1F1A] truncate">
              {tp.pageTitle}
            </h2>
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-2xl mx-auto px-4 py-5 pb-12 space-y-4">
          <div className="rounded-2xl bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] p-4 flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[var(--theme-primary)] shrink-0 mt-0.5" />
            <p className="text-sm font-semibold text-[var(--theme-primary-text)] leading-relaxed">
              {tp.intro}
            </p>
          </div>

          <div className="space-y-3">
            {tp.points.map((pt, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-[#DDE5E1] p-4 flex items-start gap-3 shadow-2xs"
              >
                <CheckCircle2 className="w-5 h-5 text-[var(--theme-primary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[#0F1F1A]">
                    {pt.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4A5D56] mt-1 leading-relaxed">
                    {pt.body}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)]"
          >
            {t.understood}
          </button>
        </div>
      </div>
    </div>
  );
};
