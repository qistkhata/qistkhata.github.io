import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ShieldCheck } from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import {
  normalizeActivationInput,
  saveActivationCode,
  verifyActivationCode,
} from '../utils/license';

interface LicenseLockScreenProps {
  lang: Language;
  deviceCode: string;
  onChangeLanguage: (lang: Language) => void;
  onDownloadBackup: () => Promise<void> | void;
  onActivated: () => void;
}

export const LicenseLockScreen: React.FC<LicenseLockScreenProps> = ({
  lang,
  deviceCode,
  onChangeLanguage,
  onDownloadBackup,
  onActivated,
}) => {
  const t = getTranslations(lang);
  const tl = t.license;
  const dir = getLanguageDir(lang);

  const [activationInput, setActivationInput] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupError, setBackupError] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);

  // Block Escape and Alt+Left so Back/Esc/shortcuts can never get past the lock screen.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isEscape = e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey;
      const isAltLeft = e.key === 'ArrowLeft' && e.altKey && !e.ctrlKey && !e.metaKey;
      if (isEscape || isAltLeft) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);

  const handleCopyDeviceCode = async () => {
    setError('');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(deviceCode);
      } else {
        const temp = document.createElement('textarea');
        temp.value = deviceCode;
        temp.setAttribute('readonly', 'true');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(temp);
        if (!ok) throw new Error('copy failed');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(tl.copyFailed);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setError('');
    const cleaned = normalizeActivationInput(activationInput);
    if (!cleaned) {
      setError(tl.errEmpty);
      return;
    }

    setChecking(true);
    try {
      const valid = await verifyActivationCode(deviceCode, cleaned);
      if (!valid) {
        setError(tl.errInvalid);
        return;
      }
      await saveActivationCode(cleaned);
      onActivated();
    } catch {
      setError(tl.errInvalid);
    } finally {
      setChecking(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (backupBusy) return;
    setBackupMsg('');
    setBackupError('');
    setBackupBusy(true);
    try {
      await onDownloadBackup();
      setBackupMsg(tl.backupDownloaded);
    } catch {
      setBackupError(tl.backupFailed);
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <div
      dir={dir}
      className="min-h-[100dvh] pt-safe pb-safe bg-[#F7F9F8] text-[#0F1F1A] flex flex-col items-center justify-center p-4 sm:p-6"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] shadow-lg p-5 sm:p-6 space-y-5">
        <div className="flex justify-center">
          <LanguageSwitcher value={lang} onChange={onChangeLanguage} variant="topbar" />
        </div>

        <div className="text-center space-y-2">
          <Logo size={52} label={t.logoAriaLabel} className="mx-auto" />
          <div className="inline-flex items-center justify-center gap-1.5 text-[var(--theme-primary)]">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <h1 className="text-lg sm:text-xl font-bold text-[#0F1F1A] leading-snug">
              {tl.title}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#4A5D56] leading-relaxed">
            {tl.subtitle}
          </p>
        </div>

        {/* Device Code + Copy */}
        <div className="rounded-xl bg-[#F4F7F5] border border-[#CBD5E1] p-3.5 space-y-2">
          <p className="text-xs font-bold text-[#4A5D56]">{tl.deviceCodeLabel}</p>
          <div className="flex items-center justify-between gap-2">
            <code
              dir="ltr"
              className="flex-1 text-center text-lg sm:text-xl font-extrabold font-num tracking-[0.18em] text-[#0F1F1A] bg-white border border-[#DDE5E1] rounded-lg px-3 py-2 select-all break-all"
            >
              {deviceCode}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyDeviceCode()}
              className="shrink-0 min-h-[44px] px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EBF2EE] text-xs font-bold text-[#0F1F1A] inline-flex items-center gap-1.5 transition"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                  <span>{tl.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>{tl.copyBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Activation Code Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="qk-activation-code"
              className="block text-xs font-bold text-[#4A5D56]"
            >
              {tl.activationCodeLabel}
            </label>
            <textarea
              id="qk-activation-code"
              dir="ltr"
              rows={3}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={activationInput}
              onChange={(e) => {
                setActivationInput(e.target.value);
                if (error) setError('');
              }}
              placeholder={tl.activationCodePlaceholder}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-num text-[#0F1F1A] placeholder:text-[#64748B] focus:outline-none focus:border-[var(--theme-primary)] focus:ring-2 focus:ring-[var(--theme-primary)]/15 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs sm:text-sm font-semibold text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking}
            className="w-full min-h-[48px] rounded-xl bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white font-bold text-sm sm:text-base transition disabled:opacity-60"
          >
            {checking ? tl.checkingBtn : tl.activateBtn}
          </button>
        </form>

        {/* Data Safety Note + Download Backup button (always works while locked) */}
        <div className="pt-3 border-t border-[#EBF0EE] space-y-2.5 text-center">
          <p className="text-[11px] sm:text-xs text-[#4A5D56] leading-relaxed">
            {tl.safeDataNote}
          </p>
          <button
            type="button"
            disabled={backupBusy}
            onClick={() => void handleDownloadBackup()}
            className="w-full min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F4F7F5] text-xs sm:text-sm font-bold text-[#0F1F1A] inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            <Download className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
            <span>{tl.downloadBackupBtn}</span>
          </button>
          {backupMsg && (
            <p className="text-xs font-semibold text-[#0B6B4F]">{backupMsg}</p>
          )}
          {backupError && (
            <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
              {backupError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
