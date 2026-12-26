import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { Language, Supplier } from '../types/models';
import { generateId } from '../utils/formatters';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from './DiscardChangesModal';

interface SupplierFormModalProps {
  open: boolean;
  lang: Language;
  businessId: string;
  editingSupplier: Supplier | null;
  initialName?: string;
  onSave: (supplier: Supplier, isNew: boolean) => Promise<void>;
  onClose: () => void;
}

export const SupplierFormModal: React.FC<SupplierFormModalProps> = ({
  open,
  lang,
  businessId,
  editingSupplier,
  initialName,
  onSave,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ts = t.suppliers;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setDiscardOpen(false);
      return;
    }
    if (editingSupplier) {
      setName(editingSupplier.name);
      setPhone(editingSupplier.phone || '');
      setAddress(editingSupplier.address || '');
      setNotes(editingSupplier.notes || '');
    } else {
      setName((initialName || '').trim());
      setPhone('');
      setAddress('');
      setNotes('');
    }
    setError('');
    setDiscardOpen(false);
  }, [open, editingSupplier, initialName]);

  const baseName = editingSupplier ? editingSupplier.name : (initialName || '').trim();
  const basePhone = editingSupplier ? editingSupplier.phone || '' : '';
  const baseAddress = editingSupplier ? editingSupplier.address || '' : '';
  const baseNotes = editingSupplier ? editingSupplier.notes || '' : '';
  const isDirty =
    name !== baseName ||
    phone !== basePhone ||
    address !== baseAddress ||
    notes !== baseNotes;

  const requestClose = () => {
    if (saving) return;
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  useBackHandler(open && !discardOpen, BACK_PRIORITY.DIALOG, requestClose);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError(ts.errNameRequired);
      return;
    }

    const now = new Date().toISOString();
    const supplier: Supplier = {
      id: editingSupplier ? editingSupplier.id : generateId('sup'),
      businessId: editingSupplier ? editingSupplier.businessId : businessId,
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim() || undefined,
      createdAt: editingSupplier ? editingSupplier.createdAt : now,
      updatedAt: now,
      deletedAt: editingSupplier?.deletedAt ?? null,
    };

    setSaving(true);
    try {
      await onSave(supplier, !editingSupplier);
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
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-xl overflow-hidden"
      >
        <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto mt-3 sm:hidden shrink-0" />

        <div className="px-5 py-3.5 border-b border-[#EBF0EE] flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-base sm:text-lg font-bold text-[#0F1F1A]">
            {editingSupplier ? ts.modalEditTitle : ts.modalAddTitle}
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

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 pb-safe-modal space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-[#0F1F1A] mb-1">
              {ts.nameLabel} *
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={ts.namePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A5D56] mb-1">
              {ts.phoneLabel}
            </label>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={ts.phonePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base font-num text-left focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A5D56] mb-1">
              {ts.addressLabel}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={ts.addressPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A5D56] mb-1">
              {ts.notesLabel}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={ts.notesPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#CBD5E1] px-3.5 text-base focus:outline-none focus:border-[var(--theme-primary)]"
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
              className="flex-1 min-h-[50px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-base hover:bg-[var(--theme-primary-dark)] disabled:opacity-60"
            >
              {saving ? t.saving : t.save}
            </button>
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[50px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155]"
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
