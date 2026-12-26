import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Keeps a full-screen sheet/overlay fitted to window.visualViewport when the
 * mobile on-screen keyboard opens, and scrolls any focused editable input into view.
 */
export function useVisualViewportFit(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  scrollIntoView?: (el: HTMLElement) => void
): void {
  useEffect(() => {
    if (!open) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const el = containerRef.current;
    if (!vv || !el) return;

    const applyViewport = () => {
      const node = containerRef.current;
      if (!node) return;
      if (vv.height < window.innerHeight - 20) {
        node.style.height = `${Math.round(vv.height)}px`;
        node.style.top = `${Math.round(vv.offsetTop)}px`;
        node.style.bottom = 'auto';
      } else {
        node.style.height = '';
        node.style.top = '';
        node.style.bottom = '';
      }
      const focused = document.activeElement;
      if (
        focused instanceof HTMLElement &&
        node.contains(focused) &&
        (focused.tagName === 'INPUT' || focused.tagName === 'TEXTAREA' || focused.tagName === 'SELECT')
      ) {
        if (scrollIntoView) {
          scrollIntoView(focused);
        } else if (typeof focused.scrollIntoView === 'function') {
          focused.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }
    };

    applyViewport();
    vv.addEventListener('resize', applyViewport);
    vv.addEventListener('scroll', applyViewport);
    return () => {
      vv.removeEventListener('resize', applyViewport);
      vv.removeEventListener('scroll', applyViewport);
      if (el) {
        el.style.height = '';
        el.style.top = '';
        el.style.bottom = '';
      }
    };
  }, [open, containerRef, scrollIntoView]);
}
