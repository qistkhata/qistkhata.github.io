import { useCallback, useEffect, useRef, useState } from 'react';

function detectCompactDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(max-width: 767px)').matches
  );
}

/**
 * Scrolls `target` cleanly into the unobscured area of `scrollContainer`,
 * accounting for an overlaid bottom keypad panel (`occludedBottomPx`) and
 * an optional sticky header/display (`occludedTopPx`).
 */
export function scrollElementIntoVisibleArea(
  scrollContainer: HTMLElement | null,
  target: HTMLElement | null,
  occludedBottomPx: number,
  occludedTopPx = 0,
  margin = 10
): void {
  if (!scrollContainer || !target) return;
  const containerRect = scrollContainer.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const visibleTop = containerRect.top + occludedTopPx + margin;
  const visibleBottom = containerRect.bottom - occludedBottomPx - margin;

  if (visibleBottom <= visibleTop) return;

  if (targetRect.bottom > visibleBottom) {
    scrollContainer.scrollBy({
      top: targetRect.bottom - visibleBottom,
      behavior: 'smooth',
    });
  } else if (targetRect.top < visibleTop) {
    scrollContainer.scrollBy({
      top: targetRect.top - visibleTop,
      behavior: 'smooth',
    });
  }
}

/**
 * Manages the hideable calculator keypad on phones and tablets
 * (`(pointer: coarse)` or viewport width < 768px).
 * On wide desktop screens with a fine pointer, the keypad stays always visible.
 */
export function useHideableKeypad(initialOpen = true) {
  const [isCompactDevice, setIsCompactDevice] = useState<boolean>(() => detectCompactDevice());
  const [keypadOpen, setKeypadOpen] = useState<boolean>(initialOpen);
  const [keypadHeight, setKeypadHeight] = useState<number>(352);
  const keypadPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const narrowMq = window.matchMedia('(max-width: 767px)');

    const update = () => setIsCompactDevice(coarseMq.matches || narrowMq.matches);
    update();

    const add = (mq: MediaQueryList) => {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(update);
      }
    };
    const remove = (mq: MediaQueryList) => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', update);
      } else if (typeof mq.removeListener === 'function') {
        mq.removeListener(update);
      }
    };

    add(coarseMq);
    add(narrowMq);
    return () => {
      remove(coarseMq);
      remove(narrowMq);
    };
  }, []);

  const effectiveKeypadOpen = isCompactDevice ? keypadOpen : true;

  useEffect(() => {
    if (!isCompactDevice || !keypadOpen) return;
    const el = keypadPanelRef.current;
    if (!el) return;

    const measure = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setKeypadHeight(h);
    };

    measure();

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isCompactDevice, keypadOpen]);

  const showKeypad = useCallback(() => setKeypadOpen(true), []);
  const hideKeypad = useCallback(() => setKeypadOpen(false), []);

  return {
    isCompactDevice,
    keypadOpen,
    effectiveKeypadOpen,
    keypadHeight,
    keypadPanelRef,
    setKeypadOpen,
    showKeypad,
    hideKeypad,
  };
}
