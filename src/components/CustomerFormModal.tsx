import React, { useEffect, useState } from 'react';
import { AlertTriangle, Contact, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Customer, Language } from '../types/models';
import { generateId, normalizeSearchText, toAsciiDigits } from '../utils/formatters';
import { pickDeviceContact, supportsContactPicker } from '../utils/platform';

interface CustomerFormModalProps {
  open: boolean;
  lang: Language;
  businessId: string;
  editingCustomer: Customer | null;
  initialName?: string;
  existingCustomers?: Customer[];
  onOpenExistingCustomer?: (customerId: string) => void;
  onSave: (customer: Customer, isNew: boolean) => Promise<void>;
  onClose: () => void;
}

const EMPTY_FORM = {
  name: '',
  phone: '',
  address: '',
  cnic: '',
  guarantorName: '',
  guarantorPhone: '',
};

function normalizePhoneDigits(phone: string): string {
  return toAsciiDigits(phone || '').replace(/\D/g, '');
}

function phonesMatch(a: string, b: string): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (da.length < 7 || db.length < 7) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  open,
  lang,
  businessId,
  editingCustomer,
  initialName,
  existingCustomers = [],
  onOpenExistingCustomer,
  onSave,
  onClose,
}) => {
  const t = getTranslations(lang);
  const tc = t.customers;
  const canPickContacts = supportsContactPicker();

  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [duplicateMatch, setDuplicateMatch] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCustomer) {
      setForm({
        name: editingCustomer.name,
        phone: editingCustomer.phone,
        address: editingCustomer.address,
        cnic: editingCustomer.cnic,
        guarantorName: editingCustomer.guarantorName,
        guarantorPhone: editingCustomer.guarantorPhone,
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        name: (initialName || '').trim(),
      });
    }
    setError('');
    setDuplicateMatch(null);
  }, [open, editingCustomer, initialName]);

  if (!open) return null;

  const handlePickContact = async () => {
    const picked = await pickDeviceContact();
    if (!picked) return;
    setForm((prev) => ({
      ...prev,
      name: picked.name || prev.name,
      phone: picked.phone || prev.phone,
    }));
    setDuplicateMatch(null);
  };

  const commitSave = async () => {
    setSaving(true);
    const now = new Date().toISOString();
    const record: Customer = editingCustomer
      ? {
          ...editingCustomer,
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          cnic: form.cnic.trim(),
          guarantorName: form.guarantorName.trim(),
          guarantorPhone: form.guarantorPhone.trim(),
          updatedAt: now,
          deletedAt: editingCustomer.deletedAt ?? null,
        }
      : {
          id: generateId('cust'),
          businessId,
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          cnic: form.cnic.trim(),
          guarantorName: form.guarantorName.trim(),
          guarantorPhone: form.guarantorPhone.trim(),
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };

    try {
      await onSave(record, !editingCustomer);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError(tc.errNameRequired);
      return;
    }

    // Soft duplicate check when adding a new customer (by normalized name or phone)
    if (!editingCustomer && existingCustomers.length > 0 && !duplicateMatch) {
      const targetName = normalizeSearchText(form.name);
      const match = existingCustomers.find(
        (c) =>
          (targetName && normalizeSearchText(c.name) === targetName) ||
          phonesMatch(c.phone, form.phone)
      );
      if (match) {
        setDuplicateMatch(match);
        return;
      }
    }

    await commitSave();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-5 sm:p-6 pb-safe-modal shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-[#0F1F1A] min-w-0">
            {editingCustomer ? tc.modalEditTitle : tc.modalAddTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A5D56] hover:bg-[#F1F5F3] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Strictly feature-detected Contact Picker (Android Chrome only; hidden on iOS Safari) */}
        {canPickContacts && !editingCustomer && (
          <button
            type="button"
            onClick={handlePickContact}
            className="mb-4 w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] text-sm font-bold hover:bg-[#D1FAE5] inline-flex items-center justify-center gap-2 transition"
          >
            <Contact className="w-4 h-4 shrink-0" />
            <span>{tc.pickFromContactsBtn}</span>
          </button>
        )}

        {/* Only Name is required — no required attributes, no asterisks, form has noValidate */}
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
              {tc.nameLabel}
            </label>
            <input
              type="text"
              autoFocus
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (error) setError('');
                if (duplicateMatch) setDuplicateMatch(null);
              }}
              placeholder={tc.namePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[#0B6B4F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
                {tc.phoneLabel}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={form.phone}
                onChange={(e) => {
                  setForm({ ...form, phone: e.target.value });
                  if (duplicateMatch) setDuplicateMatch(null);
                }}
                placeholder={tc.phonePlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
                {tc.cnicLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.cnic}
                onChange={(e) => setForm({ ...form, cnic: e.target.value })}
                placeholder={tc.cnicPlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
              {tc.addressLabel}
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder={tc.addressPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[#0B6B4F]"
            />
          </div>

          <div className="pt-2 border-t border-[#EBF0EE] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
                {tc.guarantorNameLabel}
              </label>
              <input
                type="text"
                value={form.guarantorName}
                onChange={(e) => setForm({ ...form, guarantorName: e.target.value })}
                placeholder={tc.guarantorNamePlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
                {tc.guarantorPhoneLabel}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={form.guarantorPhone}
                onChange={(e) => setForm({ ...form, guarantorPhone: e.target.value })}
                placeholder={tc.guarantorPhonePlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
          </div>

          {/* Soft Duplicate Customer Warning */}
          {duplicateMatch && (
            <div
              role="alert"
              className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3.5 space-y-2.5"
            >
              <div className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-[#92400E]">
                <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <span className="min-w-0 break-words">
                  {tc.duplicateWarningMessage(duplicateMatch.name)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenExistingCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = duplicateMatch.id;
                      onClose();
                      onOpenExistingCustomer(targetId);
                    }}
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0B6B4F] text-white text-xs sm:text-sm font-bold hover:bg-[#08543D]"
                  >
                    {tc.duplicateOpenBtn}
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    void commitSave();
                  }}
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D97706] bg-white text-[#92400E] text-xs sm:text-sm font-bold hover:bg-[#FEF3C7] disabled:opacity-60"
                >
                  {tc.duplicateAddAnywayBtn}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="text-sm font-medium text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0B6B4F] text-white font-bold text-base hover:bg-[#08543D] disabled:opacity-60"
            >
              {saving ? t.saving : t.save}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#334155]"
            >
              {t.cancel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
