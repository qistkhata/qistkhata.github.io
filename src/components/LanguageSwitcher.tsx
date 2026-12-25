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
      <div className="grid grid-cols-3 gap-2" dir="ltr">
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = value === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => onChange(opt.code)}
              aria-pressed={active}
              className={`min-h-[48px] px-2.5 rounded-xl border text-xs sm:text-sm font-bold transition whitespace-nowrap ${
                active
                  ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                  : 'bg-white text-[var(--theme-text)] border-[#CBD5E1] hover:bg-[var(--theme-bg)]'
              }`}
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
            className={`min-h-[32px] px-1.5 min-[360px]:px-2 min-[400px]:px-2.5 rounded-md text-[11px] min-[360px]:text-xs font-bold transition whitespace-nowrap ${
              active
                ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                : 'text-[#334155] hover:text-[var(--theme-text)]'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
};
