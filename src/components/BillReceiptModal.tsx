import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, MessageCircle, Share2, X } from 'lucide-react';
import { LANGUAGE_OPTIONS, getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import {
  type BillSummaryParams,
  buildWhatsAppBillMessage,
  buildWhatsAppUrl,
  calculateBalancePlan,
  formatDate,
  formatItemLine,
  formatPKR,
} from '../utils/formatters';
import { supportsPrint } from '../utils/platform';
import {
  ensureUrduFontsLoaded,
  generateBillReceiptImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';

interface BillReceiptModalProps {
  bill: BillSummaryParams | null;
  appLang: Language;
  isFreshSave?: boolean;
  onClose: () => void;
}

export const BillReceiptModal: React.FC<BillReceiptModalProps> = ({
  bill,
  appLang,
  isFreshSave = false,
  onClose,
}) => {
  const t = getTranslations(appLang);
  const tb = t.billModal;

  const [receiptLang, setReceiptLang] = useState<Language>(appLang);
  const [imageData, setImageData] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setReceiptLang(appLang);
  }, [appLang, bill]);

  useEffect(() => {
    if (!bill) {
      setImageData(null);
      return;
    }
    let active = true;
    setImageData(null);
    setFeedback('');
    generateBillReceiptImage({ ...bill, lang: receiptLang })
      .then((res) => {
        if (active) setImageData(res);
      })
      .catch(() => {
        // ignore canvas error
      });
    return () => {
      active = false;
    };
  }, [bill, receiptLang]);

  if (!bill) return null;

  const tr = getTranslations(receiptLang);
  const trb = tr.billModal;
  const receiptDir = getLanguageDir(receiptLang);

  const waText = buildWhatsAppBillMessage(bill, receiptLang);
  const waHref = buildWhatsAppUrl(bill.customerPhone, waText);

  const displayShopName = bill.shopName?.trim() || tr.appDefaultName;
  const isCredit = bill.totalDueNow < 0;
  const showPrev =
    bill.showPreviousBalanceBreakdown ||
    bill.previousBalance !== 0 ||
    (bill.thisSale !== undefined && (bill.paymentReceived || 0) > 0);

  const plan =
    bill.totalDueNow > 0 && bill.monthlyInstallment && bill.monthlyInstallment > 0
      ? calculateBalancePlan(bill.totalDueNow, bill.monthlyInstallment)
      : null;

  const remainingMonthsCountText =
    plan && plan.months > 0 ? trb.remainingMonthsCount(plan.months) : null;
  const remainingMonthsBreakdownText =
    plan && plan.months > 0
      ? trb.remainingMonthsBreakdown(
          plan.regularCount,
          formatPKR(plan.regularAmount),
          plan.months,
          plan.hasDifferentLast ? formatPKR(plan.lastInstallment) : undefined
        )
      : null;

  const handleShareImage = async () => {
    if (!imageData) return;
    const filename = `${bill.receiptNo || 'bill'}-${bill.date}.png`;
    const outcome = await shareOrDownloadImage(imageData.blob, filename, displayShopName);
    if (outcome === 'shared') setFeedback(tb.feedbackShared);
    else if (outcome === 'downloaded') setFeedback(tb.feedbackDownloaded);
  };

  const handleSharePdf = async () => {
    if (supportsPrint()) {
      await ensureUrduFontsLoaded();
      document.body.classList.add('printing-receipt');
      const cleanup = () => {
        document.body.classList.remove('printing-receipt');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.print();
      window.setTimeout(cleanup, 1500);
    } else {
      void handleShareImage();
    }
  };

  return (
    <>
      <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div
          role="dialog"
          aria-modal="true"
          className="w-full sm:max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
        >
          <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto mt-3 sm:hidden shrink-0" />

          {/* Header */}
          <div className="px-5 py-3 border-b border-[#EBF0EE] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {isFreshSave && <CheckCircle2 className="w-5 h-5 text-[#0B6B4F] shrink-0" />}
              <h2 className="text-base font-bold text-[#0F1F1A] truncate">
                {bill.isSale ? tb.titleSale : tb.titlePayment}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {/* Structured summary with Shop Header, Item Note, Balance Breakdown & Plan */}
            <div className="rounded-xl bg-[#F7F9F8] border border-[#DDE5E1] p-3.5 space-y-2 text-sm">
              {/* Shop identity */}
              <div className="pb-2 border-b border-[#EBF0EE] text-center">
                <p className="text-sm font-bold text-[#0F1F1A]">
                  <bdi className="bidi-plain">{displayShopName}</bdi>
                </p>
                {(bill.shopPhone || bill.shopAddress) && (
                  <p className="text-[11px] text-[#4A5D56] mt-0.5">
                    {[bill.shopPhone, bill.shopAddress].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>

              {bill.isCashSale && (
                <p className="text-xs font-semibold text-[#0B6B4F] pb-1 border-b border-[#EBF0EE]">
                  {tb.cashSaleNoBalanceChange}
                </p>
              )}

              {bill.items && bill.items.length > 0 && (
                <div className="space-y-1 pb-1.5 border-b border-[#EBF0EE]">
                  <p className="text-xs font-semibold text-[#4A5D56]">{tb.itemsLabel}</p>
                  <div className="space-y-0.5">
                    {bill.items.map((it) => (
                      <p
                        key={it.id}
                        dir="auto"
                        className="bidi-plain text-xs font-semibold text-[#0F1F1A] break-words"
                      >
                        {formatItemLine(it)}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {bill.itemNote && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#4A5D56] shrink-0">{tb.itemNoteLabel}</span>
                  <span className="font-semibold text-[#0F1F1A] text-end break-words min-w-0">
                    <bdi className="bidi-plain">{bill.itemNote}</bdi>
                  </span>
                </div>
              )}

              {showPrev && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{tb.previousBalance}</span>
                  <span className="font-semibold font-num text-[#0F1F1A]" dir="ltr">
                    {formatPKR(bill.previousBalance)}
                  </span>
                </div>
              )}
              {bill.thisSale !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{tb.thisSale}</span>
                  <span className="font-bold font-num text-[#B91C1C]" dir="ltr">
                    {formatPKR(bill.thisSale)}
                  </span>
                </div>
              )}
              {bill.paymentReceived !== undefined && bill.paymentReceived > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4A5D56]">{tb.paymentReceived}</span>
                  <span className="font-bold font-num text-[#0B6B4F]" dir="ltr">
                    {formatPKR(bill.paymentReceived)}
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-[#DDE5E1] flex items-center justify-between gap-2">
                <span className="font-bold text-[#0F1F1A]">
                  {isCredit ? tb.customerCredit : tb.totalDueNow}
                </span>
                <span
                  className={`text-base font-bold font-num ${
                    bill.totalDueNow > 0 ? 'text-[#B91C1C]' : 'text-[#0B6B4F]'
                  }`}
                  dir="ltr"
                >
                  {formatPKR(Math.abs(bill.totalDueNow))}
                </span>
              </div>

              {/* Monthly installment, Remaining months, Next due date */}
              {bill.totalDueNow > 0 &&
                ((bill.monthlyInstallment && bill.monthlyInstallment > 0) ||
                  bill.nextDueDate) && (
                  <div className="pt-2 border-t border-[#EBF0EE] space-y-1 text-xs">
                    {bill.monthlyInstallment && bill.monthlyInstallment > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#4A5D56]">{tb.monthlyInstallmentLabel}</span>
                        <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                          {formatPKR(bill.monthlyInstallment)}
                        </span>
                      </div>
                    )}
                    {plan && plan.months > 0 && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#4A5D56]">{tb.remainingMonthsLabel}</span>
                          <span className="font-bold text-[#0F1F1A]">
                            {tb.remainingMonthsCount(plan.months)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#4A5D56]">{t.canvasReceipt.installmentPlan}</span>
                          <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                            {tb.remainingMonthsBreakdown(
                              plan.regularCount,
                              formatPKR(plan.regularAmount),
                              plan.months,
                              plan.hasDifferentLast
                                ? formatPKR(plan.lastInstallment)
                                : undefined
                            )}
                          </span>
                        </div>
                      </>
                    )}
                    {bill.nextDueDate && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#4A5D56]">{tb.nextDueDateLabel}</span>
                        <span className="font-bold text-[#0F1F1A]">
                          {formatDate(bill.nextDueDate, appLang)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
            </div>

            {/* Language selector before sharing */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#4A5D56]">{tb.receiptLangLabel}</p>
              <div className="grid grid-cols-3 gap-2" dir="ltr">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setReceiptLang(opt.code)}
                    className={`min-h-[38px] rounded-xl border text-xs font-bold transition whitespace-nowrap ${
                      receiptLang === opt.code
                        ? 'bg-[#0B6B4F] text-white border-[#0B6B4F]'
                        : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Receipt PNG preview */}
            <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-2 flex items-center justify-center min-h-[160px]">
              {imageData ? (
                <img
                  src={imageData.dataUrl}
                  alt={bill.isSale ? tb.titleSale : tb.titlePayment}
                  className="w-full max-h-[260px] object-contain rounded-lg"
                />
              ) : (
                <p className="text-xs text-[#4A5D56]">{tb.preparingReceipt}</p>
              )}
            </div>

            {feedback && (
              <p className="text-xs font-semibold text-[#0B6B4F] text-center">{feedback}</p>
            )}
          </div>

          {/* Fixed Bottom Share Footer: Image, PDF, WhatsApp — ALWAYS visible without scrolling */}
          <div className="shrink-0 border-t border-[#DDE5E1] bg-white px-4 pt-3 pb-safe-modal">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!imageData}
                onClick={handleShareImage}
                className="min-h-[48px] px-1.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-xs sm:text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1 text-center leading-tight disabled:opacity-50"
              >
                <Share2 className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                <span className="break-words">{tb.shareImageShort}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleSharePdf();
                }}
                className="min-h-[48px] px-1.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-xs sm:text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1 text-center leading-tight"
              >
                <FileText className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                <span className="break-words">{tb.sharePdfShort}</span>
              </button>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-1.5 py-1.5 rounded-xl bg-[#0B6B4F] text-white font-bold text-xs sm:text-sm hover:bg-[#08543D] inline-flex items-center justify-center gap-1 text-center leading-tight"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="break-words">{tb.sendWhatsAppShort}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Print / Save-as-PDF Receipt Layout */}
      <div
        dir={receiptDir}
        className="hidden print-only print-receipt-only max-w-lg mx-auto p-6 space-y-4 bg-white text-[#0F1F1A]"
      >
        <div className="border-b-2 border-[#0B6B4F] pb-3 text-center space-y-1">
          <h1 className="text-2xl font-bold">{displayShopName}</h1>
          {bill.shopPhone && (
            <p className="text-sm font-num" dir="ltr">
              {bill.shopPhone}
            </p>
          )}
          {bill.shopAddress && <p className="text-sm text-[#4A5D56]">{bill.shopAddress}</p>}
          <p className="text-xs font-semibold text-[#0B6B4F] pt-1">
            {bill.isSale ? trb.titleSale : trb.titlePayment}
          </p>
        </div>

        <div className="flex items-center justify-between text-xs text-[#4A5D56]">
          <span>{tr.canvasReceipt.date(formatDate(bill.date, receiptLang))}</span>
          {bill.receiptNo && <span>{tr.canvasReceipt.receiptNo(bill.receiptNo)}</span>}
        </div>

        <div className="border border-[#CBD5E1] rounded-xl p-4 space-y-2 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-[#4A5D56]">{tr.canvasReceipt.customerName}</span>
            <strong className="text-[#0F1F1A]">
              <bdi className="bidi-plain">{bill.customerName}</bdi>
            </strong>
          </div>
          {bill.customerPhone && (
            <div className="flex justify-between gap-2">
              <span className="text-[#4A5D56]">{tr.canvasReceipt.phone}</span>
              <span className="font-num" dir="ltr">
                {bill.customerPhone}
              </span>
            </div>
          )}
          {bill.items && bill.items.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-[#EBF0EE]">
              <p className="text-xs font-semibold text-[#4A5D56]">{tr.canvasReceipt.items}</p>
              <div className="space-y-0.5">
                {bill.items.map((it) => (
                  <p
                    key={it.id}
                    dir="auto"
                    className="bidi-plain text-xs font-semibold text-[#0F1F1A]"
                  >
                    {formatItemLine(it)}
                  </p>
                ))}
              </div>
            </div>
          )}
          {bill.itemNote && (
            <div className="flex justify-between gap-2">
              <span className="text-[#4A5D56]">{tr.canvasReceipt.itemNote}</span>
              <span className="font-semibold text-end">
                <bdi className="bidi-plain">{bill.itemNote}</bdi>
              </span>
            </div>
          )}
          {bill.method && (
            <div className="flex justify-between gap-2">
              <span className="text-[#4A5D56]">{tr.canvasReceipt.method}</span>
              <span>{tr.paymentMethods[bill.method]}</span>
            </div>
          )}
          {showPrev && (
            <div className="flex justify-between gap-2 pt-2 border-t border-[#EBF0EE]">
              <span className="text-[#4A5D56]">{trb.previousBalance}</span>
              <span className="font-num font-semibold" dir="ltr">
                {formatPKR(bill.previousBalance)}
              </span>
            </div>
          )}
          {bill.thisSale !== undefined && (
            <div className="flex justify-between gap-2">
              <span className="text-[#4A5D56]">{trb.thisSale}</span>
              <span className="font-num font-bold" dir="ltr">
                {formatPKR(bill.thisSale)}
              </span>
            </div>
          )}
          {bill.paymentReceived !== undefined && bill.paymentReceived > 0 && (
            <div className="flex justify-between gap-2">
              <span className="text-[#4A5D56]">{trb.paymentReceived}</span>
              <span className="font-num font-bold" dir="ltr">
                {formatPKR(bill.paymentReceived)}
              </span>
            </div>
          )}

          <div className="flex justify-between gap-2 pt-2 border-t-2 border-[#0F1F1A] text-base font-bold">
            <span>{isCredit ? trb.customerCredit : trb.totalDueNow}</span>
            <span className="font-num" dir="ltr">
              {formatPKR(Math.abs(bill.totalDueNow))}
            </span>
          </div>

          {bill.totalDueNow > 0 &&
            ((bill.monthlyInstallment && bill.monthlyInstallment > 0) ||
              bill.nextDueDate) && (
              <div className="pt-2 border-t border-[#EBF0EE] space-y-1 text-xs">
                {bill.monthlyInstallment && bill.monthlyInstallment > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#4A5D56]">{trb.monthlyInstallmentLabel}</span>
                    <strong className="font-num" dir="ltr">
                      {formatPKR(bill.monthlyInstallment)}
                    </strong>
                  </div>
                )}
                {remainingMonthsCountText && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#4A5D56]">{trb.remainingMonthsLabel}</span>
                    <strong>{remainingMonthsCountText}</strong>
                  </div>
                )}
                {remainingMonthsBreakdownText && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#4A5D56]">{tr.canvasReceipt.installmentPlan}</span>
                    <strong className="font-num" dir="ltr">
                      {remainingMonthsBreakdownText}
                    </strong>
                  </div>
                )}
                {bill.nextDueDate && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#4A5D56]">{trb.nextDueDateLabel}</span>
                    <strong>{formatDate(bill.nextDueDate, receiptLang)}</strong>
                  </div>
                )}
              </div>
            )}
        </div>

        <p className="text-center text-xs text-[#64748B] pt-2">
          {tr.canvasReceipt.footer}
        </p>
      </div>
    </>
  );
};
