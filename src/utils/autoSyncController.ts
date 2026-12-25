export const AUTO_SYNC_DEBOUNCE_MS = 30_000;

export interface AutoSyncControllerDeps {
  canRun: () => boolean;
  runSync: () => Promise<void>;
  onError?: (err: unknown) => void;
  debounceMs?: number;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
}

export interface AutoSyncController {
  /** Triggered on app open or when coming back online. */
  triggerImmediate: () => void;
  /** Triggered whenever local data changes; debounced ~30s after the last change. */
  notifyChange: () => void;
  /** Called after a successful manual sync or when the user re-enables auto-sync. */
  resetError: () => void;
  /** Stops further automatic retries after a manual sync error or user cancel. */
  pauseError: () => void;
  /** Cancels any pending timer without running a sync. */
  cancelPending: () => void;
  /** Clean up timers on unmount. */
  dispose: () => void;
  isRunning: () => boolean;
  isErrorPaused: () => boolean;
}

/**
 * Coordinates opt-in auto-sync:
 * - Runs only when `canRun()` is true (enabled, online, valid token, manual sync completed).
 * - Never opens a login popup (handled by `canRun` + `runSync` using only cached token).
 * - Serializes execution so two syncs never overlap; changes made during a sync run once afterwards.
 * - Stops without retrying in a loop on any error until reset by user action.
 */
export function createAutoSyncController(deps: AutoSyncControllerDeps): AutoSyncController {
  const debounceMs = deps.debounceMs ?? AUTO_SYNC_DEBOUNCE_MS;
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((handle) => clearTimeout(handle));

  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let pendingAfterRun = false;
  let errorPaused = false;
  let disposed = false;

  const clearPendingTimer = () => {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  };

  const execute = async () => {
    if (disposed || running || errorPaused) return;
    if (!deps.canRun()) return;

    running = true;
    pendingAfterRun = false;
    try {
      await deps.runSync();
    } catch (err) {
      // Stop immediately and never retry in a loop on error.
      errorPaused = true;
      pendingAfterRun = false;
      clearPendingTimer();
      deps.onError?.(err);
      return;
    } finally {
      running = false;
    }

    // If a local change occurred while this sync was in flight, sync it once afterwards.
    if (!disposed && pendingAfterRun && !errorPaused && deps.canRun()) {
      pendingAfterRun = false;
      void execute();
    }
  };

  const triggerImmediate = () => {
    if (disposed || errorPaused) return;
    if (!deps.canRun()) return;
    clearPendingTimer();
    if (running) {
      pendingAfterRun = true;
      return;
    }
    void execute();
  };

  const notifyChange = () => {
    if (disposed || errorPaused) return;
    if (!deps.canRun()) return;
    if (running) {
      pendingAfterRun = true;
      return;
    }
    clearPendingTimer();
    timer = setTimer(() => {
      timer = null;
      void execute();
    }, debounceMs);
  };

  const resetError = () => {
    errorPaused = false;
  };

  const pauseError = () => {
    errorPaused = true;
    pendingAfterRun = false;
    clearPendingTimer();
  };

  const cancelPending = () => {
    clearPendingTimer();
    pendingAfterRun = false;
  };

  const dispose = () => {
    disposed = true;
    clearPendingTimer();
    pendingAfterRun = false;
  };

  return {
    triggerImmediate,
    notifyChange,
    resetError,
    pauseError,
    cancelPending,
    dispose,
    isRunning: () => running,
    isErrorPaused: () => errorPaused,
  };
}
