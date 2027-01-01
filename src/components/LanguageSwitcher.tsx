import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS, getLanguageDir } from '../i18n/translations';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';
import type { Language } from '../types/models';

const NATIVE_SCRIPT_LABELS: Record<Language, string> = {
  ur: 'اردو',
  roman: 'Roman Urdu',
  en: 'English',
  ps: 'پښتو',
};

const MENU_WIDTH_PX = 196;
const VIEWPORT_MARGIN_PX = 8;

interface DropdownCoords {
  top: number;
  left?: number;
  right?: number;
}

interface LanguageSwitcherProps {
  value: Language;
  onChange: (lang: Language) => void;
  variant?: 'topbar' | 'full' | 'dropdown';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  value,
  onChange,
  variant = 'topbar',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<DropdownCoords>({ top: 56 });
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const dir = getLanguageDir(value);
  const isRtl = dir === 'rtl';

  const closeMenu = useCallback(() => setOpen(false), []);

  const updateCoords = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const menuWidth = Math.min(MENU_WIDTH_PX, Math.max(160, vw - VIEWPORT_MARGIN_PX * 2));
    const top = Math.min(
      Math.max(VIEWPORT_MARGIN_PX, rect.bottom + 6),
      Math.max(VIEWPORT_MARGIN_PX, window.innerHeight - 240)
    );

    if (isRtl) {
      const maxLeft = Math.max(VIEWPORT_MARGIN_PX, vw - menuWidth - VIEWPORT_MARGIN_PX);
      const clampedLeft = Math.min(Math.max(VIEWPORT_MARGIN_PX, rect.left), maxLeft);
      setCoords({ top: Math.round(top), left: Math.round(clampedLeft) });
    } else {
      const rawRight = vw - rect.right;
      const maxRight = Math.max(VIEWPORT_MARGIN_PX, vw - menuWidth - VIEWPORT_MARGIN_PX);
      const clampedRight = Math.min(Math.max(VIEWPORT_MARGIN_PX, rawRight), maxRight);
      setCoords({ top: Math.round(top), right: Math.round(clampedRight) });
    }
  }, [isRtl]);

  useBackHandler(
    variant === 'dropdown' && open,
    BACK_PRIORITY.DIALOG,
    closeMenu
  );

  useEffect(() => {
    if (variant !== 'dropdown' || !open) return;
    updateCoords();

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeMenu();
        buttonRef.current?.focus();
      }
    };
    const handleViewportChange = () => {
      updateCoords();
    };

    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [variant, open, updateCoords, closeMenu]);

  // If variant changes away from dropdown, ensure menu stays closed
  useEffect(() => {
    if (variant !== 'dropdown' && open) {
      setOpen(false);
    }
  }, [variant, open]);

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

  if (variant === 'dropdown') {
    const canPortal = typeof document !== 'undefined' && document.body;
    return (
      <>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => {
            if (!open) {
              updateCoords();
              setOpen(true);
            } else {
              setOpen(false);
            }
          }}
          aria-label="Language"
          aria-haspopup="menu"
          aria-expanded={open}
          className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 transition ${
            open
              ? 'bg-[var(--header-hover-bg)] text-[var(--theme-primary)]'
              : 'text-[var(--header-fg)] hover:bg-[var(--header-hover-bg)]'
          }`}
        >
          <Globe className="w-5 h-5 shrink-0" />
        </button>

        {open &&
          canPortal &&
          createPortal(
            <>
              <div
                className="fixed inset-0 z-[65]"
                aria-hidden="true"
                onClick={closeMenu}
              />
              <div
                ref={menuRef}
                role="menu"
                aria-label="Language"
                dir={dir}
                style={{
                  top: `${coords.top}px`,
                  left: coords.left !== undefined ? `${coords.left}px` : undefined,
                  right: coords.right !== undefined ? `${coords.right}px` : undefined,
                }}
                className="fixed z-[70] w-[196px] max-w-[calc(100vw-16px)] rounded-2xl bg-white border border-[var(--theme-border)] shadow-xl py-1.5 overflow-hidden"
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = value === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setOpen(false);
                        onChange(opt.code);
                      }}
                      lang={opt.code === 'ps' ? 'ps' : opt.code === 'ur' ? 'ur' : 'en'}
                      className={`w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-start text-sm font-bold transition ${
                        active
                          ? 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)]'
                          : 'text-[var(--theme-text)] hover:bg-[var(--theme-bg)] active:bg-[var(--theme-primary-soft)]/60'
                      }`}
                    >
                      <span
                        dir={opt.dir}
                        className="leading-relaxed py-0.5 whitespace-nowrap"
                        style={
                          opt.code === 'ps'
                            ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                            : opt.code === 'ur'
                              ? {
                                  fontFamily:
                                    "'Noto Nastaliq Urdu', system-ui, sans-serif",
                                }
                              : undefined
                        }
                      >
                        {NATIVE_SCRIPT_LABELS[opt.code]}
                      </span>
                      {active ? (
                        <Check
                          className="w-4 h-4 shrink-0 text-[var(--theme-primary)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>,
            document.body
          )}
      </>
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
