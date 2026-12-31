import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

const KEYBOARD_OPEN_THRESHOLD_PX = 120;
const KEYBOARD_SETTLE_DELAY_MS = 80;
const FOCUS_OPEN_GRACE_MS = 450;

function isEditableElement(el: Element | null): el is HTMLElement {
  return (
    el instanceof HTMLElement &&
    (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')
  );
}

function isTextKeyboardInput(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    const input = el as HTMLInputElement;
    if (input.readOnly || input.disabled) return false;
    if (input.getAttribute('inputmode')?.toLowerCase() === 'none') return false;
    const type = (input.type || 'text').toLowerCase();
    return (
      type !== 'button' &&
      type !== 'checkbox' &&
      type !== 'radio' &&
      type !== 'submit' &&
      type !== 'reset' &&
      type !== 'file' &&
      type !== 'range' &&
      type !== 'color' &&
      type !== 'hidden'
    );
  }
  return false;
}

function getScrollParentWithin(
  el: HTMLElement,
  boundary: HTMLElement
): HTMLElement | null {
  let curr: HTMLElement | null = el.parentElement;
  while (curr && curr !== boundary && boundary.contains(curr)) {
    const style = window.getComputedStyle(curr);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      curr.scrollHeight > curr.clientHeight
    ) {
      return curr;
    }
    curr = curr.parentElement;
  }
  return null;
}

function scrollFocusedIntoContainerOnce(
  target: HTMLElement,
  container: HTMLElement,
  explicitScrollContainer?: HTMLElement | null
): void {
  const scroller =
    explicitScrollContainer && container.contains(explicitScrollContainer)
      ? explicitScrollContainer
      : getScrollParentWithin(target, container);
  if (!scroller) return;

  const sRect = scroller.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  const margin = 16;

  if (tRect.top < sRect.top + margin) {
    scroller.scrollTo({
      top: Math.max(0, scroller.scrollTop + (tRect.top - sRect.top) - margin),
      behavior: 'auto',
    });
  } else if (tRect.bottom > sRect.bottom - margin) {
    scroller.scrollTo({
      top: Math.max(0, scroller.scrollTop + (tRect.bottom - sRect.bottom) + margin),
      behavior: 'auto',
    });
  }
}

/**
 * Keeps a full-screen sheet/overlay fitted to window.visualViewport when the
 * mobile on-screen keyboard opens, and scrolls a focused editable input into
 * its inner scroll container at most once per focus session (never shaking on
 * repeated resize/scroll events or shifting a fixed header).
 */
export function useVisualViewportFit(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  scrollIntoView?: (el: HTMLElement) => void,
  scrollContainerRef?: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    if (!open) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const el = containerRef.current;
    if (!vv || !el) return;

    let baselineHeight = Math.max(window.innerHeight, vv.height);
    let lastWidth = window.innerWidth;
    let lastScrolledEl: HTMLElement | null = null;
    let wasKeyboardOpen = false;
    let settleTimer: number | null = null;

    const clearSettleTimer = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const resetStyles = (node: HTMLElement) => {
      node.style.height = '';
      node.style.top = '';
      node.style.bottom = '';
    };

    const scrollOnceIfNeeded = (node: HTMLElement) => {
      if (!wasKeyboardOpen) {
        lastScrolledEl = null;
        return;
      }
      const focused = document.activeElement;
      if (!isEditableElement(focused) || !node.contains(focused)) {
        lastScrolledEl = null;
        return;
      }
      if (lastScrolledEl === focused) return;
      lastScrolledEl = focused;
      if (scrollIntoView) {
        scrollIntoView(focused);
      } else {
        scrollFocusedIntoContainerOnce(
          focused,
          node,
          scrollContainerRef?.current ?? null
        );
      }
    };

    const scheduleScrollOnce = () => {
      clearSettleTimer();
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        const node = containerRef.current;
        if (node) scrollOnceIfNeeded(node);
      }, KEYBOARD_SETTLE_DELAY_MS);
    };

    const applyViewport = () => {
      const node = containerRef.current;
      if (!node) return;

      const curWidth = window.innerWidth;
      if (Math.abs(curWidth - lastWidth) > 50) {
        lastWidth = curWidth;
        baselineHeight = Math.max(window.innerHeight, vv.height);
      } else if (
        !isEditableElement(document.activeElement) &&
        vv.height >= window.innerHeight - 20
      ) {
        baselineHeight = Math.max(window.innerHeight, vv.height);
      } else if (vv.height > baselineHeight) {
        baselineHeight = Math.max(window.innerHeight, vv.height);
      }

      const shrunkByLayout = window.innerHeight - vv.height;
      const shrunkByBaseline = baselineHeight - vv.height;
      const keyboardOpen =
        shrunkByLayout > 20 || shrunkByBaseline > KEYBOARD_OPEN_THRESHOLD_PX;

      if (shrunkByLayout > 20) {
        const pos = window.getComputedStyle(node).position;
        node.style.height = `${Math.round(vv.height)}px`;
        if (pos === 'fixed' || pos === 'absolute') {
          node.style.top = `${Math.round(vv.offsetTop)}px`;
          node.style.bottom = 'auto';
        }
      } else {
        resetStyles(node);
      }

      if (wasKeyboardOpen && !keyboardOpen) {
        clearSettleTimer();
        lastScrolledEl = null;
      }
      const justOpened = !wasKeyboardOpen && keyboardOpen;
      wasKeyboardOpen = keyboardOpen;

      if (keyboardOpen) {
        const focused = document.activeElement;
        if (
          isEditableElement(focused) &&
          node.contains(focused) &&
          focused !== lastScrolledEl &&
          (justOpened || settleTimer !== null)
        ) {
          scheduleScrollOnce();
        }
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const node = containerRef.current;
      if (!node) return;
      if (
        isEditableElement(e.target as Element | null) &&
        e.target !== lastScrolledEl &&
        wasKeyboardOpen
      ) {
        scheduleScrollOnce();
      }
    };

    const handleFocusOut = (e: FocusEvent) => {
      if (e.target === lastScrolledEl) {
        lastScrolledEl = null;
        clearSettleTimer();
      }
    };

    applyViewport();
    vv.addEventListener('resize', applyViewport);
    vv.addEventListener('scroll', applyViewport);
    el.addEventListener('focusin', handleFocusIn);
    el.addEventListener('focusout', handleFocusOut);
    return () => {
      clearSettleTimer();
      vv.removeEventListener('resize', applyViewport);
      vv.removeEventListener('scroll', applyViewport);
      el.removeEventListener('focusin', handleFocusIn);
      el.removeEventListener('focusout', handleFocusOut);
      resetStyles(el);
    };
  }, [open, containerRef, scrollIntoView, scrollContainerRef]);
}

