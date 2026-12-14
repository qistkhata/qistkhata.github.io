import { registerSW } from 'virtual:pwa-register';

type Listener = (updateAvailable: boolean) => void;

let updateReady = false;
let initialized = false;
let hadControllerOnInit = false;
let isApplyingUpdate = false;
let hasReloaded = false;
let currentRegistration: ServiceWorkerRegistration | null = null;
const listeners = new Set<Listener>();

function notifyListeners() {
  for (const fn of listeners) {
    fn(updateReady);
  }
}

function setUpdateReady(next: boolean) {
  if (updateReady === next) return;
  updateReady = next;
  notifyListeners();
}

/**
 * Returns true ONLY when:
 * 1) The page already had an active controlling service worker (never on first load),
 * 2) A distinct new service worker is genuinely waiting (`state === 'installed'`) to activate,
 * 3) We are not already applying an update / reloading.
 */
function hasRealWaitingWorker(reg: ServiceWorkerRegistration | null): boolean {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (!hadControllerOnInit || isApplyingUpdate || hasReloaded) return false;
  const controller = navigator.serviceWorker.controller;
  if (!controller) return false;
  const waiting = reg?.waiting;
  if (!waiting) return false;
  if (waiting.state !== 'installed') return false;
  if (waiting === controller) return false;
  return true;
}

function syncWaitingState(reg: ServiceWorkerRegistration | null) {
  if (reg) {
    currentRegistration = reg;
  }
  setUpdateReady(hasRealWaitingWorker(currentRegistration));
}

function reloadOnce() {
  if (hasReloaded) return;
  hasReloaded = true;
  setUpdateReady(false);
  window.location.reload();
}

export function initSwUpdater(): void {
  if (initialized) return;
  initialized = true;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  hadControllerOnInit = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isApplyingUpdate) {
      reloadOnce();
      return;
    }
    syncWaitingState(currentRegistration);
  });

  registerSW({
    immediate: true,
    onNeedRefresh() {
      if (currentRegistration) {
        syncWaitingState(currentRegistration);
      } else {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => syncWaitingState(reg || null))
          .catch(() => {
            // Ignore registration lookup failures
          });
      }
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      currentRegistration = registration;
      syncWaitingState(registration);

      const watchInstallingWorker = (worker: ServiceWorker | null) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          syncWaitingState(registration);
        });
      };

      if (registration.installing) {
        watchInstallingWorker(registration.installing);
      }
      if (registration.waiting) {
        watchInstallingWorker(registration.waiting);
      }

      registration.addEventListener('updatefound', () => {
        watchInstallingWorker(registration.installing);
      });

      const checkForUpdate = () => {
        if (navigator.onLine && !isApplyingUpdate) {
          registration.update().catch(() => {
            // Ignore transient offline/network update check failures
          });
        }
      };

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      });

      window.addEventListener('online', checkForUpdate);
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
    },
  });
}

export function isSwUpdateAvailable(): boolean {
  return updateReady;
}

export function subscribeSwUpdate(listener: Listener): () => void {
  listeners.add(listener);
  listener(updateReady);
  return () => {
    listeners.delete(listener);
  };
}

export async function applySwUpdate(): Promise<void> {
  if (isApplyingUpdate || hasReloaded) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  const reg =
    currentRegistration ||
    (await navigator.serviceWorker.getRegistration().catch(() => undefined)) ||
    null;
  const waiting = reg?.waiting || null;

  setUpdateReady(false);

  if (!waiting || waiting.state !== 'installed') {
    return;
  }

  isApplyingUpdate = true;

  waiting.addEventListener('statechange', () => {
    if (waiting.state === 'activated') {
      // controllerchange normally fires first; fallback guarantees a single reload
      window.setTimeout(reloadOnce, 300);
    } else if (waiting.state === 'redundant') {
      isApplyingUpdate = false;
      syncWaitingState(reg);
    }
  });

  waiting.postMessage({ type: 'SKIP_WAITING' });
}
