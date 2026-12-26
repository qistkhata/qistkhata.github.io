import React, { useEffect, useState } from 'react';
import { Building2, Check, Plus, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Business, Customer, Language, LedgerEntry } from '../types/models';
import {
  computeCustomerLedger,
  formatPKR,
  generateId,
} from '../utils/formatters';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from './DiscardChangesModal';

interface BusinessSwitcherModalProps {
  open: boolean;
  lang: Language;
  businesses: Business[];
  activeBusinessId: string;
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  onSelectBusiness: (businessId: string) => void;
  onAddBusinessClick: () => void;
  onClose: () => void;
}

export const BusinessSwitcherModal: React.FC<BusinessSwitcherModalProps> = ({
  open,
  lang,
  businesses,
  activeBusinessId,
  customers,
  ledgerEntries,
  onSelectBusiness,
  onAddBusinessClick,
  onClose,
}) => {
  const t = getTranslations(lang);
  const tb = t.business;

  useBackHandler(open, BACK_PRIORITY.DIALOG, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
      >
        <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-[#EBF0EE] flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#0F1F1A]">{tb.switcherTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EBF0EE] px-2 py-2">
          {businesses.map((biz) => {
            const isActive = biz.id === activeBusinessId;
            const bizCustomers = customers.filter((c) => c.businessId === biz.id);
            const bizEntries = ledgerEntries.filter((e) => e.businessId === biz.id);
            const receivable = bizCustomers.reduce(
              (sum, c) => sum + computeCustomerLedger(c, bizEntries).receivable,
              0
            );

            return (
              <button
                key={biz.id}
                type="button"
                onClick={() => {
                  onSelectBusiness(biz.id);
                  onClose();
                }}
                className={`w-full min-h-[64px] px-3.5 py-3 rounded-xl flex items-center justify-between gap-3 text-start transition ${
                  isActive ? 'bg-[var(--theme-primary-soft)]' : 'hover:bg-[#F7F9F8]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-[var(--theme-primary)] text-white'
                        : 'bg-[#F1F5F3] text-[#4A5D56]'
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-bold text-[#0F1F1A] truncate">
                      <bdi className="bidi-plain">{biz.name}</bdi>
                    </p>
                    <p className="text-xs text-[#4A5D56] mt-0.5">
                      {tb.customersCount(bizCustomers.length)}
                      {biz.phone ? ` · ${biz.phone}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-end">
                    <p
                      className={`text-sm font-bold font-num ${
                        receivable > 0 ? 'text-[#B91C1C]' : 'text-[var(--theme-primary)]'
                      }`}
                      dir="ltr"
                    >
                      {formatPKR(receivable)}
                    </p>
                  </div>
                  {isActive && <Check className="w-5 h-5 text-[var(--theme-primary)] shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-4 border-t border-[#EBF0EE] pb-safe-modal">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddBusinessClick();
            }}
            className="w-full min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5 shrink-0" />
            <span>{tb.addNewBusinessBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface BusinessFormModalProps {
  open: boolean;
  lang: Language;
  editingBusiness: Business | null;
  onSave: (business: Business, isNew: boolean) => Promise<void>;
  onClose: () => void;
}

export const BusinessFormModal: React.FC<BusinessFormModalProps> = ({
  open,
  lang,
  editingBusiness,
  onSave,
  onClose,
}) => {
  const t = getTranslations(lang);
  const tb = t.business;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setDiscardOpen(false);
      return;
    }
    setName(editingBusiness?.name || '');
    setPhone(editingBusiness?.phone || '');
    setError('');
    setDiscardOpen(false);
  }, [open, editingBusiness]);

  const initialName = editingBusiness?.name || '';
  const initialPhone = editingBusiness?.phone || '';
  const isDirty = name !== initialName || phone !== initialPhone;

  const requestClose = () => {
    if (saving) return;
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  useBackHandler(open && !discardOpen, BACK_PRIORITY.DIALOG, requestClose);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(tb.errNameRequired);
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const record: Business = editingBusiness
      ? {
          ...editingBusiness,
          name: name.trim(),
          phone: phone.trim(),
          updatedAt: now,
          deletedAt: editingBusiness.deletedAt ?? null,
        }
      : {
          id: generateId('biz'),
          name: name.trim(),
          phone: phone.trim(),
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
    try {
      await onSave(record, !editingBusiness);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-6 pb-safe-modal shadow-xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[#0F1F1A]">
            {editingBusiness ? tb.editBusinessModalTitle : tb.addBusinessModalTitle}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
              {tb.businessNameLabel}
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={tb.businessNamePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
              {tb.phoneLabel}
            </label>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={tb.phonePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>

          {error && (
            <p className="text-sm font-semibold text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-base hover:bg-[var(--theme-primary-dark)] disabled:opacity-60"
            >
              {saving ? t.saving : t.save}
            </button>
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[48px] px-5 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155]"
            >
              {t.cancel}
            </button>
          </div>
        </form>
      </div>
      <DiscardChangesModal
        lang={lang}
        open={discardOpen}
        onCancel={() => setDiscardOpen(false)}
        onDiscard={() => {
          setDiscardOpen(false);
          onClose();
        }}
      />
    </div>
  );
};
