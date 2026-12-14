declare global {
  interface Window {
    __qkSplashStart?: number;
  }
}

const MIN_SPLASH_MS = 400;
const FADE_OUT_MS = 200;

let fallbackStart = Date.now();
let dismissed = false;

/**
 * Moves the pre-rendered #qk-splash out of #root onto document.body right before
 * React mounts into #root, keeping the splash visible while IndexedDB loads and
 * allowing the first screen to render underneath before fading out smoothly.
 */
export function preserveStartupSplash(): void {
  if (typeof document === 'undefined') return;
  fallbackStart = window.__qkSplashStart ?? Date.now();
  const rootEl = document.getElementById('root');
  const splashEl = document.getElementById('qk-splash');
  if (splashEl && rootEl && splashEl.parentElement === rootEl) {
    document.body.appendChild(splashEl);
  }
}

export function hasStartupSplash(): boolean {
  return typeof document !== 'undefined' && Boolean(document.getElementById('qk-splash'));
}

/**
 * Dismisses #qk-splash once the database and first screen are ready.
 * Ensures at least 400ms total display time to avoid a flash, then fades out
 * in 200ms (or removes immediately when prefers-reduced-motion is enabled).
 */
export function dismissStartupSplash(): void {
  if (dismissed || typeof document === 'undefined') return;
  dismissed = true;

  const splashEl = document.getElementById('qk-splash');
  if (!splashEl) return;

  const startTime = window.__qkSplashStart ?? fallbackStart;
  const elapsed = Math.max(0, Date.now() - startTime);
  const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);

  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cleanup = () => {
    splashEl.remove();
    const styleEl = document.getElementById('qk-splash-styles');
    if (styleEl) styleEl.remove();
  };

  const triggerHide = () => {
    if (reducedMotion) {
      cleanup();
      return;
    }
    splashEl.classList.add('qk-splash--hide');
    window.setTimeout(cleanup, FADE_OUT_MS + 20);
  };

  window.requestAnimationFrame(() => {
    if (remaining === 0) {
      triggerHide();
    } else {
      window.setTimeout(triggerHide, remaining);
    }
  });
}
