declare global {
  interface Window {
    __qkSplashStart?: number;
  }
}

let dismissed = false;

/**
 * Moves the pre-rendered #qk-splash out of #root onto document.body right before
 * React mounts into #root, keeping the splash visible while IndexedDB loads and
 * allowing the first screen to render underneath.
 */
export function preserveStartupSplash(): void {
  if (typeof document === 'undefined') return;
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
 * Removes #qk-splash immediately with no animation once the database and first screen are ready.
 */
export function dismissStartupSplash(): void {
  if (dismissed || typeof document === 'undefined') return;
  dismissed = true;

  const splashEl = document.getElementById('qk-splash');
  if (splashEl) {
    splashEl.remove();
  }
  const styleEl = document.getElementById('qk-splash-styles');
  if (styleEl) {
    styleEl.remove();
  }
}
