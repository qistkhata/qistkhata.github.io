import React from 'react';
import { Edit3, Receipt, Trash2, X } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import {
  type ComputedLedgerEntry,
  type ComputedSupplierEntry,
  formatDate,
  formatDateTime,
  formatExactPKR,
  formatItemLine,
  formatPKR,
} from '../utils/formatters';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

interface CustomerEntryDetailsProps {
  mode: 'customer';
  entry: ComputedLedgerEntry | null;
  customerMonthlyInstallment?: number;
  linkedAdvanceAmount?: number;
  lang: Language;
  onOpenReceipt: (entry: ComputedLedgerEntry) => void;
  onEdit: (entry: ComputedLedgerEntry) => void;
  onDelete: (entry: ComputedLedgerEntry) => void;
  onClose: () => void;
}

interface SupplierEntryDetailsProps {
  mode: 'supplier';
  entry: ComputedSupplierEntry | null;
  lang: Language;
  onEdit: (entry: ComputedSupplierEntry) => void;
  onDelete: (entry: ComputedSupplierEntry) => void;
  onClose: () => void;
}

type EntryDetailsModalProps = CustomerEntryDetailsProps | SupplierEntryDetailsProps;

function formatEntryDateAndTime(
  dateISO: string,
  createdAt: string | undefined,
  lang: Language
): string {
  const datePart = formatDate(dateISO, lang);
  if (!createdAt) return datePart;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return datePart;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  // If the entry date matches createdAt local date, combine seamlessly
  return `${datePart} · ${hh}:${mm}`;
}

