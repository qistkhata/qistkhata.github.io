import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
  Phone,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CalcAmountBox } from '../components/CalcAmountBox';
import { ConfirmModal } from '../components/ConfirmModal';
import { DigiCalculatorKeypad, type DigiKeypadKey } from '../components/DigiCalculatorKeypad';
import { EntryDetailsModal } from '../components/EntryDetailsModal';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type {
  Business,
  Language,
  Supplier,
  SupplierEntry,
  SupplierEntryType,
} from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
} from '../utils/calcExpression';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from '../components/DiscardChangesModal';
import {
  type ComputedSupplierEntry,
  buildSmsUrl,
  buildWhatsAppSupplierSummaryMessage,
  buildWhatsAppUrl,
  computeSupplierLedger,
  formatDate,
  formatExactPKR,
  formatItemLine,
  formatItemsSummary,
  formatPKR,
  normalizeDecimal,
  toAsciiDigits,
  useLocalTodayISO,
} from '../utils/formatters';
import { getValidDateBounds, isValidAppDateISO } from '../utils/localDate';
import {
  ensureUrduFontsLoaded,
  generateSupplierStatementImage,
  shareOrDownloadImage,
} from '../utils/receiptGenerator';

interface SupplierLedgerScreenProps {
  lang: Language;
  business: Business;
  supplier: Supplier;
  supplierEntries: SupplierEntry[];
  onBack: () => void;
  onOpenEditSupplier: (supplier: Supplier) => void;
  onOpenEntrySheet: (type: SupplierEntryType) => void;
  onOpenEditPurchase?: (entry: SupplierEntry) => void;
  onUpdateEntry: (entry: SupplierEntry) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onDeleteSupplier: (supplierId: string) => Promise<void>;
  onShowToast: (text: string, isError?: boolean) => void;
}