/**
 * Tracks whether the mobile on-screen keyboard is open via window.visualViewport
 * height shrinkage against a width-keyed baseline, with a brief focus grace period
 * so floating bottom buttons hide immediately on input tap without flashing.
 */
export function useIsKeyboardOpen(enabled: boolean): boolean {
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsKeyboardOpen(false);
      return;
    }

    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) {
      const syncFallback = () => {
        setIsKeyboardOpen(isTextKeyboardInput(document.activeElement));
      };
      syncFallback();
      document.addEventListener('focusin', syncFallback);
      document.addEventListener('focusout', syncFallback);
      return () => {
        document.removeEventListener('focusin', syncFallback);
        document.removeEventListener('focusout', syncFallback);
      };
    }

    let baselineHeight = Math.max(window.innerHeight, vv.height);
    let lastWidth = window.innerWidth;
    let vvKeyboardOpen = false;
    let focusGraceActive = false;
    let graceTimer: number | null = null;

    const clearGrace = () => {
      if (graceTimer !== null) {
        window.clearTimeout(graceTimer);
        graceTimer = null;
      }
      focusGraceActive = false;
    };

    const emit = () => {
      const next = vvKeyboardOpen || focusGraceActive;
      setIsKeyboardOpen((prev) => (prev === next ? prev : next));
    };

    const updateViewport = () => {
      const curWidth = window.innerWidth;
      if (Math.abs(curWidth - lastWidth) > 50) {
        lastWidth = curWidth;
        baselineHeight = Math.max(window.innerHeight, vv.height);
      } else if (
        !isEditableElement(document.activeElement) &&
        vv.height >= window.innerHeight - 20
      ) {
        baselineHeight = Math.max(window.innerHeight, vv.height);
      } else if (vv.height > baselineHeight) {
        baselineHeight = Math.max(window.innerHeight, vv.height);
      }

      const openNow =
        baselineHeight - vv.height > KEYBOARD_OPEN_THRESHOLD_PX ||
        window.innerHeight - vv.height > KEYBOARD_OPEN_THRESHOLD_PX;

      if (vvKeyboardOpen && !openNow) {
        // Keyboard just closed: clear any pending focus grace immediately so UI restores right away
        clearGrace();
      } else if (!vvKeyboardOpen && openNow) {
        // Real keyboard height confirmed
        clearGrace();
      }

      vvKeyboardOpen = openNow;
      emit();
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (!isTextKeyboardInput(e.target as Element | null)) return;
      if (vvKeyboardOpen) return;
      clearGrace();
      focusGraceActive = true;
      emit();
      graceTimer = window.setTimeout(() => {
        graceTimer = null;
        focusGraceActive = false;
        emit();
      }, FOCUS_OPEN_GRACE_MS);
    };

    const handleFocusOut = () => {
      window.setTimeout(() => {
        if (!isTextKeyboardInput(document.activeElement)) {
          clearGrace();
          emit();
        }
      }, 0);
    };

    updateViewport();
    vv.addEventListener('resize', updateViewport);
    vv.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      clearGrace();
      vv.removeEventListener('resize', updateViewport);
      vv.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [enabled]);

  return isKeyboardOpen;
}
