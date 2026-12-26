import React from 'react';
import { getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import { BACK_PRIORITY } from '../utils/backNavigation';
import { ConfirmModal } from './ConfirmModal';

interface DiscardChangesModalProps {
  lang: Language;
  open: boolean;
  onDiscard: () => void;
  onCancel: () => void;
}

/**
 * Shared confirmation modal shown before leaving a form/sheet with unsaved changes.
 * Registers at DISCARD_CONFIRM priority so pressing Back closes this dialog (= Cancel)
 * instead of discarding changes underneath.
 */
export const DiscardChangesModal: React.FC<DiscardChangesModalProps> = ({
  lang,
  open,
  onDiscard,
  onCancel,
}) => {
  const t = getTranslations(lang);
  return (
    <ConfirmModal
      lang={lang}
      open={open}
      title={t.backNav.discardTitle}
      message={t.backNav.discardMessage}
      confirmLabel={t.backNav.discardConfirmBtn}
      cancelLabel={t.backNav.keepEditingBtn}
      danger
      backPriority={BACK_PRIORITY.DISCARD_CONFIRM}
      onConfirm={onDiscard}
      onCancel={onCancel}
    />
  );
};
