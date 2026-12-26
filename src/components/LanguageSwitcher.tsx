import React from 'react';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import type { Language } from '../types/models';

interface LanguageSwitcherProps {
  value: Language;
  onChange: (lang: Language) => void;
  variant?: 'topbar' | 'full';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  value,
  onChange,
  variant = 'topbar',
}) => {
  if (variant === 'full') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" dir="ltr">
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = value === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => onChange(opt.code)}
              aria-pressed={active}
              lang={opt.code === 'ps' ? 'ps' : opt.code === 'ur' ? 'ur' : 'en'}
              className={`min-h-[48px] px-2.5 rounded-xl border text-xs sm:text-sm font-bold transition whitespace-nowrap ${
                active
                  ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                  : 'bg-white text-[var(--theme-text)] border-[#CBD5E1] hover:bg-[var(--theme-bg)]'
              }`}
              style={
                opt.code === 'ps'
                  ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                  : undefined
              }
            >
              {opt.fullLabel}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center p-0.5 rounded-lg bg-[var(--theme-switcher-bg)] border border-[var(--theme-switcher-border)] shrink-0"
      role="group"
      aria-label="Language"
      dir="ltr"
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = value === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => onChange(opt.code)}
            aria-pressed={active}
            lang={opt.code === 'ps' ? 'ps' : opt.code === 'ur' ? 'ur' : 'en'}
            className={`min-h-[32px] px-1 min-[360px]:px-1.5 min-[420px]:px-2 rounded-md text-[10px] min-[360px]:text-[11px] min-[420px]:text-xs font-bold transition whitespace-nowrap ${
              active
                ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                : 'text-[#334155] hover:text-[var(--theme-text)]'
            }`}
            style={
              opt.code === 'ps'
                ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                : undefined
            }
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
};
