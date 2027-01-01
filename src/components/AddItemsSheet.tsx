import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Info,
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
import {
  PRESET_UNITS,
  buildAvailableQtyMap,
  findStockItemByNameAndSize,
  formatStockQty,
  roundStockQty,
} from '../utils/stock';
import { useVisualViewportFit } from '../hooks/useVisualViewportFit';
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
  salePriceRaw: string;
  stockItemId?: string;
  unitCost?: number;
}

interface AddItemsSheetProps {
  open: boolean;
  lang: Language;
  accent?: 'red' | 'green';
  mode?: 'sale' | 'purchase';
  businessId?: string;
  initialItems: EntryItem[];
  initialNewStockItems?: StockItem[];
  itemSuggestions?: BusinessItemSuggestion[];
  stockItems?: StockItem[];
  ledgerEntries?: LedgerEntry[];
  supplierEntries?: SupplierEntry[];
  excludeEntryId?: string;
  excludePurchaseEntryId?: string;
  initialUpdatePriceStockIds?: string[];
  initialSalePriceUpdates?: Record<string, number>;
  onSave: (
    items: EntryItem[],
    applyTotalAsAmount: boolean,
    stockPriceUpdates?: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>,
    newStockItems?: StockItem[]
  ) => void;
  onClose: () => void;
}

function makeEmptyRow(): DraftItemRow {
  return {
    id: generateId('itm'),
    name: '',
    qtyRaw: '1',
    priceRaw: '',
    salePriceRaw: '',
  };
}

