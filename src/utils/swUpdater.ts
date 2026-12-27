import { registerSW } from 'virtual:pwa-register';

export type SwUpdateStatus = 'idle' | 'ready' | 'applying' | 'error';

export interface SwUpdateState {
  status: SwUpdateStatus;
  dismissed: boolean;
}

type StateListener = (state: SwUpdateState) => void;
type BoolListener = (updateAvailable: boolean) => void;

const APPLY_TIMEOUT_MS = 8000;

let state: SwUpdateState = { status: 'idle', dismissed: false };
let initialized = false;
let hadControllerOnInit = false;
let isApplyingUpdate = false;
let hasReloaded = false;
let postponedThisSession = false;
let applyTimeoutId: number | null = null;
let currentRegistration: ServiceWorkerRegistration | null = null;
const stateListeners = new Set<StateListener>();
const boolListeners = new Set<BoolListener>();

function clearApplyTimeout() {
  if (applyTimeoutId !== null) {
    window.clearTimeout(applyTimeoutId);
    applyTimeoutId = null;
  }
}

function notifyListeners() {
  const snapshot: SwUpdateState = { ...state };
  const boolVal = snapshot.status === 'ready' || snapshot.status === 'error';
  for (const fn of stateListeners) {
    fn(snapshot);
  }
  for (const fn of boolListeners) {
    fn(boolVal);
  }
}

function setState(next: Partial<SwUpdateState>) {
  const merged: SwUpdateState = {
    status: next.status ?? state.status,
    dismissed: next.dismissed ?? state.dismissed,
  };
  if (merged.status === state.status && merged.dismissed === state.dismissed) {
    return;
  }
  state = merged;
  notifyListeners();
}

/**
 * Returns true ONLY when:
 * 1) The page already had an active controlling service worker (never on first load),
 * 2) A distinct new service worker is genuinely waiting (`state === 'installed'`) to activate,
 * 3) We are not already reloading.
 */
function hasRealWaitingWorker(reg: ServiceWorkerRegistration | null): boolean {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (!hadControllerOnInit || hasReloaded) return false;
  const controller = navigator.serviceWorker.controller;
  if (!controller) return false;
  const waiting = reg?.waiting;
  if (!waiting) return false;
  if (waiting.state !== 'installed') return false;
  if (waiting === controller) return false;
  return true;
}

function syncWaitingState(reg: ServiceWorkerRegistration | null, revealIfWaiting = false) {
  if (reg) {
    currentRegistration = reg;
  }
  if (isApplyingUpdate) {
    return;
  }
  const waitingNow = hasRealWaitingWorker(currentRegistration);
  const canReveal = revealIfWaiting && !postponedThisSession;
  if (waitingNow) {
    if (state.status === 'error') {
      if (canReveal) {
        setState({ dismissed: false });
      }
      return;
    }
    setState({
      status: 'ready',
      dismissed: canReveal ? false : postponedThisSession ? true : state.dismissed,
    });
  } else if (state.status !== 'idle') {
    setState({ status: 'idle', dismissed: false });
  }
}

function reloadOnce() {
  if (hasReloaded) return;
  hasReloaded = true;
  clearApplyTimeout();
  setState({ status: 'idle', dismissed: true });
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
        syncWaitingState(currentRegistration, true);
      } else {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => syncWaitingState(reg || null, true))
          .catch(() => {
            // Ignore registration lookup failures
          });
      }
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      currentRegistration = registration;
      syncWaitingState(registration, true);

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
          // Bring back the full-screen prompt when reopened/foregrounded with a waiting update
          syncWaitingState(currentRegistration, true);
          checkForUpdate();
        }
      });

      window.addEventListener('online', checkForUpdate);
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
    },
  });
}

export function getSwUpdateState(): SwUpdateState {
  return { ...state };
}

export function isSwUpdateAvailable(): boolean {
  return state.status === 'ready' || state.status === 'error';
}

export function isSwUpdateWaitingOrApplying(): boolean {
  return state.status === 'ready' || state.status === 'applying' || state.status === 'error';
}

export function subscribeSwUpdateState(listener: StateListener): () => void {
  stateListeners.add(listener);
  listener({ ...state });
  return () => {
    stateListeners.delete(listener);
  };
}

export function subscribeSwUpdate(listener: BoolListener): () => void {
  boolListeners.add(listener);
  listener(isSwUpdateAvailable());
  return () => {
    boolListeners.delete(listener);
  };
}

export function dismissSwUpdate(): void {
  if (state.status === 'applying') return;
  postponedThisSession = true;
  setState({ dismissed: true });
}

/**
 * Triggers activation of the waiting service worker and reloads once.
 * Never touches IndexedDB, localStorage, or user data.
 * On failure or timeout, switches to `error` so the user can retry or continue using the app.
 */
export async function applySwUpdate(): Promise<void> {
  if (isApplyingUpdate || hasReloaded) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    setState({ status: 'error', dismissed: false });
    return;
  }

  isApplyingUpdate = true;
  clearApplyTimeout();
  setState({ status: 'applying', dismissed: false });

  try {
    const reg =
      currentRegistration ||
      (await navigator.serviceWorker.getRegistration().catch(() => undefined)) ||
      null;
    const waiting = reg?.waiting || null;

    if (!waiting) {
      isApplyingUpdate = false;
      setState({ status: 'error', dismissed: false });
      return;
    }

    if (waiting.state === 'activated') {
      reloadOnce();
      return;
    }

    if (waiting.state !== 'installed') {
      isApplyingUpdate = false;
      setState({ status: 'error', dismissed: false });
      return;
    }

    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') {
        // controllerchange normally fires first; fallback guarantees a single reload
        window.setTimeout(reloadOnce, 300);
      } else if (waiting.state === 'redundant') {
        clearApplyTimeout();
        isApplyingUpdate = false;
        setState({ status: 'error', dismissed: false });
      }
    });

    applyTimeoutId = window.setTimeout(() => {
      if (!hasReloaded && isApplyingUpdate) {
        isApplyingUpdate = false;
        setState({ status: 'error', dismissed: false });
      }
    }, APPLY_TIMEOUT_MS);

    waiting.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    clearApplyTimeout();
    isApplyingUpdate = false;
    setState({ status: 'error', dismissed: false });
  }
}
