import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import type { SwUpdateStatus } from '../utils/swUpdater';

interface FullScreenUpdateOverlayProps {
  lang: Language;
  status: SwUpdateStatus;
  onUpdateNow: () => void;
  onContinue: () => void;
}

/**
 * Full-screen prompt shown when a new app version is downloaded and waiting.
 * Never deletes IndexedDB, localStorage, or user records.
 * On failure, offers both "Try again" and "Continue for now".
 */
export const FullScreenUpdateOverlay: React.FC<FullScreenUpdateOverlayProps> = ({
  lang,
  status,
  onUpdateNow,
  onContinue,
}) => {
  const t = getTranslations(lang);
  const tp = t.pwa;
  const dir = getLanguageDir(lang);
  const isApplying = status === 'applying';
  const isError = status === 'error';

  return (
    <div
      dir={dir}
      lang={lang === 'ps' ? 'ps' : lang === 'ur' ? 'ur' : 'en'}
      role="dialog"
      data-update-overlay="true"
      aria-modal="true"
      aria-labelledby="qk-update-title"
      className="no-print fixed inset-0 z-[80] bg-[#0F1F1A]/95 backdrop-blur-xs flex items-center justify-center p-5 pt-safe pb-safe"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-2xl border border-[#DDE5E1] space-y-6">
        <div
          className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center ${
            isError
              ? 'bg-[#FEF2F2] text-[#B91C1C]'
              : 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary)]'
          }`}
        >
          {isError ? (
            <AlertCircle className="w-8 h-8" />
          ) : (
            <RefreshCw className={`w-8 h-8 ${isApplying ? 'animate-spin' : ''}`} />
          )}
        </div>

        <div className="space-y-2">
          <h2
            id="qk-update-title"
            className="text-xl sm:text-2xl font-extrabold text-[#0F1F1A]"
          >
            {isError ? tp.updateFailedTitle : tp.updateScreenTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5D56] leading-relaxed">
            {isError ? tp.updateFailedMessage : tp.updateScreenMessage}
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <button
            type="button"
            disabled={isApplying}
            onClick={onUpdateNow}
            className="w-full min-h-[56px] px-5 rounded-2xl bg-[var(--theme-primary)] text-white text-base sm:text-lg font-extrabold hover:bg-[var(--theme-primary-dark)] active:scale-[0.99] transition inline-flex items-center justify-center gap-2.5 disabled:opacity-75"
          >
            <RefreshCw className={`w-5 h-5 shrink-0 ${isApplying ? 'animate-spin' : ''}`} />
            <span>
              {isApplying
                ? tp.updatingBtn
                : isError
                  ? tp.tryAgainBtn
                  : tp.updateNowBtn}
            </span>
          </button>

          {!isApplying && !isError && (
            <button
              type="button"
              onClick={onContinue}
              className="w-full min-h-[48px] px-5 rounded-2xl border border-[#CBD5E1] bg-white text-[#0F1F1A] text-sm sm:text-base font-bold hover:bg-[#F7F9F8] transition"
            >
              {tp.updateLaterBtn}
            </button>
          )}

          {isError && (
            <button
              type="button"
              onClick={onContinue}
              className="w-full min-h-[48px] px-5 rounded-2xl border border-[#CBD5E1] bg-white text-[#0F1F1A] text-sm font-bold hover:bg-[#F7F9F8] transition"
            >
              {tp.continueBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
