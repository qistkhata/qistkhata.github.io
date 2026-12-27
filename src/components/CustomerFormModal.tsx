import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Contact, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Customer, Language } from '../types/models';
import { generateId, normalizeSearchText, toAsciiDigits } from '../utils/formatters';
import { isCashCustomerId } from '../utils/cashCustomer';
import { pickDeviceContact, supportsContactPicker } from '../utils/platform';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from './DiscardChangesModal';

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

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const nameFieldWrapRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [duplicateMatch, setDuplicateMatch] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  const scrollFieldIntoView = (el: HTMLElement | null) => {
    if (!el) return;
    const container = dialogRef.current;
    if (!container) {
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      return;
    }
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const margin = 12;
    if (eRect.top < cRect.top + margin) {
      container.scrollTo({
        top: Math.max(0, container.scrollTop + (eRect.top - cRect.top) - margin),
        behavior: 'smooth',
      });
    } else if (eRect.bottom > cRect.bottom - margin) {
      container.scrollTo({
        top: Math.max(0, container.scrollTop + (eRect.bottom - cRect.bottom) + margin),
        behavior: 'smooth',
      });
    }
  };

  useEffect(() => {
    if (!open) {
      setDiscardOpen(false);
      return;
    }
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
    setDiscardOpen(false);
  }, [open, editingCustomer, initialName]);

  const baseForm = editingCustomer
    ? {
        name: editingCustomer.name,
        phone: editingCustomer.phone,
        address: editingCustomer.address,
        cnic: editingCustomer.cnic,
        guarantorName: editingCustomer.guarantorName,
        guarantorPhone: editingCustomer.guarantorPhone,
      }
    : {
        ...EMPTY_FORM,
        name: (initialName || '').trim(),
      };
  const isDirty =
    form.name !== baseForm.name ||
    form.phone !== baseForm.phone ||
    form.address !== baseForm.address ||
    form.cnic !== baseForm.cnic ||
    form.guarantorName !== baseForm.guarantorName ||
    form.guarantorPhone !== baseForm.guarantorPhone;

  const requestClose = () => {
    if (saving) return;
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  useBackHandler(open, BACK_PRIORITY.DIALOG, requestClose);

  // Fit modal backdrop to visualViewport and keep focused input visible when OS keyboard opens
  useEffect(() => {
    if (!open) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const backdropEl = backdropRef.current;

    const ensureFocusedVisible = () => {
      const dialog = dialogRef.current;
      const active = document.activeElement;
      if (dialog && active instanceof HTMLElement && dialog.contains(active) && active.tagName === 'INPUT') {
        const target =
          active.getAttribute('data-field') === 'customer-name'
            ? nameFieldWrapRef.current || active
            : active;
        scrollFieldIntoView(target);
      }
    };

    const applyViewport = () => {
      const el = backdropRef.current;
      if (!vv || !el) return;
      if (vv.height < window.innerHeight - 20) {
        el.style.height = `${Math.round(vv.height)}px`;
        el.style.top = `${Math.round(vv.offsetTop)}px`;
        el.style.bottom = 'auto';
      } else {
        el.style.height = '';
        el.style.top = '';
        el.style.bottom = '';
      }
      ensureFocusedVisible();
    };

    const raf = window.requestAnimationFrame(() => {
      applyViewport();
      ensureFocusedVisible();
    });
    const timer = window.setTimeout(ensureFocusedVisible, 250);

    if (vv) {
      vv.addEventListener('resize', applyViewport);
      vv.addEventListener('scroll', applyViewport);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      if (vv) {
        vv.removeEventListener('resize', applyViewport);
        vv.removeEventListener('scroll', applyViewport);
      }
      if (backdropEl) {
        backdropEl.style.height = '';
        backdropEl.style.top = '';
        backdropEl.style.bottom = '';
      }
    };
  }, [open]);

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
    if (editingCustomer && isCashCustomerId(editingCustomer.id)) {
      return;
    }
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
    <div
      ref={backdropRef}
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/50 p-0 pt-2 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-lg max-h-full sm:max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] p-5 sm:p-6 pb-safe-modal shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-[#0F1F1A] min-w-0">
            {editingCustomer ? tc.modalEditTitle : tc.modalAddTitle}
          </h2>
          <button
            type="button"
            onClick={requestClose}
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
            className="mb-4 w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)] text-sm font-bold hover:bg-[#D1FAE5] inline-flex items-center justify-center gap-2 transition"
          >
            <Contact className="w-4 h-4 shrink-0" />
            <span>{tc.pickFromContactsBtn}</span>
          </button>
        )}

        {/* Only Name is required — no required attributes, no asterisks, form has noValidate */}
        <form
          noValidate
          onSubmit={handleSubmit}
          onFocusCapture={(e) => {
            const target = e.target;
            if (target instanceof HTMLElement && target.tagName === 'INPUT') {
              const scrollEl =
                target.getAttribute('data-field') === 'customer-name'
                  ? nameFieldWrapRef.current || target
                  : target;
              window.requestAnimationFrame(() => scrollFieldIntoView(scrollEl));
              window.setTimeout(() => scrollFieldIntoView(scrollEl), 250);
            }
          }}
          className="space-y-4"
        >
          <div ref={nameFieldWrapRef} className="scroll-mt-4 scroll-mb-6">
            <label className="block text-sm font-semibold text-[#0F1F1A] mb-1">
              {tc.nameLabel}
            </label>
            <input
              type="text"
              data-field="customer-name"
              autoFocus
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (error) setError('');
                if (duplicateMatch) setDuplicateMatch(null);
              }}
              placeholder={tc.namePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)] scroll-mt-4 scroll-mb-6"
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
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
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
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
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
              className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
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
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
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
                className="w-full min-h-[46px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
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
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--theme-primary)] text-white text-xs sm:text-sm font-bold hover:bg-[var(--theme-primary-dark)]"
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
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[var(--theme-primary)] text-white font-bold text-base hover:bg-[var(--theme-primary-dark)] disabled:opacity-60"
            >
              {saving ? t.saving : t.save}
            </button>
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[48px] px-5 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#334155]"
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
