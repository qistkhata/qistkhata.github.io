import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { EntryItem, Language } from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  hasCalcOperator,
} from '../utils/calcExpression';
import { formatExactPKR, generateId, normalizeDecimal } from '../utils/formatters';
import type { BusinessItemSuggestion } from '../utils/itemSuggestions';
import { CalcAmountBox } from './CalcAmountBox';
import { DigiCalculatorKeypad, type DigiKeypadKey } from './DigiCalculatorKeypad';
import {
  BACK_PRIORITY,
  handleBackOrCloseWithDirty,
  useBackHandler,
} from '../utils/backNavigation';
import { DiscardChangesModal } from './DiscardChangesModal';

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
  itemSuggestions?: BusinessItemSuggestion[];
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
  itemSuggestions = [],
  onSave,
  onClose,
}) => {
  const t = getTranslations(lang);
  const ti = t.itemsSheet;
  const dir = getLanguageDir(lang);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const isRed = accent === 'red';

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fieldElRefs = useRef<Record<string, HTMLElement | null>>({});
  const nameBlurTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);
  const replaceNextRef = useRef(true);

  const [rows, setRows] = useState<DraftItemRow[]>([]);
  const [activeTarget, setActiveTarget] = useState<{
    rowId: string;
    field: 'qty' | 'price';
  } | null>(null);
  const [isNameFocused, setIsNameFocused] = useState(false);
  const [activeNameRowId, setActiveNameRowId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const initialSnapshotRef = useRef('');

  const isFieldFocused = isNameFocused || activeTarget !== null;

  const scrollTargetIntoView = (el: HTMLElement | null, immediate = false) => {
    if (!el) return;
    const container = scrollRef.current;
    if (!container) {
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'center', behavior: immediate ? 'auto' : 'smooth' });
      }
      return;
    }
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const margin = 14;
    if (eRect.top < cRect.top + margin) {
      container.scrollTo({
        top: Math.max(0, container.scrollTop + (eRect.top - cRect.top) - margin),
        behavior: immediate ? 'auto' : 'smooth',
      });
    } else if (eRect.bottom > cRect.bottom - margin) {
      const targetTop = container.scrollTop + (eRect.bottom - cRect.bottom) + margin;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: immediate ? 'auto' : 'smooth',
      });
    }
  };

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    setError('');
    setIsNameFocused(false);
    setActiveNameRowId(null);
    if (nameBlurTimerRef.current !== null) {
      window.clearTimeout(nameBlurTimerRef.current);
      nameBlurTimerRef.current = null;
    }
    if (initialItems && initialItems.length > 0) {
      const seeded = initialItems.map((it) => {
        const cleanQty = normalizeDecimal(it.qty);
        const cleanPrice = normalizeDecimal(it.unitPrice);
        return {
          id: it.id || generateId('itm'),
          name: it.name || '',
          qtyRaw: cleanQty > 0 ? String(cleanQty) : '1',
          priceRaw: cleanPrice > 0 ? String(cleanPrice) : '',
        };
      });
      setRows(seeded);
      initialSnapshotRef.current = JSON.stringify(
        seeded.map((r) => [r.name, r.qtyRaw, r.priceRaw])
      );
      setActiveTarget(null);
      setDiscardOpen(false);
      replaceNextRef.current = true;
    } else {
      const first = makeEmptyRow();
      setRows([first]);
      initialSnapshotRef.current = JSON.stringify([[first.name, first.qtyRaw, first.priceRaw]]);
      setActiveTarget(null);
      setDiscardOpen(false);
      replaceNextRef.current = true;
    }
  }, [open, initialItems]);

  const currentSnapshot = JSON.stringify(rows.map((r) => [r.name, r.qtyRaw, r.priceRaw]));
  const isDirty = open && currentSnapshot !== initialSnapshotRef.current;

  const requestClose = () => {
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  const handleHeaderBack = () => {
    if (activeTarget !== null) {
      setActiveTarget(null);
      return;
    }
    requestClose();
  };

  useBackHandler(open, BACK_PRIORITY.NESTED_SHEET, requestClose);

  useBackHandler(
    open && activeTarget !== null,
    BACK_PRIORITY.NESTED_KEYPAD,
    () => setActiveTarget(null)
  );

  // Keep sheet fitted to visualViewport when the mobile on-screen keyboard opens
  useEffect(() => {
    if (!open) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const sheetEl = sheetRef.current;
    if (!vv || !sheetEl) return;

    const applyViewport = () => {
      const el = sheetRef.current;
      if (!el) return;
      if (vv.height < window.innerHeight - 20) {
        el.style.height = `${Math.round(vv.height)}px`;
        el.style.top = `${Math.round(vv.offsetTop)}px`;
        el.style.bottom = 'auto';
      } else {
        el.style.height = '';
        el.style.top = '';
        el.style.bottom = '';
      }
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && el.contains(focused) && focused.tagName === 'INPUT') {
        scrollTargetIntoView(focused);
      }
    };

    applyViewport();
    vv.addEventListener('resize', applyViewport);
    vv.addEventListener('scroll', applyViewport);
    return () => {
      vv.removeEventListener('resize', applyViewport);
      vv.removeEventListener('scroll', applyViewport);
      if (sheetEl) {
        sheetEl.style.height = '';
        sheetEl.style.top = '';
        sheetEl.style.bottom = '';
      }
    };
  }, [open]);

  // Cleanup pending blur timer on unmount
  useEffect(() => {
    return () => {
      if (nameBlurTimerRef.current !== null) {
        window.clearTimeout(nameBlurTimerRef.current);
      }
    };
  }, []);

  // Scroll active Qty/Price cell fully into view when built-in keypad docks
  useEffect(() => {
    if (!open || !activeTarget) return;
    const key = `${activeTarget.rowId}:${activeTarget.field}`;
    const raf = window.requestAnimationFrame(() => {
      scrollTargetIntoView(fieldElRefs.current[key] ?? null);
    });
    const timer = window.setTimeout(() => {
      scrollTargetIntoView(fieldElRefs.current[key] ?? null);
    }, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [open, activeTarget]);

  const evalToDecimal = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? normalizeDecimal(Math.max(0, res.value)) : 0;
  };

  const computedRows = useMemo(() => {
    return rows.map((row) => {
      const qty = evalToDecimal(row.qtyRaw);
      const unitPrice = evalToDecimal(row.priceRaw);
      const total = normalizeDecimal(qty * unitPrice);
      return {
        ...row,
        qty,
        unitPrice,
        total,
      };
    });
  }, [rows]);

  const grandTotal = useMemo(
    () => normalizeDecimal(computedRows.reduce((sum, r) => sum + r.total, 0)),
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

    if (key === 'AC' || key === 'BACKSPACE') {
      replaceNextRef.current = false;
      updateRowRaw(
        activeTarget.rowId,
        rawKey,
        (prev) => applyCalcKeyWithReplace(prev, key, false).value
      );
      return;
    }

    if (key === '=' || key === 'ENTER') {
      const currentRaw = activeRawValue;
      if (hasCalcOperator(currentRaw)) {
        const res = evaluateCalcExpression(currentRaw);
        if (res.valid && res.value !== null) {
          const formatted = formatEvaluatedFieldValue(res.value, 'decimal');
          updateRowRaw(activeTarget.rowId, rawKey, () => formatted);
        }
        replaceNextRef.current = true;
        return;
      }

      if (key === 'ENTER') {
        // Move to next numeric box (qty -> price -> next row qty -> close keypad)
        const idx = rows.findIndex((r) => r.id === activeTarget.rowId);
        if (activeTarget.field === 'qty') {
          replaceNextRef.current = true;
          setActiveTarget({ rowId: activeTarget.rowId, field: 'price' });
        } else if (idx >= 0 && idx < rows.length - 1) {
          replaceNextRef.current = true;
          setActiveTarget({ rowId: rows[idx + 1].id, field: 'qty' });
        } else {
          replaceNextRef.current = false;
          setActiveTarget(null);
        }
      }
      return;
    }

    const replaceNow = replaceNextRef.current;
    replaceNextRef.current = false;
    updateRowRaw(
      activeTarget.rowId,
      rawKey,
      (prev) => applyCalcKeyWithReplace(prev, key, replaceNow).value
    );
  };

  const focusNumericCell = (rowId: string, field: 'qty' | 'price') => {
    if (nameBlurTimerRef.current !== null) {
      window.clearTimeout(nameBlurTimerRef.current);
      nameBlurTimerRef.current = null;
    }
    setIsNameFocused(false);
    // Blur any open text input so the OS keyboard dismisses smoothly
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    replaceNextRef.current = true;
    setActiveTarget({ rowId, field });
  };

  const handleSelectSuggestion = (rowId: string, sug: BusinessItemSuggestion) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const shouldFillPrice =
          !r.priceRaw || r.priceRaw === '0' || r.priceRaw.trim() === '';
        return {
          ...r,
          name: sug.name,
          priceRaw:
            shouldFillPrice && sug.lastPrice > 0 ? String(sug.lastPrice) : r.priceRaw,
        };
      })
    );
    setActiveNameRowId(null);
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
      .map((r, idx) => {
        const qty = r.qty > 0 ? normalizeDecimal(r.qty) : 1;
        const unitPrice = normalizeDecimal(Math.max(0, r.unitPrice));
        const total = normalizeDecimal(Math.max(0, qty * unitPrice));
        return {
          id: r.id,
          name: r.name.trim() || `#${idx + 1}`,
          qty,
          unitPrice,
          total,
        };
      });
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

  const actionBar = (
    <div
      className={
        isFieldFocused
          ? 'rounded-2xl bg-white border border-[#E2E8F0] px-3.5 py-2.5 shadow-2xs'
          : 'shrink-0 bg-white border-t border-[#E2E8F0] px-3.5 py-2.5 pb-safe'
      }
    >
      <div className={isFieldFocused ? 'space-y-2' : 'max-w-lg lg:max-w-3xl mx-auto space-y-2'}>
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <span className="font-bold text-[#4A5D56]">{ti.grandTotalLabel}</span>
          <span
            className={`font-extrabold font-num text-base sm:text-lg ${
              isRed ? 'text-[#B91C1C]' : 'text-[#15803D]'
            }`}
          >
            {formatExactPKR(grandTotal)}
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
          {ti.useTotalBtn(formatExactPKR(grandTotal))}
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={sheetRef}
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
              onClick={handleHeaderBack}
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
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-lg lg:max-w-3xl mx-auto px-3.5 py-3 space-y-3 pb-6">
          {computedRows.map((row, idx) => (
            <div
              key={row.id}
              className="rounded-2xl bg-white border border-[#DDE5E1] p-3 space-y-2.5 shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#F1F5F3] text-[#4A5D56] text-xs font-bold font-num flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="relative flex-1 min-w-0">
                  <input
                    ref={(el) => {
                      fieldElRefs.current[`${row.id}:name`] = el;
                    }}
                    type="text"
                    dir="auto"
                    value={row.name}
                    onFocus={(e) => {
                      if (nameBlurTimerRef.current !== null) {
                        window.clearTimeout(nameBlurTimerRef.current);
                        nameBlurTimerRef.current = null;
                      }
                      setActiveTarget(null);
                      setActiveNameRowId(row.id);
                      setIsNameFocused(true);
                      const inputEl = e.currentTarget;
                      window.requestAnimationFrame(() => scrollTargetIntoView(inputEl));
                      window.setTimeout(() => scrollTargetIntoView(inputEl), 250);
                    }}
                    onBlur={() => {
                      if (nameBlurTimerRef.current !== null) {
                        window.clearTimeout(nameBlurTimerRef.current);
                      }
                      nameBlurTimerRef.current = window.setTimeout(() => {
                        nameBlurTimerRef.current = null;
                        setIsNameFocused(false);
                        setActiveNameRowId(null);
                      }, 200);
                    }}
                    onChange={(e) => {
                      setError('');
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, name: val } : r))
                      );
                    }}
                    placeholder={ti.itemNamePlaceholder}
                    aria-label={ti.itemNameLabel}
                    className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-sm sm:text-base font-semibold text-[#0F1F1A] bg-[#F8FAFC] focus:bg-white focus:border-[var(--theme-primary)] focus:outline-none scroll-mt-4 scroll-mb-6"
                  />
                  {activeNameRowId === row.id && (() => {
                    const query = row.name.trim().toLowerCase();
                    if (!query || itemSuggestions.length === 0) return null;
                    const matches = itemSuggestions
                      .filter((s) => s.name.toLowerCase().includes(query))
                      .slice(0, 5);
                    if (matches.length === 0) return null;
                    return (
                      <div
                        role="listbox"
                        aria-label={ti.itemNameLabel}
                        className="absolute top-full start-0 end-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-xl bg-white border border-[#CBD5E1] shadow-lg py-1 divide-y divide-[#F1F5F3]"
                      >
                        {matches.map((sug) => (
                          <button
                            key={sug.name}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectSuggestion(row.id, sug);
                            }}
                            className="w-full px-3 py-2 text-start flex items-center justify-between gap-2 hover:bg-[#F0FDF4] active:bg-[#DCFCE7] transition text-sm cursor-pointer"
                          >
                            <span className="font-semibold text-[#0F1F1A] truncate">
                              {sug.name}
                            </span>
                            {sug.lastPrice > 0 && (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F1F5F3] text-xs font-bold font-num text-[#0B6B4F] shrink-0"
                                dir="ltr"
                              >
                                {formatExactPKR(sug.lastPrice)}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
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
                <div
                  ref={(el) => {
                    fieldElRefs.current[`${row.id}:qty`] = el;
                  }}
                  className="min-w-0 scroll-mt-4 scroll-mb-6"
                >
                  <CalcAmountBox
                    variant="compact"
                    accent={accent}
                    prefix=""
                    decimal
                    label={ti.qtyLabel}
                    rawValue={row.qtyRaw}
                    active={activeTarget?.rowId === row.id && activeTarget.field === 'qty'}
                    placeholder="1"
                    onFocusField={() => focusNumericCell(row.id, 'qty')}
                    onClearField={() => {
                      if (activeTarget?.rowId === row.id && activeTarget.field === 'qty') {
                        replaceNextRef.current = false;
                      }
                      updateRowRaw(row.id, 'qtyRaw', () => '');
                    }}
                    clearAriaLabel={t.gaveSheet.clearAmountAria}
                  />
                </div>

                <div
                  ref={(el) => {
                    fieldElRefs.current[`${row.id}:price`] = el;
                  }}
                  className="min-w-0 scroll-mt-4 scroll-mb-6"
                >
                  <CalcAmountBox
                    variant="compact"
                    accent={accent}
                    prefix="Rs."
                    decimal
                    label={ti.unitPriceLabel}
                    rawValue={row.priceRaw}
                    active={activeTarget?.rowId === row.id && activeTarget.field === 'price'}
                    placeholder="0"
                    onFocusField={() => focusNumericCell(row.id, 'price')}
                    onClearField={() => {
                      if (activeTarget?.rowId === row.id && activeTarget.field === 'price') {
                        replaceNextRef.current = false;
                      }
                      updateRowRaw(row.id, 'priceRaw', () => '');
                    }}
                    clearAriaLabel={t.gaveSheet.clearAmountAria}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-[#F1F5F3] text-xs">
                <span className="font-semibold text-[#4A5D56]">{ti.lineTotalLabel}</span>
                <span
                  className={`font-extrabold font-num text-sm ${
                    isRed ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {formatExactPKR(row.total)}
                </span>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddRow}
            className="w-full min-h-[44px] rounded-xl border border-dashed border-[var(--theme-primary)] bg-white text-[var(--theme-primary)] text-sm font-bold hover:bg-[var(--theme-primary-soft)] inline-flex items-center justify-center gap-1.5 transition"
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

          {/* While a field is focused, let the footer scroll with the content */}
          {isFieldFocused && actionBar}
        </div>
      </div>

      {/* Action Bar pinned at bottom only when no field is focused */}
      {!isFieldFocused && actionBar}

      {/* Built-in Calculator Keypad docked when Qty or Price box is active */}
      {activeTarget && (
        <DigiCalculatorKeypad
          accent={accent}
          desktopCompact
          hideKeypadLabel={t.calculator.hideKeypadBtn}
          showKeypadLabel={t.calculator.showKeypadBtn}
          activeRawValue={activeRawValue}
          onKeyPress={handleKeypadPress}
          onRecallMemory={(valStr) => {
            const rawKey = activeTarget.field === 'qty' ? 'qtyRaw' : 'priceRaw';
            replaceNextRef.current = true;
            updateRowRaw(activeTarget.rowId, rawKey, () => valStr);
          }}
          enableKeyboard={open && activeTarget !== null && !discardOpen}
          backspaceAriaLabel={t.pin.backspaceLabel}
        />
      )}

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