export const EntryDetailsModal: React.FC<EntryDetailsModalProps> = (props) => {
  const { entry, lang, onClose } = props;
  useBackHandler(Boolean(entry), BACK_PRIORITY.DIALOG, onClose);
  if (!entry) return null;

  const t = getTranslations(lang);
  const td = t.entryDetails;
  const dir = getLanguageDir(lang);

  const isCustomer = props.mode === 'customer';

  let typeLabel = '';
  let isRed = false;
  if (isCustomer) {
    const ce = props.entry!;
    if (ce.type === 'gave_installment') {
      typeLabel = ce.isUdhaar ? td.typeUdhaarSale : td.typeInstallmentSale;
      isRed = true;
    } else if (ce.type === 'gave_cash') {
      typeLabel = td.typeCashSale;
      isRed = true;
    } else if (ce.isAdvance) {
      typeLabel = td.typeAdvance;
      isRed = false;
    } else {
      typeLabel = td.typePayment;
      isRed = false;
    }
  } else {
    const se = props.entry!;
    if (se.type === 'purchase') {
      typeLabel = td.typePurchase;
      isRed = true;
    } else {
      typeLabel = td.typeSupplierPayment;
      isRed = false;
    }
  }

  const advanceVal = isCustomer
    ? props.linkedAdvanceAmount ?? props.entry!.advanceAmount
    : undefined;
  const monthlyVal = isCustomer
    ? props.entry!.type === 'gave_installment' && !props.entry!.isUdhaar
      ? props.entry!.monthlyInstallmentSnapshot || props.customerMonthlyInstallment
      : undefined
    : undefined;
  const udhaarDueDate =
    isCustomer && props.entry!.isUdhaar && props.entry!.firstDueDate
      ? props.entry!.firstDueDate
      : undefined;
  const costVal = isCustomer ? props.entry!.costPrice : undefined;
  const receiptNo = isCustomer ? props.entry!.receiptNo : undefined;
  const items = entry.items && entry.items.length > 0 ? entry.items : undefined;

  const dateTimeStr = entry.date
    ? formatEntryDateAndTime(entry.date, entry.createdAt, lang)
    : formatDateTime(entry.createdAt, lang);

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-5 pb-safe-modal shadow-2xl space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EBF0EE]">
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold text-[#0F1F1A]">{td.title}</h3>
            <span
              className={`inline-block mt-1 text-xs font-bold px-2.5 py-0.5 rounded-lg ${
                isRed
                  ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                  : 'bg-[#E2F4E8] text-[#1C5E36] border border-[#B4DEC2]'
              }`}
            >
              {typeLabel}
            </span>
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

        {/* Highlight Amount Card */}
        <div
          className={`rounded-2xl p-4 text-center border ${
            isRed
              ? 'bg-[#FEF2F2]/70 border-[#FECACA]'
              : 'bg-[#E2F4E8]/80 border-[#B4DEC2]'
          }`}
        >
          <p className="text-xs font-semibold text-[#4A5D56]">{td.amountLabel}</p>
          <p
            className={`text-3xl font-extrabold font-num mt-1 ${
              isRed ? 'text-[#B91C1C]' : 'text-[#1C5E36]'
            }`}
          >
            {formatExactPKR(entry.amount)}
          </p>
        </div>

        {/* Details Rows */}
        <div className="rounded-2xl border border-[#DDE5E1] bg-[#F7F9F8] p-3.5 space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A5D56] font-medium">{td.typeLabel}</span>
            <span className="font-bold text-[#0F1F1A] text-end">{typeLabel}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A5D56] font-medium">{td.dateTimeLabel}</span>
            <span className="font-semibold text-[#0F1F1A] font-num text-end">
              {dateTimeStr}
            </span>
          </div>

          {receiptNo && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4A5D56] font-medium">{td.receiptNoLabel}</span>
              <span className="font-bold font-num text-[#0F1F1A]" dir="ltr">
                {receiptNo}
              </span>
            </div>
          )}

          {entry.method && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4A5D56] font-medium">{td.methodLabel}</span>
              <span className="font-semibold text-[#0F1F1A]">
                {t.paymentMethods[entry.method]}
              </span>
            </div>
          )}

          {advanceVal !== undefined && advanceVal > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4A5D56] font-medium">{td.advanceLabel}</span>
              <span className="font-bold font-num text-[var(--theme-primary)]">
                {formatPKR(advanceVal)}
              </span>
            </div>
          )}

          {monthlyVal !== undefined && monthlyVal > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4A5D56] font-medium">{td.monthlyLabel}</span>
              <span className="font-bold font-num text-[#0F1F1A]">
                {formatPKR(monthlyVal)}
              </span>
            </div>
          )}

          {udhaarDueDate && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4A5D56] font-medium">{t.ledger.udhaarDueLabel}</span>
              <span className="font-bold text-[#0F1F1A]">
                {formatDate(udhaarDueDate, lang)}
              </span>
            </div>
          )}

          {costVal !== undefined && costVal > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4A5D56] font-medium">{td.costPriceLabel}</span>
              <span className="font-bold font-num text-[#0F1F1A]">
                {formatPKR(costVal)}
              </span>
            </div>
          )}

          {items && items.length > 0 && (
            <div className="pt-2 border-t border-[#DDE5E1] space-y-1.5">
              <p className="text-xs font-bold text-[#4A5D56]">{td.itemsLabel}</p>
              <div className="space-y-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-[#EBF0EE] rounded-lg px-2.5 py-1.5"
                  >
                    <p
                      dir="auto"
                      className="bidi-plain text-xs sm:text-sm font-semibold text-[#0F1F1A]"
                    >
                      {formatItemLine(item)}
                    </p>
                    {!isCustomer &&
                      props.entry?.type === 'purchase' &&
                      !item.stockItemId && (
                        <p className="text-[11px] font-medium text-[#64748B] mt-0.5">
                          {t.itemsSheet.notAddedToStock}
                        </p>
                      )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {entry.note && (
            <div className="pt-2 border-t border-[#DDE5E1] space-y-1">
              <p className="text-xs font-bold text-[#4A5D56]">{td.noteLabel}</p>
              <p
                dir="auto"
                className="bidi-plain text-sm font-medium text-[#0F1F1A] whitespace-pre-wrap break-words"
              >
                {entry.note}
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-[#CBD5E1] flex items-center justify-between gap-2">
            <span className="font-bold text-[#0F1F1A]">{td.balanceAfterLabel}</span>
            <span
              className={`font-extrabold font-num text-base ${
                entry.runningBalance > 0
                  ? 'text-[#B91C1C]'
                  : entry.runningBalance < 0
                    ? 'text-[var(--theme-primary)]'
                    : 'text-[#4A5D56]'
              }`}
            >
              {formatPKR(Math.abs(entry.runningBalance))}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isCustomer && (
            <button
              type="button"
              onClick={() => {
                const target = props.entry!;
                onClose();
                props.onOpenReceipt(target);
              }}
              className="flex-1 min-h-[46px] px-3 rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-1.5"
            >
              <Receipt className="w-4 h-4 shrink-0" />
              <span>{td.receiptBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              if (isCustomer) {
                props.onEdit(props.entry!);
              } else {
                props.onEdit(props.entry!);
              }
            }}
            className="flex-1 min-h-[46px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F1A] text-sm font-bold hover:bg-[#F7F9F8] inline-flex items-center justify-center gap-1.5"
          >
            <Edit3 className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
            <span>
              {isCustomer &&
              props.entry &&
              (props.entry.type === 'gave_cash' ||
                props.entry.type === 'gave_installment')
                ? td.editBillBtn
                : td.editBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (isCustomer) {
                props.onDelete(props.entry!);
              } else {
                props.onDelete(props.entry!);
              }
            }}
            className="min-h-[46px] px-4 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] text-sm font-bold hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{td.deleteBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