export const AddItemsSheet: React.FC<AddItemsSheetProps> = ({
  open,
  lang,
  accent = 'red',
  mode = 'sale',
  businessId = '',
  initialItems,
  initialNewStockItems = [],
  itemSuggestions = [],
  stockItems = [],
  ledgerEntries = [],
  supplierEntries = [],
  excludeEntryId,
  excludePurchaseEntryId,
  initialUpdatePriceStockIds = [],
  initialSalePriceUpdates = {},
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
    field: 'qty' | 'price' | 'salePrice';
  } | null>(null);
  const [isNameFocused, setIsNameFocused] = useState(false);
  const [activeNameRowId, setActiveNameRowId] = useState<string | null>(null);
  const [stockPickerRowId, setStockPickerRowId] = useState<string | null>(null);
  const [stockSearch, setStockSearch] = useState('');
  const stockSearchInputRef = useRef<HTMLInputElement | null>(null);
  const stockPickerOverlayRef = useRef<HTMLDivElement | null>(null);
  const newItemNameInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingNewItems, setPendingNewItems] = useState<StockItem[]>([]);
  const [createItemMode, setCreateItemMode] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('pcs');
  const [newItemIsCustomUnit, setNewItemIsCustomUnit] = useState(false);
  const [newItemCustomUnit, setNewItemCustomUnit] = useState('');
  const [newItemSize, setNewItemSize] = useState('');
  const [newItemSalePrice, setNewItemSalePrice] = useState('');
  const [newItemError, setNewItemError] = useState('');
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
    setCreateItemMode(false);
    setNewItemError('');
    setPendingNewItems(
      isPurchaseMode && initialNewStockItems.length > 0
        ? initialNewStockItems.map((it) => ({ ...it }))
        : []
    );
    if (nameBlurTimerRef.current !== null) {
      window.clearTimeout(nameBlurTimerRef.current);
      nameBlurTimerRef.current = null;
    }
    if (initialItems && initialItems.length > 0) {
      const stockLookup = new Map<string, StockItem>();
      if (isPurchaseMode) {
        for (const s of stockItems) {
          if (!s.deletedAt) stockLookup.set(s.id, s);
        }
        for (const s of initialNewStockItems) {
          if (!s.deletedAt) stockLookup.set(s.id, s);
        }
      }
      const seeded: DraftItemRow[] = initialItems.map((it) => {
        const cleanQty = normalizeDecimal(it.qty);
        const cleanPrice = normalizeDecimal(it.unitPrice);
        let salePriceRaw = '';
        if (isPurchaseMode && it.stockItemId) {
          const overrideSale = initialSalePriceUpdates[it.stockItemId];
          const existingSale = stockLookup.get(it.stockItemId)?.salePrice;
          if (typeof overrideSale === 'number' && Number.isFinite(overrideSale) && overrideSale > 0) {
            salePriceRaw = String(overrideSale);
          } else if (typeof existingSale === 'number' && Number.isFinite(existingSale) && existingSale > 0) {
            salePriceRaw = String(existingSale);
          }
        }
        return {
          id: it.id || generateId('itm'),
          name: it.name || '',
          qtyRaw: cleanQty > 0 ? String(cleanQty) : '1',
          priceRaw: cleanPrice > 0 ? String(cleanPrice) : '',
          salePriceRaw,
          stockItemId: it.stockItemId || undefined,
          // Preserve ONLY already-saved unitCost snapshot; never backfill from today's stock price.
          unitCost:
            !isPurchaseMode &&
            it.stockItemId &&
            typeof it.unitCost === 'number' &&
            Number.isFinite(it.unitCost) &&
            it.unitCost > 0
              ? it.unitCost
              : undefined,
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
          r.salePriceRaw,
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
        [first.name, first.qtyRaw, first.priceRaw, first.salePriceRaw, first.stockItemId || '', false],
      ]);
      setActiveTarget(null);
      setDiscardOpen(false);
      replaceNextRef.current = true;
    }
  }, [
    open,
    initialItems,
    initialNewStockItems,
    stockItems,
    isPurchaseMode,
    initialUpdatePriceStockIds,
    initialSalePriceUpdates,
  ]);

  const currentSnapshot = JSON.stringify(
    rows.map((r) => [
      r.name,
      r.qtyRaw,
      r.priceRaw,
      r.salePriceRaw,
      r.stockItemId || '',
      Boolean(updatePriceByRowId[r.id]),
    ])
  );
  const isDirty = open && currentSnapshot !== initialSnapshotRef.current;

  const requestClose = () => {
    handleBackOrCloseWithDirty(isDirty, () => setDiscardOpen(true), onClose);
  };

  const handleHeaderBack = () => {
    if (createItemMode) {
      setCreateItemMode(false);
      setNewItemError('');
      return;
    }
    if (stockPickerRowId !== null) {
      setStockPickerRowId(null);
      setStockSearch('');
      setCreateItemMode(false);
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
    open && stockPickerRowId !== null && !createItemMode && !discardOpen,
    BACK_PRIORITY.NESTED_KEYPAD + 5,
    () => {
      setStockPickerRowId(null);
      setStockSearch('');
    }
  );

  useBackHandler(
    open && stockPickerRowId !== null && createItemMode && !discardOpen,
    BACK_PRIORITY.NESTED_KEYPAD + 10,
    () => {
      setCreateItemMode(false);
      setNewItemError('');
    }
  );

  useVisualViewportFit(open && stockPickerRowId !== null, stockPickerOverlayRef);

  // Keep sheet fitted to visualViewport when the mobile on-screen keyboard opens
  useVisualViewportFit(open, sheetRef, undefined, scrollRef);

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

  const activeStockItems = useMemo(() => {
    const merged: StockItem[] = [];
    const seen = new Set<string>();
    for (const item of stockItems) {
      if (item.deletedAt || seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
    if (isPurchaseMode) {
      for (const item of pendingNewItems) {
        if (item.deletedAt || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [stockItems, pendingNewItems, isPurchaseMode]);

  const pendingNewItemIds = useMemo(
    () => new Set(pendingNewItems.map((it) => it.id)),
    [pendingNewItems]
  );

  const duplicateExistingItem = useMemo(() => {
    if (!open || !isPurchaseMode || !createItemMode) return null;
    if (!newItemName.trim()) return null;
    return findStockItemByNameAndSize(activeStockItems, {
      name: newItemName,
      size: newItemSize,
    });
  }, [open, isPurchaseMode, createItemMode, activeStockItems, newItemName, newItemSize]);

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
    if (createItemMode) {
      const timer = window.setTimeout(() => {
        newItemNameInputRef.current?.focus({ preventScroll: true });
      }, 40);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      stockSearchInputRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, stockPickerRowId, createItemMode]);

  const evalToDecimal = (raw: string): number => {
    const res = evaluateCalcExpression(raw);
    return res.valid && res.value !== null ? normalizeDecimal(Math.max(0, res.value)) : 0;
  };

  const computedRows = useMemo(() => {
    return rows.map((row) => {
      const qty = evalToDecimal(row.qtyRaw);
      const unitPrice = evalToDecimal(row.priceRaw);
      const salePrice = evalToDecimal(row.salePriceRaw);
      const total = normalizeDecimal(qty * unitPrice);
      return {
        ...row,
        qty,
        unitPrice,
        salePrice,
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

  const updateRowRaw = (
    rowId: string,
    field: 'qtyRaw' | 'priceRaw' | 'salePriceRaw',
    updater: (prev: string) => string
  ) => {
    setError('');
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: updater(r[field]) } : r))
    );
  };

  const getRawKeyForField = (field: 'qty' | 'price' | 'salePrice'): 'qtyRaw' | 'priceRaw' | 'salePriceRaw' => {
    if (field === 'qty') return 'qtyRaw';
    if (field === 'salePrice') return 'salePriceRaw';
    return 'priceRaw';
  };

  const activeRawValue = (() => {
    if (!activeTarget) return '';
    const row = rows.find((r) => r.id === activeTarget.rowId);
    if (!row) return '';
    return row[getRawKeyForField(activeTarget.field)];
  })();

  const handleKeypadPress = (key: DigiKeypadKey) => {
    if (!activeTarget) return;
    if (key === 'M+' || key === 'M-') return;
    const rawKey = getRawKeyForField(activeTarget.field);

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
        // Move to next numeric box (qty -> price -> [salePrice on linked purchase row] -> next row qty -> close keypad)
        const idx = rows.findIndex((r) => r.id === activeTarget.rowId);
        const curRow = idx >= 0 ? rows[idx] : undefined;
        if (activeTarget.field === 'qty') {
          replaceNextRef.current = true;
          setActiveTarget({ rowId: activeTarget.rowId, field: 'price' });
        } else if (
          activeTarget.field === 'price' &&
          isPurchaseMode &&
          Boolean(curRow?.stockItemId)
        ) {
          replaceNextRef.current = true;
          setActiveTarget({ rowId: activeTarget.rowId, field: 'salePrice' });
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

  const focusNumericCell = (rowId: string, field: 'qty' | 'price' | 'salePrice') => {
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
        const formattedSalePrice =
          isPurchaseMode &&
          typeof item.salePrice === 'number' &&
          Number.isFinite(item.salePrice) &&
          item.salePrice > 0
            ? String(item.salePrice)
            : '';
        const snapshotUnitCost =
          !isPurchaseMode &&
          typeof item.purchasePrice === 'number' &&
          Number.isFinite(item.purchasePrice) &&
          item.purchasePrice > 0
            ? item.purchasePrice
            : undefined;
        return {
          ...r,
          stockItemId: item.id,
          name: item.name,
          priceRaw: formattedPrice,
          salePriceRaw: formattedSalePrice,
          qtyRaw: '',
          unitCost: snapshotUnitCost,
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
    setCreateItemMode(false);
    setNewItemError('');
    // Focus qty cell so the user can type quantity (including decimals) immediately
    replaceNextRef.current = true;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveTarget({ rowId, field: 'qty' });
  };

  const openCreateNewItemForm = () => {
    const activeRow = stockPickerRowId
      ? rows.find((r) => r.id === stockPickerRowId)
      : undefined;
    const prefill = stockSearch.trim() || activeRow?.name.trim() || '';
    setNewItemName(prefill);
    setNewItemUnit('pcs');
    setNewItemIsCustomUnit(false);
    setNewItemCustomUnit('');
    setNewItemSize('');
    setNewItemSalePrice('');
    setNewItemError('');
    setCreateItemMode(true);
  };

  const handleCreateAndLinkNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockPickerRowId) return;
    const trimmedName = newItemName.trim();
    if (!trimmedName) {
      setNewItemError(ti.newItemNameRequired);
      newItemNameInputRef.current?.focus();
      return;
    }

    const effectiveUnit = newItemIsCustomUnit
      ? newItemCustomUnit.trim()
      : newItemUnit.trim();
    const parsedSale =
      newItemSalePrice.trim() !== '' ? parseFloat(newItemSalePrice) : undefined;
    const now = new Date().toISOString();
    const targetRow = rows.find((r) => r.id === stockPickerRowId);
    const existingPriceRaw = targetRow?.priceRaw?.trim() || '';
    const existingUnitPrice = existingPriceRaw ? evalToDecimal(existingPriceRaw) : 0;

    const createdItem: StockItem = {
      id: generateId('stk'),
      businessId,
      name: trimmedName,
      unit: effectiveUnit || undefined,
      size: newItemSize.trim() || undefined,
      openingQty: 0,
      purchasePrice: existingPriceRaw !== '' ? existingUnitPrice : undefined,
      salePrice:
        typeof parsedSale === 'number' && Number.isFinite(parsedSale) && parsedSale >= 0
          ? parsedSale
          : undefined,
      lowStockLimit: 5,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      restoredAt: null,
    };

    const rowId = stockPickerRowId;
    setPendingNewItems((prev) => [createdItem, ...prev]);
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        return {
          ...r,
          stockItemId: createdItem.id,
          name: createdItem.name,
          salePriceRaw:
            typeof createdItem.salePrice === 'number' && createdItem.salePrice > 0
              ? String(createdItem.salePrice)
              : '',
        };
      })
    );
    setUpdatePriceByRowId((prev) => {
      if (!prev[rowId]) return prev;
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
    setActiveNameRowId(null);
    setIsNameFocused(false);
    setCreateItemMode(false);
    setNewItemError('');
    setStockPickerRowId(null);
    setStockSearch('');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const existingQtyTrimmed = targetRow?.qtyRaw?.trim() || '';
    if (!existingQtyTrimmed || existingQtyTrimmed === '1') {
      replaceNextRef.current = true;
      setActiveTarget({ rowId, field: 'qty' });
    }
  };

  const handleUnlinkStockItem = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId
          ? { ...r, stockItemId: undefined, salePriceRaw: '', unitCost: undefined }
          : r
      )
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
    stockPriceUpdates: Array<{ stockItemId: string; purchasePrice?: number; salePrice?: number }>;
    newStockItems: StockItem[];
  } => {
    const validRows = computedRows.filter(
      (r) => r.name.trim().length > 0 || r.total > 0
    );
    const items: EntryItem[] = [];
    const priceUpdatesMap = new Map<string, { purchasePrice?: number; salePrice?: number }>();
    const pendingById = new Map<string, StockItem>();
    if (isPurchaseMode) {
      for (const s of pendingNewItems) {
        pendingById.set(s.id, { ...s, openingQty: 0 });
      }
    }
    const referencedNewIds = new Set<string>();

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
        if (
          !isPurchaseMode &&
          typeof r.unitCost === 'number' &&
          Number.isFinite(r.unitCost) &&
          r.unitCost > 0
        ) {
          built.unitCost = r.unitCost;
        }
        if (isPurchaseMode && pendingById.has(r.stockItemId)) {
          referencedNewIds.add(r.stockItemId);
          const draft = pendingById.get(r.stockItemId)!;
          const nextDraft: StockItem = { ...draft, openingQty: 0 };
          if (r.priceRaw.trim() !== '') {
            nextDraft.purchasePrice = unitPrice;
          }
          // Only set/update sale price if entered > 0 (blank never erases existing value)
          if (r.salePriceRaw.trim() !== '' && r.salePrice > 0) {
            nextDraft.salePrice = normalizeDecimal(r.salePrice);
          }
          pendingById.set(r.stockItemId, nextDraft);
        } else if (isPurchaseMode) {
          const existingUpdate = priceUpdatesMap.get(r.stockItemId) || {};
          let touched = false;
          if (updatePriceByRowId[r.id] && r.priceRaw.trim() !== '') {
            existingUpdate.purchasePrice = unitPrice;
            touched = true;
          }
          // Update sale price ONLY when user entered a value > 0 and changed it from current saved salePrice
          if (r.salePriceRaw.trim() !== '' && r.salePrice > 0) {
            const cleanSale = normalizeDecimal(r.salePrice);
            const savedItem = stockById.get(r.stockItemId);
            const prevSale =
              savedItem &&
              typeof savedItem.salePrice === 'number' &&
              Number.isFinite(savedItem.salePrice) &&
              savedItem.salePrice > 0
                ? normalizeDecimal(savedItem.salePrice)
                : undefined;
            if (prevSale === undefined || Math.abs(cleanSale - prevSale) > 0.0001) {
              existingUpdate.salePrice = cleanSale;
              touched = true;
            }
          }
          if (touched) {
            priceUpdatesMap.set(r.stockItemId, existingUpdate);
          }
        }
      }
      items.push(built);
    });

    const stockPriceUpdates = Array.from(priceUpdatesMap.entries()).map(
      ([stockItemId, upd]) => ({ stockItemId, ...upd })
    );
    const newStockItems = isPurchaseMode
      ? Array.from(referencedNewIds)
          .map((id) => pendingById.get(id))
          .filter((item): item is StockItem => Boolean(item))
      : [];
    return { items, stockPriceUpdates, newStockItems };
  };

  const handleUseTotal = () => {
    const { items: valid, stockPriceUpdates, newStockItems } = buildValidItems();
    if (valid.length === 0 || grandTotal <= 0) {
      setError(ti.errEmptyItems);
      return;
    }
    onSave(
      valid,
      true,
      isPurchaseMode ? stockPriceUpdates : undefined,
      isPurchaseMode ? newStockItems : undefined
    );
  };

  const handleSaveWithoutOverwrite = () => {
    const { items: valid, stockPriceUpdates, newStockItems } = buildValidItems();
    onSave(
      valid,
      false,
      isPurchaseMode ? stockPriceUpdates : undefined,
      isPurchaseMode ? newStockItems : undefined
    );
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
                {(isPurchaseMode || activeStockItems.length > 0) && (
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
                      setCreateItemMode(false);
                      setNewItemError('');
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

              {/* Typed supplier purchase line not linked to stock */}
              {isPurchaseMode && !linkedStockItem && row.name.trim().length > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#64748B]">
                  <Info className="w-3 h-3 shrink-0" />
                  <span>{ti.notAddedToStock}</span>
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

              {/* Optional Sale price / unit field below Price / unit (supplier purchases linked to stock or new item ONLY; never shown on customer bills) */}
              {isPurchaseMode && linkedStockItem && (() => {
                const effectivePurchasePrice =
                  row.priceRaw.trim() !== ''
                    ? row.unitPrice
                    : typeof linkedStockItem.purchasePrice === 'number' &&
                      Number.isFinite(linkedStockItem.purchasePrice)
                    ? linkedStockItem.purchasePrice
                    : 0;
                const showBelowCostWarning =
                  row.salePriceRaw.trim() !== '' &&
                  row.salePrice > 0 &&
                  effectivePurchasePrice > 0 &&
                  row.salePrice < effectivePurchasePrice;
                return (
                  <div className="space-y-1.5">
                    <div
                      ref={(el) => {
                        fieldElRefs.current[`${row.id}:salePrice`] = el;
                      }}
                      data-testid={`purchase-sale-price-field-${row.id}`}
                      className="min-w-0 scroll-mt-4 scroll-mb-6"
                    >
                      <CalcAmountBox
                        variant="compact"
                        accent={accent}
                        prefix="Rs."
                        decimal
                        label={ti.salePricePerUnitLabel}
                        rawValue={row.salePriceRaw}
                        active={
                          activeTarget?.rowId === row.id &&
                          activeTarget.field === 'salePrice'
                        }
                        placeholder="0"
                        onFocusField={() => focusNumericCell(row.id, 'salePrice')}
                        onClearField={() => {
                          if (
                            activeTarget?.rowId === row.id &&
                            activeTarget.field === 'salePrice'
                          ) {
                            replaceNextRef.current = false;
                          }
                          updateRowRaw(row.id, 'salePriceRaw', () => '');
                        }}
                        clearAriaLabel={t.gaveSheet.clearAmountAria}
                      />
                    </div>
                    {showBelowCostWarning && (
                      <div
                        role="alert"
                        data-testid={`purchase-sale-below-cost-warning-${row.id}`}
                        className="flex items-start gap-1.5 rounded-lg bg-[#FFFBEB] border border-[#FCD34D] px-2.5 py-1.5 text-[11px] font-semibold text-[#92400E]"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                        <span>{ti.salePriceBelowPurchaseWarning}</span>
                      </div>
                    )}
                  </div>
                );
              })()}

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

              {/* Opt-in checkbox to update saved item's purchasePrice (OFF by default; hidden for brand-new unsaved items whose price is taken automatically) */}
              {isPurchaseMode &&
                linkedStockItem &&
                !pendingNewItemIds.has(linkedStockItem.id) && (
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
            const rawKey = getRawKeyForField(activeTarget.field);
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
          ref={stockPickerOverlayRef}
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-label={createItemMode ? ti.newItemTitle : ti.stockPickerTitle}
          className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-md h-[88%] max-h-[88%] sm:h-[min(560px,85%)] sm:max-h-[85%] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white border border-[#DDE5E1] shadow-2xl overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#EBF0EE] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {createItemMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCreateItemMode(false);
                      setNewItemError('');
                    }}
                    aria-label={t.back}
                    className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-[#4A5D56] hover:bg-[#F1F5F3] shrink-0"
                  >
                    <BackIcon className="w-4 h-4" />
                  </button>
                ) : (
                  <Package className="w-4 h-4 text-[var(--theme-primary)] shrink-0" />
                )}
                <h3 className="text-sm sm:text-base font-bold text-[#0F1F1A] truncate">
                  {createItemMode ? ti.newItemTitle : ti.stockPickerTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStockPickerRowId(null);
                  setStockSearch('');
                  setCreateItemMode(false);
                  setNewItemError('');
                }}
                aria-label={t.close}
                className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-[#4A5D56] hover:bg-[#F1F5F3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createItemMode && isPurchaseMode ? (
              <form
                noValidate
                onSubmit={handleCreateAndLinkNewItem}
                className="flex-1 min-h-0 flex flex-col"
              >
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label
                        htmlFor="picker-new-item-name"
                        className="text-xs font-bold text-[#0F1F1A]"
                      >
                        {t.stock.nameLabel}
                      </label>
                      {newItemError && (
                        <span
                          role="alert"
                          className="text-[11px] font-bold text-[#B91C1C]"
                        >
                          {newItemError}
                        </span>
                      )}
                    </div>
                    <input
                      ref={newItemNameInputRef}
                      id="picker-new-item-name"
                      type="text"
                      dir="auto"
                      value={newItemName}
                      onChange={(e) => {
                        setNewItemName(e.target.value);
                        if (newItemError) setNewItemError('');
                      }}
                      placeholder={t.stock.namePlaceholder}
                      className={`w-full min-h-[38px] rounded-xl border px-3 text-sm text-[#0F1F1A] focus:outline-none ${
                        newItemError
                          ? 'border-[#B91C1C] focus:border-[#B91C1C]'
                          : 'border-[#CBD5E1] focus:border-[var(--theme-primary)]'
                      }`}
                    />
                  </div>

                  {duplicateExistingItem && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex items-start gap-1.5 text-xs text-amber-900 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span className="leading-snug">
                          {ti.newItemDuplicatePrompt(
                            duplicateExistingItem.name,
                            duplicateExistingItem.size
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectStockItem(stockPickerRowId, duplicateExistingItem)
                        }
                        className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition"
                      >
                        {ti.useExistingItemBtn}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="picker-new-item-unit"
                        className="block text-[11px] font-semibold text-[#4A5D56] mb-1"
                      >
                        {t.stock.unitLabel}
                      </label>
                      <select
                        id="picker-new-item-unit"
                        value={newItemIsCustomUnit ? 'custom' : newItemUnit}
                        onChange={(e) => {
                          if (e.target.value === 'custom') {
                            setNewItemIsCustomUnit(true);
                          } else {
                            setNewItemIsCustomUnit(false);
                            setNewItemUnit(e.target.value);
                          }
                        }}
                        className="w-full min-h-[38px] rounded-xl border border-[#CBD5E1] px-2 text-sm bg-white text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                      >
                        {PRESET_UNITS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {t.stock.units?.[p.id] || p.labelEn}
                          </option>
                        ))}
                        <option value="custom">+ {t.stock.customUnitLabel}</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="picker-new-item-size"
                        className="block text-[11px] font-semibold text-[#4A5D56] mb-1 truncate"
                      >
                        {ti.newItemSizeOptional}
                      </label>
                      <input
                        id="picker-new-item-size"
                        type="text"
                        dir="auto"
                        value={newItemSize}
                        onChange={(e) => setNewItemSize(e.target.value)}
                        placeholder={t.stock.sizePlaceholder}
                        className="w-full min-h-[38px] rounded-xl border border-[#CBD5E1] px-2.5 text-sm text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                      />
                    </div>
                  </div>

                  {newItemIsCustomUnit && (
                    <input
                      type="text"
                      dir="auto"
                      value={newItemCustomUnit}
                      onChange={(e) => setNewItemCustomUnit(e.target.value)}
                      placeholder={t.stock.customUnitPlaceholder}
                      className="w-full min-h-[36px] rounded-xl border border-[#CBD5E1] px-2.5 text-sm text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  )}

                  <div>
                    <label
                      htmlFor="picker-new-item-sale-price"
                      className="block text-[11px] font-semibold text-[#4A5D56] mb-1"
                    >
                      {ti.newItemSalePriceOptional}
                    </label>
                    <input
                      id="picker-new-item-sale-price"
                      type="number"
                      step="any"
                      min="0"
                      inputMode="decimal"
                      dir="ltr"
                      value={newItemSalePrice}
                      onChange={(e) => setNewItemSalePrice(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[38px] rounded-xl border border-[#CBD5E1] px-3 text-sm font-num text-left text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>
                </div>

                <div className="shrink-0 px-3.5 py-2 pb-safe border-t border-[#EBF0EE] bg-white flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateItemMode(false);
                      setNewItemError('');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F1F5F3]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-5 rounded-xl bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white text-sm font-bold shadow-sm transition"
                  >
                    {t.save}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="px-3.5 py-2 border-b border-[#EBF0EE] space-y-2 shrink-0">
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

                  {isPurchaseMode && (
                    <button
                      type="button"
                      onClick={openCreateNewItemForm}
                      className="w-full min-h-[38px] px-3 rounded-xl border border-dashed border-[var(--theme-primary)] bg-[var(--theme-primary-soft)]/50 text-[var(--theme-primary)] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[var(--theme-primary-soft)] transition"
                    >
                      <span>{ti.newItemBtn}</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#F1F5F3]">
                  {filteredStockPickerItems.length === 0 ? (
                    <div className="p-5 text-center space-y-3">
                      <p className="text-sm text-[#64748B]">{ti.noStockMatches}</p>
                    </div>
                  ) : (
                    filteredStockPickerItems.map((item) => {
                      const avail = stockAvailableMap.get(item.id) ?? 0;
                      const unitLabel = item.unit
                        ? t.stock.units?.[item.unit] || item.unit
                        : '';
                      const lowLimit =
                        typeof item.lowStockLimit === 'number' &&
                        Number.isFinite(item.lowStockLimit)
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
                                <span className="text-[#64748B] truncate">
                                  • {item.company}
                                </span>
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
              </>
            )}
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
