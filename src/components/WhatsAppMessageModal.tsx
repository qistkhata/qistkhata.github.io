import React, { useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  getLanguageDir,
  getTranslations,
} from '../i18n/translations';
import type { Language } from '../types/models';
import {
  type WhatsAppReminderParams,
  buildWhatsAppReminderMessage,
  buildWhatsAppUrl,
} from '../utils/formatters';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

interface WhatsAppMessageModalProps {
  reminder: WhatsAppReminderParams | null;
  appLang: Language;
  onClose: () => void;
}

export const WhatsAppMessageModal: React.FC<WhatsAppMessageModalProps> = ({
  reminder,
  appLang,
  onClose,
}) => {
  const t = getTranslations(appLang);
  const [messageLang, setMessageLang] = useState<Language>(appLang);
  const [messageText, setMessageText] = useState('');

  useEffect(() => {
    if (!reminder) return;
    setMessageLang(appLang);
    setMessageText(buildWhatsAppReminderMessage(reminder, appLang));
  }, [reminder, appLang]);

  useBackHandler(Boolean(reminder), BACK_PRIORITY.DIALOG, onClose);

  if (!reminder) return null;

  const handleChangeMsgLang = (nextLang: Language) => {
    setMessageLang(nextLang);
    setMessageText(buildWhatsAppReminderMessage(reminder, nextLang));
  };

  // ALWAYS produces a clickable URL: wa.me/92... if phone exists, or wa.me/?text=... if empty
  const waHref = buildWhatsAppUrl(reminder.phone, messageText);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-6 pb-safe-modal shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-[#0F1F1A]">{t.whatsappModal.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-[#F7F9F8] border border-[#EBF0EE] px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
          <span className="text-[#4A5D56]">{t.whatsappModal.recipientLabel}</span>
          <span className="font-bold text-[#0F1F1A] truncate">
            <bdi className="bidi-plain">{reminder.customerName}</bdi>
            {reminder.phone ? (
              <span className="font-num font-medium text-[#4A5D56] ms-1" dir="ltr">
                ({reminder.phone})
              </span>
            ) : null}
          </span>
        </div>

        {!reminder.phone && (
          <p className="text-xs text-[var(--theme-primary)]">{t.whatsappModal.noPhonePickInWhatsApp}</p>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#4A5D56]">
            {t.whatsappModal.messageLangLabel}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" dir="ltr">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = messageLang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleChangeMsgLang(opt.code)}
                  lang={opt.code === 'ps' ? 'ps' : opt.code === 'ur' ? 'ur' : 'en'}
                  style={
                    opt.code === 'ps'
                      ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                      : undefined
                  }
                  className={`min-h-[42px] px-2 rounded-xl border text-xs font-bold transition whitespace-nowrap ${
                    active
                      ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]'
                      : 'bg-white text-[#0F1F1A] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                  }`}
                >
                  {opt.fullLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#4A5D56]">
            {t.whatsappModal.messagePreviewLabel}
          </label>
          <textarea
            rows={6}
            dir={getLanguageDir(messageLang)}
            lang={messageLang === 'ps' ? 'ps' : messageLang === 'ur' ? 'ur' : 'en'}
            style={
              messageLang === 'ps'
                ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                : undefined
            }
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-base text-[#0F1F1A] leading-relaxed focus:outline-none focus:border-[var(--theme-primary)]"
          />
        </div>

        <div className="flex items-center gap-3 pt-1">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.whatsappModal.openWhatsAppBtn}</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] hover:bg-[#F1F5F3]"
          >
            {t.cancel}
          </button>
        </div>
      </div>
    </div>
  );
};
