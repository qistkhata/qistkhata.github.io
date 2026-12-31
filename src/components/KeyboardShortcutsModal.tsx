import React, { useEffect, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

interface KeyboardShortcutsModalProps {
  open: boolean;
  lang: Language;
  isSimpleCashShop: boolean;
  onClose: () => void;
}

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd
    dir="ltr"
    className="inline-flex items-center justify-center min-w-[26px] h-[24px] px-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] text-[11px] font-bold font-num text-[#0F1F1A] shadow-[0_1px_0_#CBD5E1] whitespace-nowrap"
  >
    {children}
  </kbd>
);

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  lang,
  isSimpleCashShop,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ts = t.shortcuts;
  const dir = getLanguageDir(lang);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useBackHandler(open, BACK_PRIORITY.DIALOG, onClose);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus({ preventScroll: true });
  }, [open]);

  if (!open) return null;

  const rows: Array<{ keys: React.ReactNode; label: string }> = [
    {
      keys: (
        <span className="inline-flex items-center gap-1" dir="ltr">
          <Kbd>Tab</Kbd>
          <span className="text-[#64748B] text-[11px]">/</span>
          <Kbd>Shift+Tab</Kbd>
        </span>
      ),
      label: ts.tabLabel,
    },
    {
      keys: (
        <span className="inline-flex items-center gap-1" dir="ltr">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
        </span>
      ),
      label: ts.arrowsLabel,
    },
    {
      keys: <Kbd>Enter</Kbd>,
      label: ts.enterLabel,
    },
    {
      keys: <Kbd>Esc</Kbd>,
      label: ts.escLabel,
    },
    {
      keys: (
        <span className="inline-flex items-center gap-1" dir="ltr">
          <Kbd>/</Kbd>
          <span className="text-[#64748B] text-[10px]">{ts.numpadSlashHint}</span>
        </span>
      ),
      label: ts.searchLabel,
    },
    {
      keys: <Kbd>N</Kbd>,
      label: isSimpleCashShop ? ts.newBillLabel : ts.newCustomerLabel,
    },
    {
      keys: (
        <span className="inline-flex items-center gap-1" dir="ltr">
          <Kbd>G</Kbd>
          <span className="text-[#64748B] text-[11px]">/</span>
          <Kbd>R</Kbd>
        </span>
      ),
      label: ts.gaveGotLabel,
    },
    {
      keys: <Kbd>?</Kbd>,
      label: ts.helpLabel,
    },
  ];

  const sectionRows: Array<{ keyLetter: string; label: string }> = [
    { keyLetter: 'H', label: t.nav.dashboard },
    { keyLetter: 'C', label: t.nav.customers },
    { keyLetter: 'S', label: t.nav.suppliers },
    { keyLetter: 'I', label: t.nav.stock },
    { keyLetter: 'W', label: t.nav.wallet },
    { keyLetter: 'K', label: t.nav.calculator },
    { keyLetter: 'P', label: t.nav.reports },
    { keyLetter: 'T', label: t.nav.settings },
  ];

  const gaveFormRows: Array<{ keyLabel: string; label: string }> = [
    { keyLabel: 'Alt+1', label: t.gaveSheet.modeCash },
    { keyLabel: 'Alt+2', label: t.gaveSheet.modeUdhaar },
    { keyLabel: 'Alt+3', label: t.gaveSheet.modeInstallments },
    { keyLabel: 'Alt+I', label: t.itemsSheet.rowLabel },
  ];

  return (
    <div
      dir={dir}
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qk-shortcuts-title"
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden outline-none"
      >
        <div className="px-4 py-3 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] flex items-center justify-center shrink-0">
              <Keyboard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="qk-shortcuts-title"
                className="text-base font-bold text-[#0F1F1A] truncate"
              >
                {ts.title}
              </h2>
              <p className="text-[11px] text-[#4A5D56] truncate">{ts.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[75dvh] overflow-y-auto">
          <div>
            <h3 className="text-xs font-bold text-[#4A5D56] mb-2">
              {ts.sectionsHeading}
            </h3>
            <ul className="grid grid-cols-2 gap-1.5">
              {sectionRows.map((row) => (
                <li
                  key={row.keyLetter}
                  className="px-2.5 py-1.5 rounded-lg border border-[#EBF0EE] bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#0F1F1A] font-medium truncate">
                    {row.label}
                  </span>
                  <Kbd>{row.keyLetter}</Kbd>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[#EBF0EE] pt-2.5">
            <h3 className="text-xs font-bold text-[#4A5D56] mb-2">
              {ts.gaveFormHeading}
            </h3>
            <ul className="grid grid-cols-2 gap-1.5">
              {gaveFormRows.map((row) => (
                <li
                  key={row.keyLabel}
                  className="px-2.5 py-1.5 rounded-lg border border-[#EBF0EE] bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#0F1F1A] font-medium truncate">
                    {row.label}
                  </span>
                  <Kbd>{row.keyLabel}</Kbd>
                </li>
              ))}
            </ul>
          </div>

          <ul className="divide-y divide-[#EBF0EE] border-t border-[#EBF0EE]">
            {rows.map((row, idx) => (
              <li
                key={idx}
                className="py-2 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <span className="text-[#0F1F1A] font-medium leading-snug">
                  {row.label}
                </span>
                <span className="shrink-0">{row.keys}</span>
              </li>
            ))}
          </ul>

          <p className="rounded-xl bg-[#F7F9F8] border border-[#DDE5E1] px-3 py-2 text-[11px] text-[#4A5D56] leading-relaxed">
            {ts.note}
          </p>
        </div>

        <div className="px-4 py-3 border-t border-[#EBF0EE] bg-[#F8FAFC]">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[42px] rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] transition"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