export const SupplierLedgerScreen: React.FC<SupplierLedgerScreenProps> = ({
  lang,
  business,
  supplier,
  supplierEntries,
  onBack,
  onOpenEditSupplier,
  onOpenEntrySheet,
  onOpenEditPurchase,
  onUpdateEntry,
  onDeleteEntry,
  onDeleteSupplier,
  onShowToast,
}) => {
  const t = getTranslations(lang);
  const ts = t.suppliers;
  const tl = t.ledger;
  const isRtl = getLanguageDir(lang) === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const today = useLocalTodayISO();

  const summary = useMemo(
    () => computeSupplierLedger(supplier, supplierEntries),
    [supplier, supplierEntries]
  );

  const [exportingImage, setExportingImage] = useState(false);
  const [confirmDeleteSupplier, setConfirmDeleteSupplier] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<SupplierEntry | null>(null);
  const [detailsEntry, setDetailsEntry] = useState<ComputedSupplierEntry | null>(null);

  const [editingEntry, setEditingEntry] = useState<SupplierEntry | null>(null);
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [discardEditOpen, setDiscardEditOpen] = useState(false);
  const editReplaceNextRef = useRef(true);
  const editInitialRef = useRef('');

  const latestEntry = summary.entriesDesc[0];
  const lastEntryLine = latestEntry
    ? `${latestEntry.type === 'purchase' ? ts.entryPurchase : ts.entryPayment}: ${formatPKR(latestEntry.amount)} (${formatDate(latestEntry.date, lang)})`
    : undefined;

  const waMessage = useMemo(
    () =>
      buildWhatsAppSupplierSummaryMessage(
        {
          supplierName: supplier.name,
          totalPurchased: summary.totalPurchased,
          totalPaid: summary.totalPaid,
          balance: summary.balance,
          lastEntryLine,
          lastEntryItems: latestEntry?.items,
          shopName: business.name,
          shopPhone: business.phone,
        },
        lang
      ),
    [
      supplier.name,
      summary.totalPurchased,
      summary.totalPaid,
      summary.balance,
      lastEntryLine,
      latestEntry?.items,
      business.name,
      business.phone,
      lang,
    ]
  );

  const waHref = buildWhatsAppUrl(supplier.phone, waMessage);
  const smsHref = buildSmsUrl(supplier.phone, waMessage);
  const cleanTel = toAsciiDigits(supplier.phone || '').replace(/[^\d+]/g, '');

  const handleReportPdf = async () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      await ensureUrduFontsLoaded();
      window.print();
      return;
    }
    await handleShareStatementImage();
  };

  const handleShareStatementImage = async () => {
    setExportingImage(true);
    try {
      const { blob } = await generateSupplierStatementImage({
        lang,
        shopName: business.name,
        shopPhone: business.phone,
        shopAddress: business.address,
        supplier,
        entriesAsc: summary.entriesAsc,
        totalBalance: summary.balance,
      });
      const outcome = await shareOrDownloadImage(
        blob,
        `supplier-${supplier.name.replace(/\s+/g, '-')}-${today}.png`,
        `${business.name} - ${supplier.name}`
      );
      if (outcome === 'shared') onShowToast(tl.feedbackShared);
      else if (outcome === 'downloaded') onShowToast(tl.feedbackDownloaded);
    } finally {
      setExportingImage(false);
    }
  };

  const openEditEntryModal = (entry: SupplierEntry) => {
    if (entry.type === 'purchase' && onOpenEditPurchase) {
      onOpenEditPurchase(entry);
      return;
    }
    editReplaceNextRef.current = true;
    const initAmt = String(normalizeDecimal(entry.amount));
    const initNote = entry.note || '';
    const initDate = entry.date;
    setEditingEntry(entry);
    setEditAmountStr(initAmt);
    setEditNote(initNote);
    setEditDate(initDate);
    setEditError('');
    setDiscardEditOpen(false);
    editInitialRef.current = JSON.stringify([initAmt, initNote, initDate]);
  };

  const isEditDirty =
    Boolean(editingEntry) &&
    JSON.stringify([editAmountStr, editNote, editDate]) !== editInitialRef.current;

  const requestCloseEdit = () => {
    if (savingEdit) return;
    handleBackOrCloseWithDirty(
      isEditDirty,
      () => setDiscardEditOpen(true),
      () => setEditingEntry(null)
    );
  };

  useBackHandler(Boolean(editingEntry), BACK_PRIORITY.DIALOG, requestCloseEdit);

  const handleEditKeypadPress = (key: DigiKeypadKey) => {
    if (editError) setEditError('');
    if (key === 'M+' || key === 'M-') return;
    if (key === '=' || key === 'ENTER') {
      editReplaceNextRef.current = true;
      setEditAmountStr((prev) => {
        if (!prev) return prev;
        const res = evaluateCalcExpression(prev);
        if (!res.valid || res.value === null) return prev;
        return formatEvaluatedFieldValue(res.value, 'decimal');
      });
      return;
    }
    const replaceNow = editReplaceNextRef.current;
    editReplaceNextRef.current = false;
    setEditAmountStr((prev) => applyCalcKeyWithReplace(prev, key, replaceNow).value);
  };

  const handleSaveEditEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const evalRes = evaluateCalcExpression(editAmountStr);
    const nextAmount =
      evalRes.valid && evalRes.value !== null
        ? normalizeDecimal(Math.max(0, evalRes.value))
        : 0;
    if (nextAmount <= 0) {
      setEditError(ts.errAmountRequired);
      return;
    }

    const effectiveDate = editDate || editingEntry.date;
    const dateBounds = getValidDateBounds();
    if (!isValidAppDateISO(effectiveDate)) {
      setEditError(t.backNav.invalidDateRange(dateBounds.minYear, dateBounds.maxYear));
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdateEntry({
        ...editingEntry,
        amount: nextAmount,
        note: editNote.trim() || undefined,
        date: editDate || editingEntry.date,
        updatedAt: new Date().toISOString(),
        deletedAt: editingEntry.deletedAt ?? null,
      });
      setEditingEntry(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const isPayable = summary.balance > 0;
  const isAdvance = summary.balance < 0;

  return (
    <div className="space-y-4 pb-action-bar-safe lg:pb-10">
      {/* Header Card */}
      <div className="no-print rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="min-h-[44px] min-w-[44px] -ms-1 flex items-center justify-center rounded-xl border border-[#DDE5E1] text-[#0F1F1A] hover:bg-[#F7F9F8] shrink-0"
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#0F1F1A] truncate">
                <bdi className="bidi-plain">{supplier.name}</bdi>
              </h1>
              {supplier.phone && (
                <p className="text-xs font-num text-[#4A5D56]" dir="ltr">
                  {supplier.phone}
                </p>
              )}
              {supplier.address && (
                <p className="text-xs text-[#64748B] truncate mt-0.5">
                  <bdi className="bidi-plain">{supplier.address}</bdi>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenEditSupplier(supplier)}
            className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#334155] hover:bg-[#F7F9F8] inline-flex items-center gap-1.5 shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t.edit}</span>
          </button>
        </div>

        {/* Balance + Totals */}
        <div
          className={`rounded-xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
            isPayable
              ? 'bg-[var(--card-payable-bg)] border-[var(--card-payable-border)] text-[var(--card-payable-fg)]'
              : 'bg-[var(--card-collection-bg)] border-[var(--card-collection-border)] text-[var(--card-collection-fg)]'
          }`}
        >
          <div>
            <p className="text-xs font-bold opacity-90">
              {isAdvance ? ts.advanceLabel : ts.totalPayableHeaderLabel}
            </p>
            <p
              className="text-2xl sm:text-3xl font-extrabold font-num mt-0.5"
              dir="ltr"
            >
              {formatPKR(Math.abs(summary.balance))}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-[#4A5D56]">{ts.totalPurchasedLabel}</p>
              <p className="font-bold font-num text-[#0F1F1A] mt-0.5" dir="ltr">
                {formatPKR(summary.totalPurchased)}
              </p>
            </div>
            <div>
              <p className="text-[#4A5D56]">{ts.totalPaidLabel}</p>
              <p className="font-bold font-num text-[#0B6B4F] mt-0.5" dir="ltr">
                {formatPKR(summary.totalPaid)}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons: Report PDF / Image / WhatsApp / Call / SMS */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={handleReportPdf}
            className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
          >
            <FileText className="w-4 h-4 text-[#B45309] shrink-0" />
            <span>{tl.reportPdfBtn}</span>
          </button>

          <button
            type="button"
            disabled={exportingImage}
            onClick={handleShareStatementImage}
            className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1.5 text-center leading-snug disabled:opacity-60"
          >
            <ImageIcon className="w-4 h-4 text-[#0B6B4F] shrink-0" />
            <span>
              {exportingImage ? tl.preparingImage : tl.shareImageBtn}
            </span>
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-[#0B6B4F] text-white text-xs font-bold hover:bg-[#08543D] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{ts.whatsappSummaryBtn}</span>
          </a>

          {cleanTel ? (
            <a
              href={`tel:${cleanTel}`}
              className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
            >
              <Phone className="w-4 h-4 text-[#0B6B4F] shrink-0" />
              <span>{tl.callBtn}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onShowToast(tl.noPhoneForCall, true)}
              className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#DDE5E1] bg-[#F7F9F8] text-xs font-semibold text-[#64748B] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>{tl.callBtn}</span>
            </button>
          )}

          <a
            href={smsHref}
            className="col-span-2 sm:col-span-1 min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F1F1A] hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1.5 text-center leading-snug"
          >
            <Send className="w-4 h-4 text-[#334155] shrink-0" />
            <span>{tl.smsBtn}</span>
          </a>
        </div>
      </div>

      {/* Desktop Action Buttons */}
      <div className="no-print hidden lg:grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenEntrySheet('purchase')}
          className="min-h-[52px] rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-bold text-base flex items-center justify-center gap-2 transition"
        >
          <ArrowUpRight className="w-5 h-5" />
          <span>{ts.recordPurchaseBtn}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenEntrySheet('payment')}
          className="min-h-[52px] rounded-xl bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white font-bold text-base flex items-center justify-center gap-2 transition"
        >
          <ArrowDownLeft className="w-5 h-5" />
          <span>{ts.paySupplierBtn}</span>
        </button>
      </div>

      {/* Entries List */}
      <section className="no-print rounded-2xl bg-white border border-[#DDE5E1] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F1F1A]">
            {ts.entriesHeading(summary.entriesDesc.length)}
          </h2>
          <button
            type="button"
            onClick={() => setConfirmDeleteSupplier(true)}
            className="text-xs font-semibold text-[#B91C1C] hover:underline"
          >
            {ts.deleteSupplierLabel}
          </button>
        </div>

        {summary.entriesDesc.length === 0 ? (
          <div className="py-10 px-6 text-center text-sm font-medium text-[#4A5D56]">
            {ts.noEntries}
          </div>
        ) : (
          <div className="divide-y divide-[#EBF0EE]">
            {summary.entriesDesc.map((entry) => {
              const isPur = entry.type === 'purchase';
              const typeTitle = isPur ? ts.entryPurchase : ts.entryPayment;
              const itemsSummary = formatItemsSummary(
                entry.items,
                t.itemsSheet.moreItemsSuffix
              );
              const hasNote = Boolean(entry.note && entry.note.trim());
              const methodLabel = entry.method ? t.paymentMethods[entry.method] : '';

              return (
                <div
                  key={entry.id}
                  className="px-3.5 sm:px-5 py-3.5 flex items-center justify-between gap-2.5 sm:gap-3 hover:bg-[#F7F9F8] transition"
                >
                  <button
                    type="button"
                    onClick={() => setDetailsEntry(entry)}
                    className="min-w-0 flex-1 text-start"
                  >
                    {/* Line 1: Entry type shown ONCE */}
                    <p className="text-sm font-bold text-[#0F1F1A] leading-snug">
                      {typeTitle}
                    </p>

                    {/* Items summary (first item + "+2 more") */}
                    {itemsSummary && (
                      <p
                        dir="auto"
                        className="bidi-plain text-xs font-semibold text-[#B45309] mt-0.5 leading-snug break-words"
                      >
                        {itemsSummary}
                      </p>
                    )}

                    {/* Line 2: Note and/or payment method (never repeating entry type) */}
                    {(hasNote || methodLabel) && (
                      <p className="bidi-clamp-2 text-xs text-[#334155] mt-0.5 leading-snug">
                        {hasNote && <bdi className="bidi-plain">{entry.note}</bdi>}
                        {hasNote && methodLabel && <span aria-hidden="true"> · </span>}
                        {methodLabel && <span>{methodLabel}</span>}
                      </p>
                    )}

                    {/* Line 3: Date & running balance */}
                    <p className="text-xs text-[#4A5D56] mt-0.5">
                      {formatDate(entry.date, lang)}
                    </p>
                    <p className="text-[11px] font-medium text-[#64748B] mt-0.5">
                      {ts.colBalance}:{' '}
                      <span className="font-num font-semibold text-[#0F1F1A]" dir="ltr">
                        {formatPKR(entry.runningBalance)}
                      </span>
                    </p>
                  </button>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <span
                      className={`text-sm sm:text-base font-bold font-num ${
                        isPur ? 'text-[#B45309]' : 'text-[#0B6B4F]'
                      }`}
                      dir="ltr"
                    >
                      {isPur ? '+' : '-'}
                      {formatExactPKR(entry.amount)}
                    </span>

                    <button
                      type="button"
                      onClick={() => openEditEntryModal(entry)}
                      aria-label={t.edit}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setEntryToDelete(entry)}
                      aria-label={t.delete}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Fixed Bottom Purchase / Payment Buttons on Mobile — Fully opaque at bottom: 0 */}
      <div className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 fixed-bottom-bar bg-white border-t border-[#DDE5E1] px-page-safe pt-2.5 shadow-[0_-2px_10px_rgba(15,31,26,0.06)]">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onOpenEntrySheet('purchase')}
            className="min-h-[52px] px-2.5 py-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] active:scale-[0.98] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-snug transition"
          >
            <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>{ts.recordPurchaseBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenEntrySheet('payment')}
            className="min-h-[52px] px-2.5 py-1.5 rounded-xl bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] active:scale-[0.98] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-snug transition"
          >
            <ArrowDownLeft className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>{ts.paySupplierBtn}</span>
          </button>
        </div>
      </div>

      {/* Edit Supplier Entry Modal (Amount with Built-in Calculator Keypad) */}
      {editingEntry && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <form
            noValidate
            onSubmit={handleSaveEditEntry}
            className="w-full sm:max-w-md max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[#EBF0EE] flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-[#0F1F1A]">{ts.editEntryTitle}</h3>
              <button
                type="button"
                onClick={requestCloseEdit}
                aria-label={t.close}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#4A5D56]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-3">
              <CalcAmountBox
                variant="compact"
                accent={editingEntry.type === 'purchase' ? 'red' : 'green'}
                label={ts.amountLabel}
                rawValue={editAmountStr}
                active={true}
                decimal
                placeholder="0"
                onFocusField={() => {
                  editReplaceNextRef.current = true;
                }}
                onClearField={() => {
                  editReplaceNextRef.current = false;
                  setEditAmountStr('');
                }}
                clearAriaLabel={t.gaveSheet.clearAmountAria}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#4A5D56] mb-1">
                    {tl.editEntryNoteLabel}
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-base"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A5D56] mb-1">
                    {ts.dateLabel}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    min={getValidDateBounds().min}
                    max={getValidDateBounds().max}
                    value={editDate}
                    onChange={(e) => {
                      setEditError('');
                      setEditDate(e.target.value);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-base font-num"
                  />
                </div>
              </div>

              {editError && (
                <p className="text-xs font-bold text-[#B91C1C]" role="alert">
                  {editError}
                </p>
              )}
            </div>

            <div className="shrink-0 bg-white border-t border-[#EBF0EE] px-4 py-2 flex items-center gap-2.5">
              <button
                type="submit"
                disabled={savingEdit}
                className={`flex-1 min-h-[44px] rounded-full text-white font-bold text-sm disabled:opacity-60 ${
                  editingEntry.type === 'purchase'
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {savingEdit ? t.saving : t.save}
              </button>
              <button
                type="button"
                onClick={requestCloseEdit}
                className="min-h-[44px] px-4 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
              >
                {t.cancel}
              </button>
            </div>

            <DigiCalculatorKeypad
              accent={editingEntry.type === 'purchase' ? 'red' : 'green'}
              compact
              desktopCompact
              hideKeypadLabel={t.calculator.hideKeypadBtn}
              showKeypadLabel={t.calculator.showKeypadBtn}
              activeRawValue={editAmountStr}
              onKeyPress={handleEditKeypadPress}
              onRecallMemory={(valStr) => {
                editReplaceNextRef.current = true;
                setEditAmountStr(valStr);
              }}
              backspaceAriaLabel={t.pin.backspaceLabel}
            />
          </form>
        </div>
      )}

      {/* Entry Details Modal */}
      <EntryDetailsModal
        mode="supplier"
        entry={detailsEntry}
        lang={lang}
        onEdit={openEditEntryModal}
        onDelete={(e) => setEntryToDelete(e)}
        onClose={() => setDetailsEntry(null)}
      />

      {/* Confirm Delete Entry */}
      <ConfirmModal
        lang={lang}
        open={Boolean(entryToDelete)}
        title={ts.deleteEntryTitle}
        message={ts.deleteEntryMessage}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        danger
        onConfirm={async () => {
          if (!entryToDelete) return;
          const id = entryToDelete.id;
          setEntryToDelete(null);
          await onDeleteEntry(id);
        }}
        onCancel={() => setEntryToDelete(null)}
      />

      {/* Confirm Delete Supplier */}
      <ConfirmModal
        lang={lang}
        open={confirmDeleteSupplier}
        title={ts.deleteTitle}
        message={ts.deleteMessage(supplier.name)}
        confirmLabel={ts.deleteConfirmBtn}
        cancelLabel={t.cancel}
        danger
        onConfirm={async () => {
          setConfirmDeleteSupplier(false);
          await onDeleteSupplier(supplier.id);
        }}
        onCancel={() => setConfirmDeleteSupplier(false)}
      />

      {/* Printable Supplier Statement PDF */}
      <div className="hidden print-only print-ledger-only p-6 bg-white text-black">
        <div className="flex items-start justify-between border-b-2 border-black pb-4 mb-5">
          <div>
            <h1 className="text-2xl font-bold">
              <bdi className="bidi-plain">{business.name}</bdi>
            </h1>
            <p className="text-sm mt-0.5">{ts.printSubtitle}</p>
            {(business.phone || business.address) && (
              <p className="text-xs text-slate-600 mt-1">
                {[business.phone, business.address].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <div className="text-end text-xs">
            <p>
              {tl.datePrefix} {formatDate(today, lang)}
            </p>
          </div>
        </div>

        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-lg font-bold">
              <bdi className="bidi-plain">{supplier.name}</bdi>
            </p>
            {supplier.phone && (
              <p className="text-xs font-num" dir="ltr">
                {supplier.phone}
              </p>
            )}
            {supplier.address && (
              <p className="text-xs">
                <bdi className="bidi-plain">{supplier.address}</bdi>
              </p>
            )}
          </div>
          <div className="text-end">
            <p className="text-xs">{ts.totalPayableNowLabel}</p>
            <p className="text-xl font-bold font-num" dir="ltr">
              {formatPKR(summary.balance)}
            </p>
          </div>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-800 bg-slate-100">
              <th className="py-2 px-2 text-start">{ts.colDate}</th>
              <th className="py-2 px-2 text-start">{ts.colDetail}</th>
              <th className="py-2 px-2 text-end">{ts.colPurchase}</th>
              <th className="py-2 px-2 text-end">{ts.colPaid}</th>
              <th className="py-2 px-2 text-end">{ts.colBalance}</th>
            </tr>
          </thead>
          <tbody>
            {summary.entriesAsc.map((e) => (
              <tr key={e.id} className="border-b border-slate-200">
                <td className="py-2 px-2">{formatDate(e.date, lang)}</td>
                <td className="py-2 px-2">
                  <div>
                    {e.type === 'purchase' ? ts.entryPurchase : ts.entryPayment}
                    {e.note ? (
                      <>
                        {' · '}
                        <bdi className="bidi-plain">{e.note}</bdi>
                      </>
                    ) : null}
                  </div>
                  {e.items && e.items.length > 0 && (
                    <div className="mt-0.5 space-y-0.5 text-xs text-slate-600">
                      {e.items.map((it) => (
                        <div key={it.id} dir="auto" className="bidi-plain">
                          {formatItemLine(it)}
                        </div>
                      ))}
                    </div>
                  )}
                </td>
                <td className="py-2 px-2 text-end font-num" dir="ltr">
                  {e.type === 'purchase' ? formatPKR(e.amount) : t.noneDash}
                </td>
                <td className="py-2 px-2 text-end font-num" dir="ltr">
                  {e.type === 'payment' ? formatPKR(e.amount) : t.noneDash}
                </td>
                <td className="py-2 px-2 text-end font-bold font-num" dir="ltr">
                  {formatPKR(e.runningBalance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 pt-3 border-t-2 border-black flex items-center justify-between text-base font-bold">
          <span>{ts.totalPayableNowLabel}</span>
          <span className="font-num" dir="ltr">
            {formatPKR(summary.balance)}
          </span>
        </div>
      </div>
      <DiscardChangesModal
        lang={lang}
        open={discardEditOpen}
        onCancel={() => setDiscardEditOpen(false)}
        onDiscard={() => {
          setDiscardEditOpen(false);
          setEditingEntry(null);
        }}
      />
    </div>
  );
};
