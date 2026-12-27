import { useCallback, useEffect, useRef } from 'react';

interface UseListArrowNavigationOptions {
  /** Number of rendered list items */
  itemCount: number;
  /** Ref to the optional search input above the list */
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  /** Enable listening when focus is outside inputs and no dialog is open (for page-level lists) */
  allowGlobalKeys?: boolean;
  /** Whether a dialog/modal is currently open above this screen */
  blocked?: boolean;
}

/**
 * Provides desktop Up/Down arrow navigation through customer, supplier, and
 * search lists. Moving focus to a row button lets native Enter open it and
 * displays a crisp visible focus ring.
 */
export function useListArrowNavigation({
  itemCount,
  searchInputRef,
  allowGlobalKeys = false,
  blocked = false,
}: UseListArrowNavigationOptions) {
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const itemCountRef = useRef(itemCount);
  itemCountRef.current = itemCount;

  const setRowRef = useCallback((index: number) => {
    return (el: HTMLButtonElement | null) => {
      rowRefs.current[index] = el;
    };
  }, []);

  const focusRow = useCallback((index: number) => {
    const count = itemCountRef.current;
    if (count <= 0) return;
    const clamped = Math.max(0, Math.min(count - 1, index));
    const el = rowRefs.current[clamped];
    if (el) {
      el.focus({ preventScroll: true });
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest' });
      }
    }
  }, []);

  const onSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowDown' && itemCountRef.current > 0) {
        e.preventDefault();
        focusRow(0);
      } else if (e.key === 'ArrowUp' && itemCountRef.current > 0) {
        e.preventDefault();
        focusRow(itemCountRef.current - 1);
      }
    },
    [focusRow]
  );

  const onRowKeyDown = useCallback(
    (index: number) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        if (index + 1 < itemCountRef.current) {
          focusRow(index + 1);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        if (index > 0) {
          focusRow(index - 1);
        } else if (searchInputRef?.current) {
          searchInputRef.current.focus({ preventScroll: true });
        }
      }
    },
    [focusRow, searchInputRef]
  );

  useEffect(() => {
    if (!allowGlobalKeys || blocked) return;
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (itemCountRef.current <= 0) return;

      const active = document.activeElement as HTMLElement | null;
      if (active) {
        if (active.isContentEditable) return;
        const tag = active.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        // If already focused inside a row button, let onRowKeyDown handle it.
        if (rowRefs.current.includes(active as HTMLButtonElement)) return;
      }

      e.preventDefault();
      if (e.key === 'ArrowDown') {
        focusRow(0);
      } else {
        focusRow(itemCountRef.current - 1);
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [allowGlobalKeys, blocked, focusRow]);

  return {
    setRowRef,
    onSearchKeyDown,
    onRowKeyDown,
  };
}
