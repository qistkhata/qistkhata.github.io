import React, { useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  MessageCircle,
  Printer,
  Share2,
  Usb,
  X,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import {
  type BillSummaryParams,
  buildWhatsAppBillMessage,
  buildWhatsAppUrl,
  calculateBalancePlan,
  formatDate,
  formatDecimalNumber,
  formatExactPKR,
  formatNumber,
  formatPKR,
  getTodayISO,
} from '../utils/formatters';
import { supportsPrint } from '../utils/platform';
import {
  ensureUrduFontsLoaded,
  generateBillReceiptImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';
import {
  type ReceiptPaperSize,
  type ThermalPrinterConnection,
  connectBluetoothThermalPrinter,
  connectSerialThermalPrinter,
  disconnectThermalPrinter,
  getActiveThermalPrinter,
  getThermalPrintCapabilities,
  loadSavedPaperSize,
  loadThermalPrinterOptionEnabled,
  printCanvasToThermalPrinter,
  renderThermalReceiptCanvas,
  savePaperSizePreference,
  subscribeThermalPrinter,
} from '../utils/thermalPrinter';
import { Logo } from './Logo';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';
import {
  isInteractiveControlForEnter,
  markEnterActionHandled,
  wasEnterActionRecent,
} from '../utils/keyboardEnter';

interface BillReceiptModalProps {
  bill: BillSummaryParams | null;
  appLang: Language;
  isFreshSave?: boolean;
  onClose: () => void;
}

const DYNAMIC_PAGE_STYLE_ID = 'qk-dynamic-page-style';

function applyDynamicPrintPageStyle(paperSize: ReceiptPaperSize): void {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById(DYNAMIC_PAGE_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = DYNAMIC_PAGE_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  if (paperSize === '58mm') {
    styleEl.textContent = '@page { size: 58mm auto; margin: 1.5mm; }';
  } else if (paperSize === '80mm') {
    styleEl.textContent = '@page { size: 80mm auto; margin: 2mm; }';
  } else {
    styleEl.textContent = '@page { size: A4 portrait; margin: 10mm; }';
  }
}

function removeDynamicPrintPageStyle(): void {
  if (typeof document === 'undefined') return;
  document.getElementById(DYNAMIC_PAGE_STYLE_ID)?.remove();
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
  const [paperSize, setPaperSize] = useState<ReceiptPaperSize>(() => loadSavedPaperSize());
  const [imageData, setImageData] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [feedback, setFeedback] = useState('');
  const [printerError, setPrinterError] = useState('');
  const [printerConn, setPrinterConn] = useState<ThermalPrinterConnection | null>(() =>
    getActiveThermalPrinter()
  );
  const [isConnectingPrinter, setIsConnectingPrinter] = useState(false);
  const [isThermalPrinting, setIsThermalPrinting] = useState(false);
  const [thermalOptionEnabled, setThermalOptionEnabled] = useState<boolean>(() =>
    loadThermalPrinterOptionEnabled()
  );

  const thermalCaps = getThermalPrintCapabilities();

  const openedAtRef = useRef<number>(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (bill) {
      openedAtRef.current = Date.now();
      // Move focus into the dialog so a stale button behind the modal
      // (e.g. "View receipt" or "Save") does not intercept Enter.
      dialogRef.current?.focus({ preventScroll: true });
    }
    setReceiptLang(appLang);
    setFeedback('');
    setPrinterError('');
    setThermalOptionEnabled(loadThermalPrinterOptionEnabled());
  }, [appLang, bill]);

  useEffect(() => {
    return subscribeThermalPrinter((conn) => {
      setPrinterConn(conn);
    });
  }, []);

  useBackHandler(Boolean(bill), BACK_PRIORITY.DIALOG, onClose);

  useEffect(() => {
    if (!bill) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const isEnterKey = e.key === 'Enter' || e.code === 'NumpadEnter';
      if (!isEnterKey) return;
      if (isInteractiveControlForEnter(e.target)) return;
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (
        Date.now() - openedAtRef.current < 400 ||
        wasEnterActionRecent(450)
      ) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      markEnterActionHandled();
      onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [bill]);

  useEffect(() => {
    if (!bill) {
      setImageData(null);
      return;
    }
    let active = true;
    setImageData(null);
    generateBillReceiptImage({ ...bill, lang: receiptLang, paperSize })
      .then((res) => {
        if (active) setImageData(res);
      })
      .catch(() => {
        // ignore canvas generation error
      });
    return () => {
      active = false;
    };
  }, [bill, receiptLang, paperSize]);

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

  const validItems =
    bill.items?.filter((it) => (it.name || '').trim().length > 0 || it.total > 0) || [];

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

  const handleSelectPaperSize = (next: ReceiptPaperSize) => {
    setPaperSize(next);
    savePaperSizePreference(next);
  };

  const handleShareImage = async () => {
    if (!imageData) return;
    setFeedback('');
    setPrinterError('');
    const filename = `${bill.receiptNo || 'bill'}-${bill.date}.png`;
    const outcome = await shareOrDownloadImage(imageData.blob, filename, displayShopName);
    if (outcome === 'shared') setFeedback(tb.feedbackShared);
    else if (outcome === 'downloaded') setFeedback(tb.feedbackDownloaded);
  };

  const handlePrintOrPdf = async () => {
    setFeedback('');
    setPrinterError('');
    if (supportsPrint()) {
      await ensureUrduFontsLoaded(receiptLang);
      applyDynamicPrintPageStyle(paperSize);
      document.body.classList.add('printing-receipt');
      const cleanup = () => {
        document.body.classList.remove('printing-receipt');
        removeDynamicPrintPageStyle();
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.print();
      window.setTimeout(cleanup, 1800);
    } else {
      setFeedback(tb.printFallbackToImage);
      void handleShareImage();
    }
  };

  const handleConnectBluetooth = async () => {
    setFeedback('');
    setPrinterError('');
    setIsConnectingPrinter(true);
    try {
      const res = await connectBluetoothThermalPrinter('Bluetooth Printer');
      if (res.status === 'unsupported') setPrinterError(tb.printerUnsupportedFallback);
      else if (res.status === 'no_writable_service') setPrinterError(tb.printerNoWritableService);
      else if (res.status === 'failed') setPrinterError(tb.printerConnectFailed);
    } finally {
      setIsConnectingPrinter(false);
    }
  };

  const handleConnectSerial = async () => {
    setFeedback('');
    setPrinterError('');
    setIsConnectingPrinter(true);
    try {
      const res = await connectSerialThermalPrinter('USB Thermal Printer');
      if (res.status === 'unsupported') setPrinterError(tb.printerUnsupportedFallback);
      else if (res.status === 'failed') setPrinterError(tb.printerConnectFailed);
    } finally {
      setIsConnectingPrinter(false);
    }
  };

  const handleDisconnectPrinter = async () => {
    setFeedback('');
    setPrinterError('');
    await disconnectThermalPrinter();
  };

  const handlePrintThermalDirect = async () => {
    setFeedback('');
    setPrinterError('');
    setIsThermalPrinting(true);
    try {
      await ensureUrduFontsLoaded(receiptLang);
      const targetPaper: '80mm' | '58mm' = paperSize === '58mm' ? '58mm' : '80mm';
      const canvas = renderThermalReceiptCanvas({ ...bill, lang: receiptLang }, targetPaper);
      const outcome = await printCanvasToThermalPrinter(canvas);
      if (outcome === 'printed') {
        setFeedback(tb.printerPrintSuccess);
      } else {
        setPrinterError(tb.printerPrintFailed);
      }
    } catch {
      setPrinterError(tb.printerPrintFailed);
    } finally {
      setIsThermalPrinting(false);
    }
  };

  const isThermalPreview = paperSize === '80mm' || paperSize === '58mm';
  const printPaperClass =
    paperSize === '58mm'
      ? 'print-paper-58mm'
      : paperSize === '80mm'
        ? 'print-paper-80mm'
        : 'print-paper-a4';

  const paperOptions: Array<{ id: ReceiptPaperSize; label: string }> = [
    { id: 'a4', label: tb.paperA4 },
    { id: '80mm', label: tb.paper80mm },
    { id: '58mm', label: tb.paper58mm },
  ];

  const docBadgeText = bill.isSale ? trb.invoiceBadgeSale : trb.invoiceBadgePayment;

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          className="w-full sm:max-w-lg max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden outline-none"
        >
          <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto mt-3 sm:hidden shrink-0" />

          {/* Modal Header */}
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
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Paper / Printer Size & Receipt Language */}
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#4A5D56]">{tb.paperSizeLabel}</p>
                <div className="grid grid-cols-3 gap-2">
                  {paperOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPaperSize(opt.id)}
                      className={`min-h-[38px] px-2 rounded-xl border text-xs font-bold transition text-center leading-tight ${
                        paperSize === opt.id
                          ? 'bg-[#0B6B4F] text-white border-[#0B6B4F]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#4A5D56]">{tb.receiptLangLabel}</p>
                <div className="grid grid-cols-4 gap-1.5" dir="ltr">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setReceiptLang(opt.code)}
                      lang={opt.code === 'ps' ? 'ps' : opt.code === 'ur' ? 'ur' : 'en'}
                      style={
                        opt.code === 'ps'
                          ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                          : undefined
                      }
                      className={`min-h-[36px] px-1 rounded-xl border text-[11px] sm:text-xs font-bold transition whitespace-nowrap ${
                        receiptLang === opt.code
                          ? 'bg-[#0F1F1A] text-white border-[#0F1F1A]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F7F9F8]'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Structured Invoice / Thermal Receipt Document Card */}
            <div className="rounded-2xl bg-[#EEF2F0] p-2.5 sm:p-3 border border-[#DDE5E1]">
              <div
                dir={receiptDir}
                lang={receiptLang === 'ps' ? 'ps' : receiptLang === 'ur' ? 'ur' : 'en'}
                style={
                  receiptLang === 'ps'
                    ? { fontFamily: "'Noto Naskh Arabic', system-ui, sans-serif" }
                    : undefined
                }
                className={`mx-auto bg-white text-[#0F1F1A] transition-all ${
                  paperSize === '58mm'
                    ? 'max-w-[235px] border border-dashed border-[#64748B] px-3 py-3 text-[11px] shadow-sm'
                    : paperSize === '80mm'
                      ? 'max-w-[320px] border border-dashed border-[#64748B] px-4 py-3.5 text-xs shadow-sm'
                      : 'w-full rounded-xl border border-[#CBD5E1] p-4 text-sm shadow-sm'
                }`}
              >
                {/* Business Header */}
                <div
                  className={`pb-2.5 mb-2.5 text-center ${
                    isThermalPreview
                      ? 'border-b border-dashed border-[#0F1F1A]'
                      : 'border-b-2 border-[#0B6B4F]'
                  }`}
                >
                  {!isThermalPreview && (
                    <div className="flex justify-center mb-1.5">
                      <Logo size={36} label={displayShopName} />
                    </div>
                  )}
                  <p
                    className={`font-extrabold text-[#0F1F1A] break-words ${
                      paperSize === '58mm'
                        ? 'text-sm'
                        : paperSize === '80mm'
                          ? 'text-base'
                          : 'text-lg'
                    }`}
                  >
                    <bdi className="bidi-plain">{displayShopName}</bdi>
                  </p>
                  {bill.shopPhone && (
                    <p
                      className="text-[11px] font-semibold font-num text-[#334155] mt-0.5"
                      dir="ltr"
                    >
                      {bill.shopPhone}
                    </p>
                  )}
                  {bill.shopAddress && (
                    <p className="text-[11px] text-[#4A5D56] break-words mt-0.5">
                      <bdi className="bidi-plain">{bill.shopAddress}</bdi>
                    </p>
                  )}
                  <div className="mt-2">
                    <span
                      className={`inline-block font-bold tracking-wide px-2.5 py-0.5 rounded ${
                        isThermalPreview
                          ? 'bg-[#0F1F1A] text-white text-[10px]'
                          : bill.isSale
                            ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-[11px]'
                            : 'bg-[#ECFDF5] text-[#0B6B4F] border border-[#A7F3D0] text-[11px]'
                      }`}
                    >
                      {docBadgeText}
                    </span>
                  </div>
                </div>

                {/* Receipt Metadata & Customer Details */}
                <div
                  className={`space-y-1 pb-2.5 mb-2.5 ${
                    isThermalPreview
                      ? 'border-b border-dashed border-[#64748B]'
                      : 'border-b border-[#EBF0EE]'
                  }`}
                >
                  {bill.receiptNo && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A5D56] shrink-0">
                        {tr.canvasReceipt.receiptNo('').replace(/[:：]\s*$/, '')}
                      </span>
                      <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                        {bill.receiptNo}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#4A5D56] shrink-0">
                      {tr.canvasReceipt.date('').replace(/[:：]\s*$/, '')}
                    </span>
                    <span className="font-semibold text-[#0F1F1A]">
                      {formatDate(bill.date, receiptLang)}
                    </span>
                  </div>
                  {bill.method && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A5D56] shrink-0">{tr.canvasReceipt.method}</span>
                      <span className="font-semibold text-[#0F1F1A]">
                        {tr.paymentMethods[bill.method]}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[#4A5D56] shrink-0">
                      {tr.canvasReceipt.customerName}
                    </span>
                    <span className="font-bold text-[#0F1F1A] text-end min-w-0 break-words">
                      <bdi className="bidi-plain">{bill.customerName}</bdi>
                    </span>
                  </div>
                  {bill.customerPhone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A5D56] shrink-0">{tr.canvasReceipt.phone}</span>
                      <span className="font-semibold font-num text-[#0F1F1A]" dir="ltr">
                        {bill.customerPhone}
                      </span>
                    </div>
                  )}
                </div>

                {/* Cash Sale Info */}
                {bill.isCashSale && (
                  <p
                    className={`font-semibold pb-2 mb-2 text-center ${
                      isThermalPreview
                        ? 'text-[#0F1F1A] border-b border-dashed border-[#64748B]'
                        : 'text-xs text-[#0B6B4F] border-b border-[#EBF0EE]'
                    }`}
                  >
                    {trb.cashSaleNoBalanceChange}
                  </p>
                )}

                {/* Itemized Breakdown */}
                {validItems.length > 0 && (
                  <div
                    className={`pb-2.5 mb-2.5 ${
                      isThermalPreview
                        ? 'border-b border-dashed border-[#64748B]'
                        : 'border-b border-[#EBF0EE]'
                    }`}
                  >
                    {paperSize === '58mm' ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between font-bold text-[#334155]">
                          <span>{trb.colItem}</span>
                          <span>{trb.colTotal}</span>
                        </div>
                        {validItems.map((it) => (
                          <div key={it.id} className="space-y-0.5">
                            <p className="font-bold text-[#0F1F1A] break-words">
                              <bdi className="bidi-plain">{(it.name || '').trim() || 'Item'}</bdi>
                            </p>
                            <div className="flex items-center justify-between font-num text-[#334155]" dir="ltr">
                              <span>
                                {formatDecimalNumber(it.qty)} × {formatExactPKR(it.unitPrice)}
                              </span>
                              <span className="font-bold text-[#0F1F1A]">
                                {formatExactPKR(it.total)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="border-b border-[#DDE5E1] text-[#4A5D56] text-[11px]">
                            <th className="py-1 text-start font-bold">{trb.colItem}</th>
                            <th className="py-1 text-center font-bold">{trb.colQtyRate}</th>
                            <th className="py-1 text-end font-bold">{trb.colTotal}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {validItems.map((it) => (
                            <tr key={it.id} className="border-b border-[#F1F5F3] last:border-b-0">
                              <td className="py-1.5 pe-1.5 font-semibold text-[#0F1F1A] break-words">
                                <bdi className="bidi-plain">{(it.name || '').trim() || 'Item'}</bdi>
                              </td>
                              <td
                                className="py-1.5 px-1 text-center font-num text-[#4A5D56] whitespace-nowrap"
                                dir="ltr"
                              >
                                {formatDecimalNumber(it.qty)} × {formatExactPKR(it.unitPrice)}
                              </td>
                              <td
                                className="py-1.5 ps-1.5 text-end font-num font-bold text-[#0F1F1A] whitespace-nowrap"
                                dir="ltr"
                              >
                                {formatExactPKR(it.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {/* Note */}
                {bill.itemNote && (
                  <div
                    className={`flex items-start justify-between gap-2 pb-2 mb-2 ${
                      isThermalPreview
                        ? 'border-b border-dashed border-[#64748B]'
                        : 'border-b border-[#EBF0EE]'
                    }`}
                  >
                    <span className="text-[#4A5D56] shrink-0">{trb.itemNoteLabel}</span>
                    <span className="font-semibold text-[#0F1F1A] text-end break-words min-w-0">
                      <bdi className="bidi-plain">{bill.itemNote}</bdi>
                    </span>
                  </div>
                )}

                {/* Financial Totals */}
                <div className="space-y-1.5">
                  {showPrev && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A5D56]">{trb.previousBalance}</span>
                      <span className="font-semibold font-num text-[#0F1F1A]" dir="ltr">
                        {formatPKR(bill.previousBalance)}
                      </span>
                    </div>
                  )}
                  {bill.thisSale !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A5D56]">{trb.thisSale}</span>
                      <span
                        className={`font-bold font-num ${
                          isThermalPreview ? 'text-[#0F1F1A]' : 'text-[#B91C1C]'
                        }`}
                        dir="ltr"
                      >
                        {formatExactPKR(bill.thisSale)}
                      </span>
                    </div>
                  )}
                  {bill.paymentReceived !== undefined && bill.paymentReceived > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A5D56]">{trb.paymentReceived}</span>
                      <span
                        className={`font-bold font-num ${
                          isThermalPreview ? 'text-[#0F1F1A]' : 'text-[#0B6B4F]'
                        }`}
                        dir="ltr"
                      >
                        {formatPKR(bill.paymentReceived)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`mt-2 pt-2 flex items-center justify-between gap-2 ${
                      isThermalPreview
                        ? 'border-t-2 border-b-2 border-[#0F1F1A] py-1.5'
                        : 'border-t-2 border-[#DDE5E1]'
                    }`}
                  >
                    <span className="font-extrabold text-[#0F1F1A]">
                      {isCredit ? trb.customerCredit : trb.totalDueNow}
                    </span>
                    <span
                      className={`font-extrabold font-num ${
                        paperSize === '58mm' ? 'text-sm' : 'text-base'
                      } ${
                        isThermalPreview
                          ? 'text-[#0F1F1A]'
                          : bill.totalDueNow > 0
                            ? 'text-[#B91C1C]'
                            : 'text-[#0B6B4F]'
                      }`}
                      dir="ltr"
                    >
                      {formatPKR(Math.abs(bill.totalDueNow))}
                    </span>
                  </div>
                </div>

                {/* Installment Plan Summary */}
                {bill.totalDueNow > 0 &&
                  ((bill.activePlans && bill.activePlans.length > 0) ||
                    (bill.monthlyInstallment && bill.monthlyInstallment > 0) ||
                    bill.nextDueDate) && (
                    <div
                      className={`mt-2.5 pt-2 space-y-1.5 ${
                        isThermalPreview
                          ? 'border-t border-dashed border-[#64748B]'
                          : 'border-t border-[#EBF0EE] rounded-lg bg-[#F7F9F8] p-2.5 text-xs'
                      }`}
                    >
                      {bill.activePlans && bill.activePlans.length > 0 ? (
                        <>
                          {bill.activePlans.length > 1 && (
                            <p className="font-bold text-[#4A5D56]">
                              {tr.ledger.activePlansHeading(bill.activePlans.length)}
                            </p>
                          )}
                          {bill.activePlans.map((p) => {
                            const title = p.isSavedPlan
                              ? tr.ledger.savedPlanLabel
                              : p.isUdhaar
                                ? p.label
                                  ? `${tr.ledger.udhaarLabel} — ${p.label}`
                                  : tr.ledger.udhaarLabel
                                : p.label ||
                                  (p.saleDate
                                    ? formatDate(p.saleDate, receiptLang)
                                    : trb.monthlyInstallmentLabel);
                            return (
                              <div
                                key={p.id}
                                className={`space-y-0.5 ${
                                  bill.activePlans!.length > 1
                                    ? 'pt-1.5 border-t border-dashed border-[#CBD5E1] first:pt-0 first:border-t-0'
                                    : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#0F1F1A] truncate">
                                    <bdi className="bidi-plain">{title}</bdi>
                                  </span>
                                  <span className="font-bold font-num text-[#0F1F1A] shrink-0" dir="ltr">
                                    {formatPKR(p.remainingAmount)}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] text-[#4A5D56]">
                                  {p.isUdhaar ? (
                                    <span>{tr.ledger.udhaarSingleLabel}</span>
                                  ) : (
                                    <span>
                                      <span className="font-num" dir="ltr">
                                        {formatPKR(p.monthlyAmount)}
                                      </span>
                                      {' · '}
                                      {tr.ledger.planMonthsLeft(p.monthsLeft)}
                                    </span>
                                  )}
                                  {p.nextFutureDueDate && (
                                    <span>
                                      {trb.nextDueDateLabel}:{' '}
                                      <strong className="text-[#0F1F1A]">
                                        {formatDate(p.nextFutureDueDate, receiptLang)}
                                      </strong>
                                    </span>
                                  )}
                                </div>
                                {p.overdueAmount > 0 && p.overdueSinceDate && (
                                  <p className="text-[11px] font-bold text-[#B91C1C]">
                                    {tr.ledger.overdueSinceLine(
                                      formatPKR(p.overdueAmount),
                                      formatDate(p.overdueSinceDate, receiptLang)
                                    )}
                                  </p>
                                )}
                                {p.dueTodayAmount > 0 && (
                                  <p className="text-[11px] font-bold text-[#B45309]">
                                    {tr.ledger.dueTodayAmountLine(formatPKR(p.dueTodayAmount))}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </>
                      ) : (
                        <>
                          {bill.monthlyInstallment && bill.monthlyInstallment > 0 && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#4A5D56]">{trb.monthlyInstallmentLabel}</span>
                              <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                                {formatPKR(bill.monthlyInstallment)}
                              </span>
                            </div>
                          )}
                          {remainingMonthsCountText && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#4A5D56]">{trb.remainingMonthsLabel}</span>
                              <span className="font-bold text-[#0F1F1A]">
                                {remainingMonthsCountText}
                              </span>
                            </div>
                          )}
                          {remainingMonthsBreakdownText && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#4A5D56]">{tr.canvasReceipt.installmentPlan}</span>
                              <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                                {remainingMonthsBreakdownText}
                              </span>
                            </div>
                          )}
                          {bill.nextDueDate && bill.nextDueDate > getTodayISO() && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#4A5D56]">{trb.nextDueDateLabel}</span>
                              <span className="font-bold text-[#0F1F1A]">
                                {formatDate(bill.nextDueDate, receiptLang)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                {/* Receipt Footer */}
                <p className="text-center text-[10px] text-[#64748B] pt-2.5 mt-2.5 border-t border-dashed border-[#CBD5E1]">
                  {tr.canvasReceipt.footer}
                </p>
              </div>
            </div>

            {/* Thermal Printer Connection & Fallback Section — shown only when connected or enabled in Settings */}
            {(printerConn !== null || thermalOptionEnabled) && (
              <div className="rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F1F1A] flex items-center gap-1.5">
                    <Printer className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                    <span>{tb.thermalPrinterTitle}</span>
                  </span>
                  {printerConn && (
                    <span className="text-[11px] font-bold text-[#0B6B4F] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-2 py-0.5 truncate max-w-[180px]">
                      {tb.printerConnectedStatus(printerConn.name)}
                    </span>
                  )}
                </div>

                {printerConn ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isThermalPrinting}
                      onClick={() => {
                        void handlePrintThermalDirect();
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0B6B4F] text-white text-xs font-bold hover:bg-[#08543D] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <Printer className="w-4 h-4 shrink-0" />
                      <span>
                        {isThermalPrinting ? tb.printingThermalBtn : tb.printThermalBtn}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleDisconnectPrinter();
                      }}
                      className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-[#334155] text-xs font-bold hover:bg-[#F1F5F3]"
                    >
                      {tb.disconnectPrinterBtn}
                    </button>
                  </div>
                ) : thermalCaps.anyDirectPrinter ? (
                  <div className="flex flex-wrap gap-2">
                    {thermalCaps.bluetooth && (
                      <button
                        type="button"
                        disabled={isConnectingPrinter}
                        onClick={() => {
                          void handleConnectBluetooth();
                        }}
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] text-xs font-bold hover:bg-[#EEF2F0] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        <Bluetooth className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                        <span>{tb.connectBluetoothBtn}</span>
                      </button>
                    )}
                    {thermalCaps.serial && (
                      <button
                        type="button"
                        disabled={isConnectingPrinter}
                        onClick={() => {
                          void handleConnectSerial();
                        }}
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] text-xs font-bold hover:bg-[#EEF2F0] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        <Usb className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                        <span>{tb.connectUsbBtn}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#4A5D56] leading-relaxed">
                    {tb.printerUnsupportedFallback}
                  </p>
                )}

                {printerError && (
                  <p className="text-xs font-semibold text-[#B91C1C] leading-snug">
                    {printerError}
                  </p>
                )}
              </div>
            )}

            {feedback && (
              <p className="text-xs font-semibold text-[#0B6B4F] text-center">{feedback}</p>
            )}
          </div>

          {/* Fixed Bottom Share & Print Footer — ALWAYS visible without scrolling */}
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
                  void handlePrintOrPdf();
                }}
                className="min-h-[48px] px-1.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] font-bold text-xs sm:text-sm hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1 text-center leading-tight"
              >
                <Printer className="w-4 h-4 text-[#0B6B4F] shrink-0" />
                <span className="break-words">{tb.printPdfShort}</span>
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
            <button
              type="button"
              onClick={onClose}
              className="mt-2.5 w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#F1F5F3] hover:bg-[#E2E8F0] border border-[#CBD5E1] text-[#0F1F1A] font-bold text-sm sm:text-base transition inline-flex items-center justify-center"
            >
              {tb.doneBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Print / Save-as-PDF Receipt Layout (adapts cleanly to A4, 80mm, or 58mm) */}
      <div
        dir={receiptDir}
        className={`hidden print-only print-receipt-only bg-white text-[#0F1F1A] ${printPaperClass}`}
      >
        <div
          className={`pb-3 mb-3 text-center space-y-1 ${
            isThermalPreview
              ? 'border-b border-dashed border-black'
              : 'border-b-2 border-[#0B6B4F]'
          }`}
        >
          {!isThermalPreview && (
            <div className="flex justify-center mb-1.5">
              <Logo size={42} label={displayShopName} />
            </div>
          )}
          <h1 className={isThermalPreview ? 'text-base font-bold' : 'text-2xl font-bold'}>
            <bdi className="bidi-plain">{displayShopName}</bdi>
          </h1>
          {bill.shopPhone && (
            <p className={isThermalPreview ? 'text-[11px] font-num' : 'text-sm font-num'} dir="ltr">
              {bill.shopPhone}
            </p>
          )}
          {bill.shopAddress && (
            <p className={isThermalPreview ? 'text-[10px]' : 'text-sm text-[#4A5D56]'}>
              <bdi className="bidi-plain">{bill.shopAddress}</bdi>
            </p>
          )}
          <p
            className={`font-bold pt-1 ${
              isThermalPreview ? 'text-[11px] uppercase' : 'text-xs text-[#0B6B4F]'
            }`}
          >
            {docBadgeText}
          </p>
        </div>

        <div
          className={`space-y-1 pb-2 mb-2 ${
            isThermalPreview
              ? 'border-b border-dashed border-black text-[11px]'
              : 'border-b border-[#CBD5E1] text-xs text-[#334155]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span>{tr.canvasReceipt.date(formatDate(bill.date, receiptLang))}</span>
            {bill.receiptNo && (
              <span className="font-num font-bold" dir="ltr">
                {bill.receiptNo}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>{tr.canvasReceipt.customerName}</span>
            <strong className="text-end">
              <bdi className="bidi-plain">{bill.customerName}</bdi>
            </strong>
          </div>
          {bill.customerPhone && (
            <div className="flex items-center justify-between gap-2">
              <span>{tr.canvasReceipt.phone}</span>
              <span className="font-num" dir="ltr">
                {bill.customerPhone}
              </span>
            </div>
          )}
          {bill.method && (
            <div className="flex items-center justify-between gap-2">
              <span>{tr.canvasReceipt.method}</span>
              <span>{tr.paymentMethods[bill.method]}</span>
            </div>
          )}
        </div>

        {validItems.length > 0 && (
          <div
            className={`pb-2 mb-2 ${
              isThermalPreview
                ? 'border-b border-dashed border-black'
                : 'border-b border-[#CBD5E1]'
            }`}
          >
            {paperSize === '58mm' ? (
              <div className="space-y-1 text-[10px]">
                <div className="flex justify-between font-bold">
                  <span>{trb.colItem}</span>
                  <span>{trb.colTotal}</span>
                </div>
                {validItems.map((it) => (
                  <div key={it.id} className="space-y-0.5">
                    <p className="font-bold break-words">
                      <bdi className="bidi-plain">{(it.name || '').trim() || 'Item'}</bdi>
                    </p>
                    <div className="flex justify-between font-num" dir="ltr">
                      <span>
                        {formatDecimalNumber(it.qty)} × {formatExactPKR(it.unitPrice)}
                      </span>
                      <strong>{formatExactPKR(it.total)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <table className={`w-full border-collapse ${isThermalPreview ? 'text-[11px]' : 'text-sm'}`}>
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-[#4A5D56]">
                    <th className="py-1 text-start font-bold">{trb.colItem}</th>
                    <th className="py-1 text-center font-bold">{trb.colQtyRate}</th>
                    <th className="py-1 text-end font-bold">{trb.colTotal}</th>
                  </tr>
                </thead>
                <tbody>
                  {validItems.map((it) => (
                    <tr key={it.id} className="border-b border-[#EBF0EE] last:border-b-0">
                      <td className="py-1 pe-1.5 font-semibold break-words">
                        <bdi className="bidi-plain">{(it.name || '').trim() || 'Item'}</bdi>
                      </td>
                      <td className="py-1 px-1 text-center font-num whitespace-nowrap" dir="ltr">
                        {formatDecimalNumber(it.qty)} × {formatExactPKR(it.unitPrice)}
                      </td>
                      <td className="py-1 ps-1.5 text-end font-num font-bold whitespace-nowrap" dir="ltr">
                        {formatExactPKR(it.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {bill.itemNote && (
          <div
            className={`flex justify-between gap-2 pb-2 mb-2 ${
              isThermalPreview
                ? 'border-b border-dashed border-black text-[11px]'
                : 'border-b border-[#EBF0EE] text-sm'
            }`}
          >
            <span>{tr.canvasReceipt.itemNote}</span>
            <span className="font-semibold text-end break-words">
              <bdi className="bidi-plain">{bill.itemNote}</bdi>
            </span>
          </div>
        )}

        <div className={isThermalPreview ? 'space-y-1 text-[11px]' : 'space-y-2 text-sm'}>
          {showPrev && (
            <div className="flex justify-between gap-2">
              <span>{trb.previousBalance}</span>
              <span className="font-num font-semibold" dir="ltr">
                {formatPKR(bill.previousBalance)}
              </span>
            </div>
          )}
          {bill.thisSale !== undefined && (
            <div className="flex justify-between gap-2">
              <span>{trb.thisSale}</span>
              <span className="font-num font-bold" dir="ltr">
                {formatExactPKR(bill.thisSale)}
              </span>
            </div>
          )}
          {bill.paymentReceived !== undefined && bill.paymentReceived > 0 && (
            <div className="flex justify-between gap-2">
              <span>{trb.paymentReceived}</span>
              <span className="font-num font-bold" dir="ltr">
                {formatPKR(bill.paymentReceived)}
              </span>
            </div>
          )}

          <div
            className={`flex justify-between gap-2 pt-2 border-t-2 border-black font-bold ${
              isThermalPreview ? 'text-xs' : 'text-base'
            }`}
          >
            <span>{isCredit ? trb.customerCredit : trb.totalDueNow}</span>
            <span className="font-num" dir="ltr">
              {formatPKR(Math.abs(bill.totalDueNow))}
            </span>
          </div>

          {bill.totalDueNow > 0 &&
            ((bill.activePlans && bill.activePlans.length > 0) ||
              (bill.monthlyInstallment && bill.monthlyInstallment > 0) ||
              bill.nextDueDate) && (
              <div
                className={`pt-2 space-y-1.5 ${
                  isThermalPreview
                    ? 'border-t border-dashed border-black text-[10px]'
                    : 'border-t border-[#EBF0EE] text-xs'
                }`}
              >
                {bill.activePlans && bill.activePlans.length > 0 ? (
                  <>
                    {bill.activePlans.length > 1 && (
                      <div className="font-bold">
                        {tr.ledger.activePlansHeading(bill.activePlans.length)}
                      </div>
                    )}
                    {bill.activePlans.map((p) => {
                      const title = p.isSavedPlan
                        ? tr.ledger.savedPlanLabel
                        : p.isUdhaar
                          ? p.label
                            ? `${tr.ledger.udhaarLabel} — ${p.label}`
                            : tr.ledger.udhaarLabel
                          : p.label ||
                            (p.saleDate
                              ? formatDate(p.saleDate, receiptLang)
                              : trb.monthlyInstallmentLabel);
                      return (
                        <div
                          key={p.id}
                          className={`space-y-0.5 ${
                            bill.activePlans!.length > 1
                              ? 'pt-1 border-t border-dashed border-[#94A3B8] first:pt-0 first:border-t-0'
                              : ''
                          }`}
                        >
                          <div className="flex justify-between gap-2">
                            <strong className="truncate">
                              <bdi className="bidi-plain">{title}</bdi>
                            </strong>
                            <strong className="font-num shrink-0" dir="ltr">
                              {formatPKR(p.remainingAmount)}
                            </strong>
                          </div>
                          <div className="flex justify-between gap-2">
                            {p.isUdhaar ? (
                              <span>{tr.ledger.udhaarSingleLabel}</span>
                            ) : (
                              <span>
                                <span className="font-num" dir="ltr">
                                  {formatPKR(p.monthlyAmount)}
                                </span>
                                {' · '}
                                {tr.ledger.planMonthsLeft(p.monthsLeft)}
                              </span>
                            )}
                            {p.nextFutureDueDate && (
                              <span>
                                {trb.nextDueDateLabel}:{' '}
                                <strong>{formatDate(p.nextFutureDueDate, receiptLang)}</strong>
                              </span>
                            )}
                          </div>
                          {p.overdueAmount > 0 && p.overdueSinceDate && (
                            <div className="font-bold">
                              {tr.ledger.overdueSinceLine(
                                formatPKR(p.overdueAmount),
                                formatDate(p.overdueSinceDate, receiptLang)
                              )}
                            </div>
                          )}
                          {p.dueTodayAmount > 0 && (
                            <div className="font-bold">
                              {tr.ledger.dueTodayAmountLine(formatPKR(p.dueTodayAmount))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {bill.monthlyInstallment && bill.monthlyInstallment > 0 && (
                      <div className="flex justify-between gap-2">
                        <span>{trb.monthlyInstallmentLabel}</span>
                        <strong className="font-num" dir="ltr">
                          {formatPKR(bill.monthlyInstallment)}
                        </strong>
                      </div>
                    )}
                    {remainingMonthsCountText && (
                      <div className="flex justify-between gap-2">
                        <span>{trb.remainingMonthsLabel}</span>
                        <strong>{remainingMonthsCountText}</strong>
                      </div>
                    )}
                    {remainingMonthsBreakdownText && (
                      <div className="flex justify-between gap-2">
                        <span>{tr.canvasReceipt.installmentPlan}</span>
                        <strong className="font-num" dir="ltr">
                          {remainingMonthsBreakdownText}
                        </strong>
                      </div>
                    )}
                    {bill.nextDueDate && bill.nextDueDate > getTodayISO() && (
                      <div className="flex justify-between gap-2">
                        <span>{trb.nextDueDateLabel}</span>
                        <strong>{formatDate(bill.nextDueDate, receiptLang)}</strong>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
        </div>

        <p
          className={`text-center pt-3 mt-3 border-t border-dashed border-[#94A3B8] ${
            isThermalPreview ? 'text-[10px]' : 'text-xs text-[#64748B]'
          }`}
        >
          {tr.canvasReceipt.footer}
        </p>
      </div>
    </>
  );
};
