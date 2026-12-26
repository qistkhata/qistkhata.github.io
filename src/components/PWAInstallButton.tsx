import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  MoreVertical,
  PlusSquare,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';
import { getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

/** Authentic lightweight iOS Share icon (square with upward arrow) */
const IOSShareIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3v12" />
    <path d="M8 7l4-4 4 4" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

interface IllustratedInstallGuideProps {
  lang: Language;
  defaultPlatform: 'ios' | 'android' | 'inapp';
  isIOSNonSafari?: boolean;
  isInAppBrowser?: boolean;
  isInstallable?: boolean;
  onNativeInstall?: () => Promise<boolean>;
}

/**
 * Compact illustrated guide showing Chrome (Android), iPhone/Safari,
 * and WhatsApp/Facebook in-app browser install instructions. Zero external images.
 */
export const IllustratedInstallGuide: React.FC<IllustratedInstallGuideProps> = ({
  lang,
  defaultPlatform,
  isIOSNonSafari = false,
  isInAppBrowser = false,
  isInstallable = false,
  onNativeInstall,
}) => {
  const t = getTranslations(lang);
  const tp = t.pwa;
  const [tab, setTab] = useState<'android' | 'ios' | 'inapp'>(defaultPlatform);

  return (
    <div className="space-y-3.5">
      {/* Platform selector: Chrome (Android), iPhone Safari, WhatsApp / Facebook */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#E9EFEC]">
        <button
          type="button"
          onClick={() => setTab('android')}
          className={`min-h-[38px] px-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition leading-tight ${
            tab === 'android'
              ? 'bg-white text-[#0F1F1A] shadow-xs'
              : 'text-[#4A5D56] hover:text-[#0F1F1A]'
          }`}
        >
          {tp.androidGuideHeading}
        </button>
        <button
          type="button"
          onClick={() => setTab('ios')}
          className={`min-h-[38px] px-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition leading-tight ${
            tab === 'ios'
              ? 'bg-white text-[#0F1F1A] shadow-xs'
              : 'text-[#4A5D56] hover:text-[#0F1F1A]'
          }`}
        >
          {tp.iosGuideHeading}
        </button>
        <button
          type="button"
          onClick={() => setTab('inapp')}
          className={`min-h-[38px] px-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition leading-tight ${
            tab === 'inapp'
              ? 'bg-white text-[#0F1F1A] shadow-xs'
              : 'text-[#4A5D56] hover:text-[#0F1F1A]'
          }`}
        >
          {tp.inAppBrowserHeading}
        </button>
      </div>

      {tab === 'ios' ? (
        <div className="space-y-3">
          {isIOSNonSafari && (
            <div className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] leading-relaxed">
              {tp.iosOpenInSafariNote}
            </div>
          )}

          {/* Step 1: Safari Share icon */}
          <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-3 flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#CBD5E1] flex flex-col items-center justify-center text-[#007AFF] shrink-0 shadow-2xs">
              <IOSShareIcon className="w-5 h-5" />
              <span className="text-[9px] font-bold leading-none mt-0.5 text-[#007AFF]">
                {tp.shareIconLabel}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F1F1A]">{tp.iosStep1Title}</p>
              <p className="text-xs text-[#4A5D56] mt-0.5 leading-relaxed">{tp.iosStep1Desc}</p>
            </div>
          </div>

          {/* Step 2: Add to Home Screen */}
          <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-3 flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#CBD5E1] flex items-center justify-center text-[#0F1F1A] shrink-0 shadow-2xs">
              <PlusSquare className="w-6 h-6 text-[var(--theme-primary)]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F1F1A]">{tp.iosStep2Title}</p>
              <p className="text-xs text-[#4A5D56] mt-0.5 leading-relaxed">{tp.iosStep2Desc}</p>
            </div>
          </div>

          {/* Step 3: Tap Add */}
          <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-3 flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#007AFF] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <span className="text-xs font-bold">{tp.addConfirmLabel}</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F1F1A]">{tp.iosStep3Title}</p>
              <p className="text-xs text-[#4A5D56] mt-0.5 leading-relaxed">{tp.iosStep3Desc}</p>
            </div>
          </div>
        </div>
      ) : tab === 'inapp' ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] leading-relaxed">
            {tp.inAppBrowserNote}
          </div>
          <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)]">
              <MoreVertical className="w-4 h-4 shrink-0" />
              <span>{tp.inAppBrowserHeading}</span>
            </div>
            <ol className="space-y-2 text-xs sm:text-sm text-[#334155] leading-6 list-decimal list-inside">
              {tp.inAppSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {isInstallable && onNativeInstall && (
            <button
              type="button"
              onClick={() => {
                void onNativeInstall();
              }}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 py-3 text-sm font-bold text-white hover:bg-[var(--theme-primary-dark)] active:scale-[0.99] transition"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{tp.installFull}</span>
            </button>
          )}

          {isInAppBrowser && (
            <div className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] leading-relaxed">
              {tp.inAppBrowserNote}
            </div>
          )}

          {!isInstallable && !isInAppBrowser && (
            <div className="rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-3 text-xs font-semibold text-[var(--theme-primary-text)] leading-relaxed">
              {tp.androidFallbackNote}
            </div>
          )}

          <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)]">
              <MoreVertical className="w-4 h-4 shrink-0" />
              <span>{tp.androidGuideHeading}</span>
            </div>
            <ol className="space-y-2 text-xs sm:text-sm text-[#334155] leading-6 list-decimal list-inside">
              {tp.androidSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};

