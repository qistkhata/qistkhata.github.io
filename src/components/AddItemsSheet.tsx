import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { getLanguageDir, getTranslations } from '../i18n/translations';
import type {
  EntryItem,
  Language,
  LedgerEntry,
  StockItem,
  SupplierEntry,
} from '../types/models';
import {
  applyCalcKeyWithReplace,
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  hasCalcOperator,
} from '../utils/calcExpression';
import {
  formatExactPKR,
  generateId,
  normalizeDecimal,
  normalizeSearchText,
} from '../utils/formatters';
import type { BusinessItemSuggestion } from '../utils/itemSuggestions';
import { buildAvailableQtyMap, formatStockQty, roundStockQty } from '../utils/stock';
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
  stockItemId?: string;
}

interface AddItemsSheetProps {
  open: boolean;
  lang: Language;
  accent?: 'red' | 'green';
  mode?: 'sale' | 'purchase';
  initialItems: EntryItem[];
  itemSuggestions?: BusinessItemSuggestion[];
  stockItems?: StockItem[];
  ledgerEntries?: LedgerEntry[];
  supplierEntries?: SupplierEntry[];
  excludeEntryId?: string;
  excludePurchaseEntryId?: string;
  initialUpdatePriceStockIds?: string[];
  onSave: (
    items: EntryItem[],
    applyTotalAsAmount: boolean,
    stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice: number }>
  ) => void;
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
  mode = 'sale',
  initialItems,
  itemSuggestions = [],
  stockItems = [],
  ledgerEntries = [],
  supplierEntries = [],
  excludeEntryId,
  excludePurchaseEntryId,
  initialUpdatePriceStockIds = [],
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
  const [stockPickerRowId, setStockPickerRowId] = useState<string | null>(null);
  const [stockSearch, setStockSearch] = useState('');
  const stockSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [updatePriceByRowId, setUpdatePriceByRowId] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const initialSnapshotRef = useRef('');
  const isPurchaseMode = mode === 'purchase';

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
    setStockPickerRowId(null);
    setStockSearch('');
    if (nameBlurTimerRef.current !== null) {
      window.clearTimeout(nameBlurTimerRef.current);
      nameBlurTimerRef.current = null;
    }
    if (initialItems && initialItems.length > 0) {
      const seeded: DraftItemRow[] = initialItems.map((it) => {
        const cleanQty = normalizeDecimal(it.qty);
        const cleanPrice = normalizeDecimal(it.unitPrice);
        return {
          id: it.id || generateId('itm'),
          name: it.name || '',
          qtyRaw: cleanQty > 0 ? String(cleanQty) : '1',
          priceRaw: cleanPrice > 0 ? String(cleanPrice) : '',
          stockItemId: it.stockItemId || undefined,
        };
      });
      const seededUpdatePrice: Record<string, boolean> = {};
      if (isPurchaseMode && initialUpdatePriceStockIds.length > 0) {
        const wanted = new Set(initialUpdatePriceStockIds);
        for (const r of seeded) {
          if (r.stockItemId && wanted.has(r.stockItemId)) {
            seededUpdatePrice[r.id] = true;
          }
        }
      }
      setRows(seeded);
      setUpdatePriceByRowId(seededUpdatePrice);
      initialSnapshotRef.current = JSON.stringify(
        seeded.map((r) => [
          r.name,
          r.qtyRaw,
          r.priceRaw,
          r.stockItemId || '',
          Boolean(seededUpdatePrice[r.id]),
        ])
      );
      setActiveTarget(null);
      setDiscardOpen(false);
      replaceNextRef.current = true;
    } else {
      const first = makeEmptyRow();
      setRows([first]);
      setUpdatePriceByRowId({});
      initialSnapshotRef.current = JSON.stringify([
        [first.name, first.qtyRaw, first.priceRaw, first.stockItemId || '', false],
      ]);
      setActiveTarget(null);
      setDiscardOpen(false);
      replaceNextRef.current = true;
    }
  }, [open, initialItems, isPurchaseMode, initialUpdatePriceStockIds]);

  const currentSnapshot = JSON.stringify(
    rows.map((r) => [
      r.name,
      r.qtyRaw,
      r.priceRaw,
      r.stockItemId || '',
      Boolean(updatePriceByRowId[r.id]),
    ])
  );
  const isDirty = open && currentSnapshot !== initialSnapshotRef.current;

  const requestClose = () => {
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  const handleHeaderBack = () => {
    if (stockPickerRowId !== null) {
      setStockPickerRowId(null);
      setStockSearch('');
      return;
    }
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

  useBackHandler(
    open && stockPickerRowId !== null && !discardOpen,
    BACK_PRIORITY.NESTED_KEYPAD + 5,
    () => {
      setStockPickerRowId(null);
      setStockSearch('');
    }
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

  const activeStockItems = useMemo(
    () => stockItems.filter((item) => !item.deletedAt),
    [stockItems]
  );

  const stockAvailableMap = useMemo(
    () =>
      buildAvailableQtyMap(activeStockItems, ledgerEntries, {
        excludeEntryId,
        supplierEntries,
        excludePurchaseEntryId,
      }),
    [
      activeStockItems,
      ledgerEntries,
      excludeEntryId,
      supplierEntries,
      excludePurchaseEntryId,
    ]
  );

  const stockById = useMemo(() => {
    const map = new Map<string, StockItem>();
    for (const item of activeStockItems) {
      map.set(item.id, item);
    }
    return map;
  }, [activeStockItems]);

  const filteredStockPickerItems = useMemo(() => {
    const q = normalizeSearchText(stockSearch);
    if (!q) return activeStockItems;
    return activeStockItems.filter((item) => {
      const matchName = normalizeSearchText(item.name).includes(q);
      const matchCompany = item.company ? normalizeSearchText(item.company).includes(q) : false;
      const matchSize = item.size ? normalizeSearchText(item.size).includes(q) : false;
      const matchCategory = item.category
        ? normalizeSearchText(item.category).includes(q)
        : false;
      return matchName || matchCompany || matchSize || matchCategory;
    });
  }, [activeStockItems, stockSearch]);

  useEffect(() => {
    if (!open || !stockPickerRowId) return;
    const timer = window.setTimeout(() => {
      stockSearchInputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, stockPickerRowId]);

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

  // Total qty per linked stockItemId across ALL draft rows in this sheet (for accurate over-stock warning)
  const draftQtyByStockId = useMemo(() => {
    const totals = new Map<string, number>();
    for (const r of computedRows) {
      if (!r.stockItemId) continue;
      const q = r.qty > 0 ? r.qty : 0;
      totals.set(r.stockItemId, roundStockQty((totals.get(r.stockItemId) ?? 0) + q));
    }
    return totals;
  }, [computedRows]);

  const grandTotal = useMemo(
    () => normalizeDecimal(computedRows.reduce((sum, r) => sum + r.total, 0)),
    [computedRows]
  );

  // ALL HOOKS ARE ABOVE THIS RETURN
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

  const handleSelectStockItem = (rowId: string, item: StockItem) => {
    setError('');
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const unitSourcePrice = isPurchaseMode ? item.purchasePrice : item.salePrice;
        const formattedPrice =
          typeof unitSourcePrice === 'number' &&
          Number.isFinite(unitSourcePrice) &&
          unitSourcePrice > 0
            ? String(unitSourcePrice)
            : '';
        return {
          ...r,
          stockItemId: item.id,
          name: item.name,
          priceRaw: formattedPrice,
          qtyRaw: '',
        };
      })
    );
    // Always keep "Update item's purchase price" OFF by default when picking an item
    if (isPurchaseMode) {
      setUpdatePriceByRowId((prev) => {
        if (!prev[rowId]) return prev;
        const next = { ...prev };
        delete next[rowId];
        return next;
      });
    }
    setActiveNameRowId(null);
    setIsNameFocused(false);
    setStockPickerRowId(null);
    setStockSearch('');
    // Focus qty cell so the user can type quantity (including decimals) immediately
    replaceNextRef.current = true;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveTarget({ rowId, field: 'qty' });
  };

  const handleUnlinkStockItem = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, stockItemId: undefined } : r))
    );
    setUpdatePriceByRowId((prev) => {
      if (!prev[rowId]) return prev;
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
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

  const buildValidItems = (): {
    items: EntryItem[];
    stockPriceUpdates: Array<{ stockItemId: string; purchasePrice: number }>;
  } => {
    const validRows = computedRows.filter(
      (r) => r.name.trim().length > 0 || r.total > 0
    );
    const items: EntryItem[] = [];
    const priceUpdatesMap = new Map<string, number>();

    validRows.forEach((r, idx) => {
      const qty = r.qty > 0 ? normalizeDecimal(r.qty) : 1;
      const unitPrice = normalizeDecimal(Math.max(0, r.unitPrice));
      const total = normalizeDecimal(Math.max(0, qty * unitPrice));
      const built: EntryItem = {
        id: r.id,
        name: r.name.trim() || `#${idx + 1}`,
        qty,
        unitPrice,
        total,
      };
      if (r.stockItemId) {
        built.stockItemId = r.stockItemId;
        if (isPurchaseMode && updatePriceByRowId[r.id] && r.priceRaw.trim() !== '') {
          priceUpdatesMap.set(r.stockItemId, unitPrice);
        }
      }
      items.push(built);
    });

    const stockPriceUpdates = Array.from(priceUpdatesMap.entries()).map(
      ([stockItemId, purchasePrice]) => ({ stockItemId, purchasePrice })
    );
    return { items, stockPriceUpdates };
  };

  const handleUseTotal = () => {
    const { items: valid, stockPriceUpdates } = buildValidItems();
    if (valid.length === 0 || grandTotal <= 0) {
      setError(ti.errEmptyItems);
      return;
    }
    onSave(valid, true, isPurchaseMode ? stockPriceUpdates : undefined);
  };

  const handleSaveWithoutOverwrite = () => {
    const { items: valid, stockPriceUpdates } = buildValidItems();
    onSave(valid, false, isPurchaseMode ? stockPriceUpdates : undefined);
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
          {computedRows.map((row, idx) => {
            const linkedStockItem = row.stockItemId ? stockById.get(row.stockItemId) : undefined;
            const linkedUnitLabel = linkedStockItem?.unit
              ? t.stock.units?.[linkedStockItem.unit] || linkedStockItem.unit
              : '';
            const linkedAvailable = linkedStockItem
              ? stockAvailableMap.get(linkedStockItem.id) ?? 0
              : null;
            const totalDraftQtyForLinked = linkedStockItem
              ? draftQtyByStockId.get(linkedStockItem.id) ?? 0
              : 0;
            const isOverStock =
              !isPurchaseMode &&
              linkedAvailable !== null &&
              totalDraftQtyForLinked > linkedAvailable;
            const shortBy = isOverStock
              ? roundStockQty(totalDraftQtyForLinked - linkedAvailable)
              : 0;

            return (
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
                    const query = normalizeSearchText(row.name);
                    if (!query) return null;
                    const stockMatches = activeStockItems
                      .filter((s) => {
                        return (
                          normalizeSearchText(s.name).includes(query) ||
                          (s.company ? normalizeSearchText(s.company).includes(query) : false) ||
                          (s.size ? normalizeSearchText(s.size).includes(query) : false)
                        );
                      })
                      .slice(0, 5);
                    const sugMatches = itemSuggestions
                      .filter((s) => s.name.toLowerCase().includes(row.name.trim().toLowerCase()))
                      .filter(
                        (s) =>
                          !stockMatches.some(
                            (st) => st.name.trim().toLowerCase() === s.name.trim().toLowerCase()
                          )
                      )
                      .slice(0, 4);
                    if (stockMatches.length === 0 && sugMatches.length === 0) return null;
                    return (
                      <div
                        role="listbox"
                        aria-label={ti.itemNameLabel}
                        className="absolute top-full start-0 end-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl bg-white border border-[#CBD5E1] shadow-lg py-1 divide-y divide-[#F1F5F3]"
                      >
                        {stockMatches.map((st) => {
                          const avail = stockAvailableMap.get(st.id) ?? 0;
                          const uLabel = st.unit ? t.stock.units?.[st.unit] || st.unit : '';
                          return (
                            <button
                              key={`stk_${st.id}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectStockItem(row.id, st);
                              }}
                              className="w-full px-3 py-2 text-start flex items-center justify-between gap-2 hover:bg-[#F0FDF4] active:bg-[#DCFCE7] transition text-sm cursor-pointer"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <Package className="w-3.5 h-3.5 text-[var(--theme-primary)] shrink-0" />
                                  <span className="font-semibold text-[#0F1F1A] truncate">
                                    {st.name}
                                  </span>
                                  {st.size && (
                                    <span className="text-[11px] text-[#64748B] shrink-0">
                                      ({st.size})
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`text-[11px] font-semibold font-num block mt-0.5 ${
                                    avail <= 0 ? 'text-[#B91C1C]' : 'text-[#4A5D56]'
                                  }`}
                                >
                                  {ti.availableLabel(formatStockQty(avail), uLabel)}
                                </span>
                              </div>
                              {(() => {
                                const displayPrice = isPurchaseMode
                                  ? st.purchasePrice
                                  : st.salePrice;
                                if (typeof displayPrice !== 'number' || displayPrice <= 0) {
                                  return null;
                                }
                                return (
                                  <span
                                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F1F5F3] text-xs font-bold font-num text-[#0B6B4F] shrink-0"
                                    dir="ltr"
                                  >
                                    {formatExactPKR(displayPrice)}
                                  </span>
                                );
                              })()}
                            </button>
                          );
                        })}
                        {sugMatches.map((sug) => (
                          <button
                            key={`sug_${sug.name}`}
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
                {activeStockItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (nameBlurTimerRef.current !== null) {
                        window.clearTimeout(nameBlurTimerRef.current);
                        nameBlurTimerRef.current = null;
                      }
                      setActiveTarget(null);
                      setIsNameFocused(false);
                      setActiveNameRowId(null);
                      setStockSearch('');
                      setStockPickerRowId(row.id);
                    }}
                    aria-label={ti.stockPickerTitle}
                    title={ti.stockPickerTitle}
                    className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 shrink-0 transition ${
                      row.stockItemId
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary)]'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)]'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden xs:inline sm:inline">{ti.pickFromStockBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.id)}
                  aria-label={ti.removeItemAria}
                  className="w-9 h-9 rounded-xl border border-[#E2E8F0] text-[#64748B] hover:text-[#B91C1C] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] flex items-center justify-center shrink-0 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Linked stock metadata + unlink option */}
              {linkedStockItem && linkedAvailable !== null && (
                <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0 text-[#166534] font-semibold">
                    <Package className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {linkedStockItem.size ? `${linkedStockItem.size} · ` : ''}
                      <span className="font-num">
                        {ti.availableLabel(formatStockQty(linkedAvailable), linkedUnitLabel)}
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnlinkStockItem(row.id)}
                    aria-label={ti.unlinkStockAria}
                    className="p-0.5 rounded text-[#166534]/70 hover:text-[#B91C1C] shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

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
                    placeholder={linkedStockItem ? '0' : '1'}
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

              {/* Non-blocking over-stock warning (sales only) */}
              {isOverStock && linkedAvailable !== null && (
                <div
                  role="alert"
                  className="flex items-start gap-1.5 rounded-lg bg-[#FFFBEB] border border-[#FCD34D] px-2.5 py-1.5 text-[11px] font-semibold text-[#92400E]"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                  <span>
                    {ti.overStockWarning(
                      formatStockQty(linkedAvailable),
                      formatStockQty(shortBy),
                      linkedUnitLabel
                    )}
                  </span>
                </div>
              )}

              {/* Opt-in checkbox to update saved item's purchasePrice (OFF by default) */}
              {isPurchaseMode && linkedStockItem && (
                <label className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#334155] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(updatePriceByRowId[row.id])}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setUpdatePriceByRowId((prev) => {
                        const next = { ...prev };
                        if (checked) next[row.id] = true;
                        else delete next[row.id];
                        return next;
                      });
                    }}
                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#B91C1C] focus:ring-[#B91C1C]"
                  />
                  <span>{ti.updatePurchasePriceLabel}</span>
                </label>
              )}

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
            );
          })}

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

      {/* Searchable Stock Item Picker Overlay */}
      {stockPickerRowId && (
        <div
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-label={ti.stockPickerTitle}
          className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#EBF0EE] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Package className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-[#0F1F1A] truncate">
                  {ti.stockPickerTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStockPickerRowId(null);
                  setStockSearch('');
                }}
                aria-label={t.close}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3.5 py-2.5 border-b border-[#EBF0EE] shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  ref={stockSearchInputRef}
                  type="text"
                  dir="auto"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  placeholder={ti.stockSearchPlaceholder}
                  className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] ps-9 pe-9 text-sm text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                />
                {stockSearch && (
                  <button
                    type="button"
                    onClick={() => setStockSearch('')}
                    aria-label={t.close}
                    className="absolute top-1/2 -translate-y-1/2 end-2 p-1 text-[#94A3B8] hover:text-[#475569]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#F1F5F3]">
              {filteredStockPickerItems.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#64748B]">
                  {ti.noStockMatches}
                </div>
              ) : (
                filteredStockPickerItems.map((item) => {
                  const avail = stockAvailableMap.get(item.id) ?? 0;
                  const unitLabel = item.unit ? t.stock.units?.[item.unit] || item.unit : '';
                  const lowLimit =
                    typeof item.lowStockLimit === 'number' && Number.isFinite(item.lowStockLimit)
                      ? item.lowStockLimit
                      : 5;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectStockItem(stockPickerRowId, item)}
                      className="w-full px-4 py-2.5 text-start flex items-center justify-between gap-2.5 hover:bg-[#F0FDF4] active:bg-[#DCFCE7] transition cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#0F1F1A] truncate">
                            {item.name}
                          </span>
                          {item.size && (
                            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#334155]">
                              {item.size}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs">
                          <span
                            className={`font-semibold font-num ${
                              avail <= 0
                                ? 'text-[#B91C1C]'
                                : avail <= lowLimit
                                  ? 'text-[#B45309]'
                                  : 'text-[#15803D]'
                            }`}
                          >
                            {ti.availableLabel(formatStockQty(avail), unitLabel)}
                          </span>
                          {item.company && (
                            <span className="text-[#64748B] truncate">• {item.company}</span>
                          )}
                        </div>
                      </div>
                      {(() => {
                        const displayPrice = isPurchaseMode
                          ? item.purchasePrice
                          : item.salePrice;
                        if (typeof displayPrice !== 'number' || displayPrice <= 0) {
                          return null;
                        }
                        return (
                          <span
                            className="text-xs font-extrabold font-num text-[#0B6B4F] bg-[#F1F5F3] px-2 py-1 rounded-lg shrink-0"
                            dir="ltr"
                          >
                            {formatExactPKR(displayPrice)}
                          </span>
                        );
                      })()}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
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
