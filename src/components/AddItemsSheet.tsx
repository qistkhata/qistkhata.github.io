import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { EntryItem, Language } from '../types/models';
import {
  appendCalcKey,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  hasCalcOperator,
} from '../utils/calcExpression';
import { formatPKR, generateId } from '../utils/formatters';
import { CalcAmountBox } from './CalcAmountBox';
import { DigiCalculatorKeypad, type DigiKeypadKey } from './DigiCalculatorKeypad';

interface DraftItemRow {
  id: string;
  name: string;
  qtyRaw: string;
  priceRaw: string;
}

interface AddItemsSheetProps {
  open: boolean;
  lang: Language;
  accent?: 'red' | 'green';
  initialItems: EntryItem[];
  onSave: (items: EntryItem[], applyTotalAsAmount: boolean) => void;
  onClose: () => void;
}

function makeEmptyRow(): DraftItemRow {
  return {
    id: generateId('itm'),
    name: '',
    qtyRaw: '1',
    priceRaw: '',
  };
}

export const AddItemsSheet: React.FC<AddItemsSheetProps> = ({
  open,
  lang,
  accent = 'red',
  initialItems,
  onSave,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ti = t.itemsSheet;
  const dir = getLanguageDir(lang);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const isRed = accent === 'red';

  const [rows, setRows] = useState<DraftItemRow[]>([]);
  const [activeTarget, setActiveTarget] = useState<{
    rowId: string;
    field: 'qty' | 'price';
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialItems && initialItems.length > 0) {
      const seeded = initialItems.map((it) => ({
        id: it.id || generateId('itm'),
        name: it.name || '',
        qtyRaw: String(Math.max(1, Math.round(it.qty || 1))),
        priceRaw: it.unitPrice > 0 ? String(Math.round(it.unitPrice)) : '',
      }));
      setRows(seeded);
      setActiveTarget(null);
    } else {
      const first = makeEmptyRow();
      setRows([first]);
      setActiveTarget(null);
    }
  }, [open, initialItems]);

  const evalToInt = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? Math.max(0, Math.round(res.value)) : 0;
  };

  const computedRows = useMemo(() => {
    return rows.map((row) => {
      const qty = evalToInt(row.qtyRaw);
      const unitPrice = evalToInt(row.priceRaw);
      const total = qty * unitPrice;
      return {
        ...row,
        qty,
        unitPrice,
        total,
      };
    });
  }, [rows]);

  const grandTotal = useMemo(
    () => computedRows.reduce((sum, r) => sum + r.total, 0),
    [computedRows]
  );

  if (!open) return null;

  const updateRowRaw = (rowId: string, field: 'qtyRaw' | 'priceRaw', updater: (prev: string) => string) => {
    setError('');
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: updater(r[field]) } : r))
    );
  };

  const activeRawValue = (() => {
    if (!activeTarget) return '';
    const row = rows.find((r) => r.id === activeTarget.rowId);
    if (!row) return '';
    return activeTarget.field === 'qty' ? row.qtyRaw : row.priceRaw;
  })();

  const handleKeypadPress = (key: DigiKeypadKey) => {
    if (!activeTarget) return;
    if (key === 'M+' || key === 'M-') return;
    const rawKey = activeTarget.field === 'qty' ? 'qtyRaw' : 'priceRaw';

    if (key === 'AC') {
      updateRowRaw(activeTarget.rowId, rawKey, () => '');
      return;
    }

    if (key === 'BACKSPACE') {
      updateRowRaw(activeTarget.rowId, rawKey, (prev) => prev.slice(0, -1));
      return;
    }

    if (key === '=' || key === 'ENTER') {
      const currentRaw = activeRawValue;
      if (hasCalcOperator(currentRaw)) {
        const res = evaluateCalcExpression(currentRaw);
        if (res.valid && res.value !== null) {
          const formatted = formatEvaluatedFieldValue(res.value, 'money');
          updateRowRaw(activeTarget.rowId, rawKey, () => formatted);
        }
        return;
      }

      if (key === 'ENTER') {
        // Move to next numeric box (qty -> price -> next row qty -> close keypad)
        const idx = rows.findIndex((r) => r.id === activeTarget.rowId);
        if (activeTarget.field === 'qty') {
          setActiveTarget({ rowId: activeTarget.rowId, field: 'price' });
        } else if (idx >= 0 && idx < rows.length - 1) {
          setActiveTarget({ rowId: rows[idx + 1].id, field: 'qty' });
        } else {
          setActiveTarget(null);
        }
      }
      return;
    }

    updateRowRaw(activeTarget.rowId, rawKey, (prev) => appendCalcKey(prev, key));
  };

  const focusNumericCell = (rowId: string, field: 'qty' | 'price') => {
    // Blur any open text input so the OS keyboard dismisses smoothly
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveTarget({ rowId, field });
  };

  const handleAddRow = () => {
    setError('');
    const next = makeEmptyRow();
    setRows((prev) => [...prev, next]);
  };

  const handleRemoveRow = (rowId: string) => {
    setError('');
    setRows((prev) => {
      if (prev.length <= 1) {
        return [makeEmptyRow()];
      }
      const next = prev.filter((r) => r.id !== rowId);
      if (activeTarget?.rowId === rowId) {
        setActiveTarget(null);
      }
      return next;
    });
  };

  const buildValidItems = (): EntryItem[] => {
    return computedRows
      .filter((r) => r.name.trim().length > 0 || r.total > 0)
      .map((r, idx) => ({
        id: r.id,
        name: r.name.trim() || `#${idx + 1}`,
        qty: Math.max(1, r.qty || 1),
        unitPrice: Math.max(0, r.unitPrice),
        total: Math.max(0, (r.qty || 1) * r.unitPrice),
      }));
  };

  const handleUseTotal = () => {
    const valid = buildValidItems();
    if (valid.length === 0 || grandTotal <= 0) {
      setError(ti.errEmptyItems);
      return;
    }
    onSave(valid, true);
  };

  const handleSaveWithoutOverwrite = () => {
    const valid = buildValidItems();
    onSave(valid, false);
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] bg-[#F7F9F8] flex flex-col h-[100dvh] w-full max-w-full overflow-hidden"
    >
      {/* Colored Top Header */}
      <header
        className={`pt-safe text-white shrink-0 shadow-sm ${
          isRed ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
        }`}
      >
        <div className="min-h-[54px] px-3 sm:px-5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.back}
              className="w-10 h-10 rounded-full hover:bg-white/15 active:bg-white/25 flex items-center justify-center shrink-0 transition"
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-lg font-extrabold truncate">{ti.title}</h2>
          </div>

          <button
            type="button"
            onClick={handleSaveWithoutOverwrite}
            className="min-h-[38px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shrink-0 transition"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{ti.saveItemsBtn}</span>
          </button>
        </div>
      </header>

      {/* Scrollable Items List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-lg mx-auto px-3.5 py-3 space-y-3 pb-6">
          {computedRows.map((row, idx) => (
            <div
              key={row.id}
              className="rounded-2xl bg-white border border-[#DDE5E1] p-3 space-y-2.5 shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#F1F5F3] text-[#4A5D56] text-xs font-bold font-num flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  dir="auto"
                  value={row.name}
                  onFocus={() => setActiveTarget(null)}
                  onChange={(e) => {
                    setError('');
                    const val = e.target.value;
                    setRows((prev) =>
                      prev.map((r) => (r.id === row.id ? { ...r, name: val } : r))
                    );
                  }}
                  placeholder={ti.itemNamePlaceholder}
                  aria-label={ti.itemNameLabel}
                  className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-sm sm:text-base font-semibold text-[#0F1F1A] bg-[#F8FAFC] focus:bg-white focus:border-[#0B6B4F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.id)}
                  aria-label={ti.removeItemAria}
                  className="w-9 h-9 rounded-xl border border-[#E2E8F0] text-[#64748B] hover:text-[#B91C1C] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] flex items-center justify-center shrink-0 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <CalcAmountBox
                  variant="compact"
                  accent={accent}
                  prefix=""
                  label={ti.qtyLabel}
                  rawValue={row.qtyRaw}
                  active={activeTarget?.rowId === row.id && activeTarget.field === 'qty'}
                  placeholder="1"
                  onFocusField={() => focusNumericCell(row.id, 'qty')}
                  onClearField={() => updateRowRaw(row.id, 'qtyRaw', () => '')}
                  clearAriaLabel={t.gaveSheet.clearAmountAria}
                />

                <CalcAmountBox
                  variant="compact"
                  accent={accent}
                  prefix="Rs."
                  label={ti.unitPriceLabel}
                  rawValue={row.priceRaw}
                  active={activeTarget?.rowId === row.id && activeTarget.field === 'price'}
                  placeholder="0"
                  onFocusField={() => focusNumericCell(row.id, 'price')}
                  onClearField={() => updateRowRaw(row.id, 'priceRaw', () => '')}
                  clearAriaLabel={t.gaveSheet.clearAmountAria}
                />
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-[#F1F5F3] text-xs">
                <span className="font-semibold text-[#4A5D56]">{ti.lineTotalLabel}</span>
                <span
                  className={`font-extrabold font-num text-sm ${
                    isRed ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {formatPKR(row.total)}
                </span>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddRow}
            className="w-full min-h-[44px] rounded-xl border border-dashed border-[#0B6B4F] bg-white text-[#0B6B4F] text-sm font-bold hover:bg-[#ECFDF5] inline-flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{ti.addAnotherBtn}</span>
          </button>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] px-3 py-2 text-xs font-semibold text-[#B91C1C]"
            >
              {error}
            </div>
          )}
        </div>
      </div>

      {/* Action Bar: Grand Total + Use total as amount */}
      <div className="shrink-0 bg-white border-t border-[#E2E8F0] px-3.5 py-2.5 pb-safe">
        <div className="max-w-lg mx-auto space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="font-bold text-[#4A5D56]">{ti.grandTotalLabel}</span>
            <span
              className={`font-extrabold font-num text-base sm:text-lg ${
                isRed ? 'text-[#B91C1C]' : 'text-[#15803D]'
              }`}
            >
              {formatPKR(grandTotal)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleUseTotal}
            className={`w-full min-h-[48px] px-4 rounded-xl text-white font-extrabold text-sm sm:text-base shadow-sm active:scale-[0.99] transition ${
              isRed
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#15803D] hover:bg-[#166534]'
            }`}
          >
            {ti.useTotalBtn(formatPKR(grandTotal))}
          </button>
        </div>
      </div>

      {/* Built-in Calculator Keypad docked when Qty or Price box is active */}
      {activeTarget && (
        <DigiCalculatorKeypad
          accent={accent}
          activeRawValue={activeRawValue}
          onKeyPress={handleKeypadPress}
          onRecallMemory={(valStr) => {
            const rawKey = activeTarget.field === 'qty' ? 'qtyRaw' : 'priceRaw';
            updateRowRaw(activeTarget.rowId, rawKey, () => valStr);
          }}
          enableKeyboard={open && activeTarget !== null}
          backspaceAriaLabel={t.pin.backspaceLabel}
        />
      )}
    </div>
  );
};