interface PWAInstallGuideModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const PWAInstallGuideModal: React.FC<PWAInstallGuideModalProps> = ({
  open,
  lang,
  onClose,
}) => {
  const t = getTranslations(lang);
  const { isIOS, isIOSNonSafari, isInAppBrowser, isInstallable, install } = usePWAInstall();

  useBackHandler(open, BACK_PRIORITY.DIALOG, onClose);

  if (!open) return null;

  const defaultTab: 'ios' | 'android' | 'inapp' = isInAppBrowser
    ? 'inapp'
    : isIOS
      ? 'ios'
      : 'android';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-6 pb-safe-modal shadow-xl border border-[#DDE5E1] space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#0F1F1A] font-bold text-lg">
            <Smartphone className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
            <span>{t.pwa.guideTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <IllustratedInstallGuide
          lang={lang}
          defaultPlatform={defaultTab}
          isIOSNonSafari={isIOSNonSafari}
          isInAppBrowser={isInAppBrowser}
          isInstallable={isInstallable}
          onNativeInstall={async () => {
            const ok = await install();
            if (ok) onClose();
            return ok;
          }}
        />

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)]"
        >
          {t.understood}
        </button>
      </div>
    </div>
  );
};

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'compact',
}) => {
  const t = getTranslations(lang);
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isIOSNonSafari,
    isInAppBrowser,
    install,
  } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [showInlineGuide, setShowInlineGuide] = useState(isIOS || isInAppBrowser);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] px-4 py-3 text-sm text-[var(--theme-primary-text)] font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />
          <span>{t.pwa.alreadyInstalled}</span>
        </div>
      );
    }
    return null;
  }

  // Hide compact topbar button only on desktop when browser has no native prompt.
  // On Android/iPhone/in-app browsers, always show it so users can install or see short instructions.
  if (variant === 'compact' && !isInstallable && !isIOS && !isAndroid && !isInAppBrowser) {
    return null;
  }

  const defaultTab: 'ios' | 'android' | 'inapp' = isInAppBrowser
    ? 'inapp'
    : isIOS
      ? 'ios'
      : 'android';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowModal(true);
    }
  };

  if (variant === 'card') {
    return (
      <div className="space-y-3">
        {isInstallable && (
          <button
            type="button"
            onClick={handleClick}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 py-3 text-sm sm:text-base font-bold text-white hover:bg-[var(--theme-primary-dark)] active:scale-[0.99] transition"
          >
            <Download className="w-5 h-5 shrink-0" />
            <span>{t.pwa.installFull}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowInlineGuide((prev) => !prev)}
          className={`w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            isInstallable
              ? 'border border-[#CBD5E1] bg-white text-[#0F1F1A] hover:bg-[#F7F9F8]'
              : 'bg-[var(--theme-primary)] text-white hover:bg-[var(--theme-primary-dark)]'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{showInlineGuide ? t.pwa.hideGuideBtn : t.pwa.showGuideBtn}</span>
        </button>

        {showInlineGuide && (
          <div className="pt-1">
            <IllustratedInstallGuide
              lang={lang}
              defaultPlatform={defaultTab}
              isIOSNonSafari={isIOSNonSafari}
              isInAppBrowser={isInAppBrowser}
              isInstallable={isInstallable}
              onNativeInstall={install}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={t.pwa.installFull}
        className="min-h-[34px] min-w-[34px] flex items-center justify-center gap-1 rounded-lg bg-[var(--theme-primary)] px-2 py-1 text-xs font-semibold text-white hover:bg-[var(--theme-primary-dark)] transition whitespace-nowrap shrink-0"
      >
        {isIOS && !isInAppBrowser ? (
          <IOSShareIcon className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="hidden min-[440px]:inline">{t.pwa.installShort}</span>
      </button>

      <PWAInstallGuideModal
        open={showModal}
        lang={lang}
        onClose={() => setShowModal(false)}
      />
    </>
  );
};

interface IOSInstallBannerProps {
  lang: Language;
  onBackupNow?: () => void;
}

/**
 * Shown on iPhone/iPad when the app is opened in Safari / browser tab
 * (NOT running in standalone mode from Home Screen).
 * Warns that Safari may clear data if not installed and opens the illustrated guide.
 */
export const IOSInstallBanner: React.FC<IOSInstallBannerProps> = ({ lang }) => {
  const t = getTranslations(lang);
  const { isIOS, isInstalled } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  if (!isIOS || isInstalled || dismissed) {
    return null;
  }

  return (
    <>
      <div className="no-print rounded-2xl border border-[#F59E0B] bg-[#FFFBEB] p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#78350F]">{t.pwa.iosBannerTitle}</p>
              <p className="text-xs text-[#92400E] mt-0.5 leading-relaxed">
                {t.pwa.iosBannerBody}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={t.pwa.iosBannerDismissLabel}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#92400E] hover:bg-[#FEF3C7] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-[#B45309] text-white text-xs sm:text-sm font-bold hover:bg-[#92400E] inline-flex items-center justify-center gap-2 transition"
        >
          <IOSShareIcon className="w-4 h-4 shrink-0" />
          <span>{t.pwa.iosBannerGuideBtn}</span>
        </button>
      </div>

      <PWAInstallGuideModal
        open={showGuide}
        lang={lang}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};
