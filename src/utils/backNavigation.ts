import { useEffect, useRef } from 'react';

export const BACK_PRIORITY = {
  TAB: 10,
  LEDGER: 20,
  SHEET: 30,
  KEYPAD: 35,
  DIALOG: 40,
  DRIVE_PASSWORD_DIALOG: 45,
  CONFIRM_DIALOG: 50,
  NESTED_SHEET: 60,
  NESTED_KEYPAD: 70,
  DISCARD_CONFIRM: 80,
} as const;

export interface QkHistoryState {
  __qk: true;
  depth: number;
  kind: 'base' | 'homeGuard' | 'layer';
  layerId?: number;
}

export interface HistoryLike {
  state: unknown;
  length: number;
  pushState: (data: unknown, unused: string, url?: string | URL | null) => void;
  replaceState: (data: unknown, unused: string, url?: string | URL | null) => void;
  go: (delta?: number) => void;
  back: () => void;
}

export interface WindowLike {
  history: HistoryLike;
  location: {
    pathname: string;
    search: string;
    hash: string;
  };
  addEventListener: {
    (type: 'popstate', listener: (ev: PopStateEvent) => void): void;
    (type: 'pointerdown', listener: () => void, options?: AddEventListenerOptions): void;
    (type: 'keydown', listener: (ev: KeyboardEvent) => void, options?: AddEventListenerOptions): void;
  };
  removeEventListener: {
    (type: 'popstate', listener: (ev: PopStateEvent) => void): void;
    (type: 'pointerdown', listener: () => void, options?: AddEventListenerOptions): void;
    (type: 'keydown', listener: (ev: KeyboardEvent) => void, options?: AddEventListenerOptions): void;
  };
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
}

interface BackEntry {
  id: number;
  priority: number;
  seq: number;
  onBack: () => void;
  historyDepth: number | null;
}

export interface BackControllerOptions {
  isBlocked?: () => boolean;
  isOAuthHash?: (hash: string) => boolean;
  onExitPrompt?: () => void;
  exitWindowMs?: number;
  now?: () => number;
}

export interface BackController {
  register: (priority: number, onBack: () => void) => () => void;
  syncGuard: () => void;
  handlePopState: () => void;
  triggerKeyboardBack: () => boolean;
  replaceUrl: (url: string) => void;
  destroy: () => void;
  getStackSize: () => number;
  getTopPriority: () => number | null;
  getCurrentDepth: () => number;
}

function defaultIsOAuthHash(hash: string): boolean {
  if (!hash) return false;
  return hash.includes('access_token=') || hash.includes('error=');
}

function isQkState(val: unknown): val is QkHistoryState {
  return Boolean(
    val &&
      typeof val === 'object' &&
      (val as QkHistoryState).__qk === true &&
      typeof (val as QkHistoryState).depth === 'number'
  );
}

function asObject(val: unknown): Record<string, unknown> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

/**
 * Per-layer browser history back-navigation controller.
 *
 * Key design (immune to Chrome's History Manipulation Intervention):
 * - Every open UI layer (tab, ledger, sheet, nested sheet, dialog, keypad) gets its OWN
 *   real `history.pushState({ __qk: true, depth, kind: 'layer', layerId })` entry when it opens,
 *   pushed during the user's tap/navigation — NEVER recycled inside `popstate`.
 * - Normal Back presses let the browser pop naturally without calling `pushState` inside `popstate`.
 * - Closing layers via on-screen buttons batches and calls `history.go(-delta)` so history depth
 *   stays 1:1 with open UI layers.
 * - On Home, a single `homeGuard` entry (re-armed on user gesture if consumed) absorbs the first
 *   Back to show "Press back again to exit" WITHOUT re-pushing inside `popstate`, so the second
 *   Back within `exitWindowMs` exits the app natively.
 * - On computer keyboards, `Escape` and `Alt+Left` step back one layer via `triggerKeyboardBack()`
 *   and NEVER exit the app. `Backspace` is never intercepted.
 */
export function createBackController(
  win: WindowLike,
  options: BackControllerOptions = {}
): BackController {
  const entries = new Map<number, BackEntry>();
  let nextId = 1;
  let nextSeq = 1;
  let initialized = false;
  let currentDepth = 0;
  let homeGuardActive = false;
  let exitArmedUntil = 0;
  let pendingProgrammaticDepth: number | null = null;
  let syncTimer: ReturnType<typeof setTimeout> | null = null;
  let programmaticResetTimer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;
  let handlingPopState = false;
  let popHandlerClosedEntryId: number | null = null;

  const isOAuthHash = options.isOAuthHash ?? defaultIsOAuthHash;
  const exitWindowMs = options.exitWindowMs ?? 2500;
  const now = options.now ?? (() => Date.now());

  const currentUrl = () =>
    `${win.location.pathname}${win.location.search}${win.location.hash}`;

  const canManipulateHistory = () => {
    if (destroyed) return false;
    if (options.isBlocked?.()) return false;
    if (isOAuthHash(win.location.hash)) return false;
    return true;
  };

  const getOrderedEntries = (): BackEntry[] => {
    return [...entries.values()].sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.seq - b.seq;
    });
  };

  const getTopEntry = (): BackEntry | null => {
    const ordered = getOrderedEntries();
    return ordered.length > 0 ? ordered[ordered.length - 1] : null;
  };

  const ensureBaseInitialized = () => {
    if (!canManipulateHistory()) return;
    if (initialized) return;
    const st = win.history.state;
    if (isQkState(st)) {
      currentDepth = st.depth;
      homeGuardActive = st.kind === 'homeGuard' || st.depth >= 1;
      initialized = true;
      return;
    }
    const baseState: Record<string, unknown> = {
      ...asObject(st),
      __qk: true,
      depth: 0,
      kind: 'base',
    };
    win.history.replaceState(baseState, '', currentUrl());
    currentDepth = 0;
    homeGuardActive = false;
    initialized = true;
  };

  const pushLayerState = (entry: BackEntry) => {
    if (!canManipulateHistory()) return;
    ensureBaseInitialized();
    const nextDepth = currentDepth + 1;
    const nextState: QkHistoryState = {
      __qk: true,
      depth: nextDepth,
      kind: 'layer',
      layerId: entry.id,
    };
    win.history.pushState(nextState, '', currentUrl());
    currentDepth = nextDepth;
    entry.historyDepth = nextDepth;
  };

  const pushHomeGuard = () => {
    if (!canManipulateHistory()) return;
    ensureBaseInitialized();
    if (entries.size > 0 || currentDepth > 0) return;
    const nextState: QkHistoryState = {
      __qk: true,
      depth: 1,
      kind: 'homeGuard',
    };
    win.history.pushState(nextState, '', currentUrl());
    currentDepth = 1;
    homeGuardActive = true;
  };

  const getDesiredMinDepth = (): number => {
    if (entries.size > 0) {
      let maxD = homeGuardActive ? 1 : 0;
      for (const e of entries.values()) {
        if (e.historyDepth !== null && e.historyDepth > maxD) {
          maxD = e.historyDepth;
        }
      }
      return maxD;
    }
    return homeGuardActive ? 1 : 0;
  };

  const scheduleHistoryReconcile = () => {
    if (syncTimer !== null) return;
    syncTimer = win.setTimeout(() => {
      syncTimer = null;
      if (!canManipulateHistory()) return;
      if (handlingPopState) return;
      if (pendingProgrammaticDepth !== null) return;

      const targetDepth = getDesiredMinDepth();
      const delta = currentDepth - targetDepth;
      if (delta > 0) {
        pendingProgrammaticDepth = targetDepth;
        currentDepth = targetDepth;
        if (programmaticResetTimer !== null) {
          win.clearTimeout(programmaticResetTimer);
        }
        programmaticResetTimer = win.setTimeout(() => {
          programmaticResetTimer = null;
          pendingProgrammaticDepth = null;
        }, 400);
        win.history.go(-delta);
      }
    }, 0);
  };

  const syncGuard = () => {
    if (!canManipulateHistory()) return;
    ensureBaseInitialized();
    if (entries.size === 0 && currentDepth === 0) {
      pushHomeGuard();
      return;
    }
    // Ensure any entries registered before initialization get real history entries.
    for (const entry of getOrderedEntries()) {
      if (entry.historyDepth === null) {
        pushLayerState(entry);
      }
    }
  };

  const handlePopState = () => {
    if (destroyed) return;
    if (!canManipulateHistory()) return;

    const st = win.history.state;
    const poppedDepth = isQkState(st) ? st.depth : 0;

    // Ignore programmatic history.go(-delta) sync events.
    if (pendingProgrammaticDepth !== null) {
      if (poppedDepth === pendingProgrammaticDepth) {
        pendingProgrammaticDepth = null;
        if (programmaticResetTimer !== null) {
          win.clearTimeout(programmaticResetTimer);
          programmaticResetTimer = null;
        }
        currentDepth = poppedDepth;
        return;
      }
    }

    currentDepth = poppedDepth;

    // User pressed Forward to a higher depth -> ignore.
    const top = getTopEntry();
    if (top) {
      if (top.historyDepth !== null && poppedDepth >= top.historyDepth) {
        return;
      }
      exitArmedUntil = 0;
      const topId = top.id;
      const topPrevDepth = top.historyDepth;
      popHandlerClosedEntryId = null;
      handlingPopState = true;
      try {
        // Release the popped entry's depth BEFORE invoking onBack, because the browser
        // has already popped that entry off its history stack.
        top.historyDepth = null;
        top.onBack();
      } finally {
        handlingPopState = false;
      }

      // Edge case: Dirty form did NOT close — it opened a Discard confirmation dialog instead.
      // Keep the sheet registered; only reconcile cleanly when Discard/Cancel runs.
      const stillMounted = entries.has(topId);
      if (stillMounted && popHandlerClosedEntryId !== topId) {
        // Restore a depth entry ONLY when a dirty form stayed open showing Discard dialog,
        // and re-check so subsequent Back cancels Discard instead of jumping over the sheet.
        const currentTop = getTopEntry();
        if (currentTop && currentTop.id !== topId && currentTop.historyDepth === null) {
          pushLayerState(currentTop);
        } else if (topPrevDepth !== null && entries.has(topId)) {
          // Cleanly track the form as still needing Cancel/Discard reconciliation.
          const e = entries.get(topId);
          if (e) e.historyDepth = null;
        }
      }
      return;
    }

    // No active UI layers -> user is on Home (or PIN lock screen).
    if (poppedDepth === 0) {
      homeGuardActive = false;
      const t = now();
      if (exitArmedUntil > 0 && t <= exitArmedUntil) {
        // User pressed Back twice inside the exit window while already at base(0).
        // Leave naturally if the browser didn't already leave.
        exitArmedUntil = 0;
        return;
      }
      // First Back on Home: show "Press back again to exit" WITHOUT re-pushing inside popstate!
      // A 2nd Back press immediately exits natively (100% immune to Chrome intervention).
      // Any tap/click on Home re-arms `homeGuard` with a real user gesture.
      exitArmedUntil = t + exitWindowMs;
      options.onExitPrompt?.();
    }
  };

  /**
   * Executes exactly ONE back step from desktop keyboard shortcuts (`Escape` / `Alt+Left`).
   * NEVER exits the app or calls `history.back()` past base(0).
   */
  const triggerKeyboardBack = (): boolean => {
    if (destroyed) return false;
    if (!canManipulateHistory()) return false;
    const top = getTopEntry();
    if (!top) {
      // On Home with nothing open: never exit the app on Esc or Alt+Left.
      return false;
    }
    exitArmedUntil = 0;
    top.onBack();
    return true;
  };

  const onPopStateListener = () => {
    handlePopState();
  };

  const onUserGesture = () => {
    if (!canManipulateHistory()) return;
    if (entries.size === 0 && currentDepth === 0) {
      // Re-arm homeGuard on a genuine user gesture after Home Back consumed it.
      if (now() > exitArmedUntil || exitArmedUntil > 0) {
        exitArmedUntil = 0;
      }
      pushHomeGuard();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (e.defaultPrevented || e.isComposing) return;
    // Never intercept Backspace — it must only delete text/digits.
    if (e.key === 'Backspace') return;

    const isEscape = e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey;
    const isAltLeft = e.key === 'ArrowLeft' && e.altKey && !e.ctrlKey && !e.metaKey;
    if (!isEscape && !isAltLeft) return;

    if (entries.size > 0) {
      e.preventDefault();
      e.stopPropagation();
      triggerKeyboardBack();
    } else if (isAltLeft) {
      // Prevent browser Alt+Left from exiting the app while on Home.
      e.preventDefault();
      e.stopPropagation();
    }
  };

  win.addEventListener('popstate', onPopStateListener);
  win.addEventListener('pointerdown', onUserGesture, { passive: true, capture: true });
  win.addEventListener('keydown', onKeyDown, { capture: true });

  return {
    register: (priority: number, onBack: () => void) => {
      const id = nextId++;
      const entry: BackEntry = {
        id,
        priority,
        seq: nextSeq++,
        onBack,
        historyDepth: null,
      };
      entries.set(id, entry);
      exitArmedUntil = 0;

      if (canManipulateHistory()) {
        // Ensure a Home guard base exists beneath the first opened layer so closing
        // the last layer returns to Home (with double-back exit intact).
        if (!initialized) {
          ensureBaseInitialized();
        }
        if (!homeGuardActive && currentDepth === 0) {
          pushHomeGuard();
        }
        // Only push a new history entry when NOT inside popstate (normal open from user tap).
        if (!handlingPopState) {
          pushLayerState(entry);
        } else if (priority >= BACK_PRIORITY.DISCARD_CONFIRM) {
          // A dirty form opened Discard confirm during popstate: push the confirm entry
          // so pressing Back again cancels Discard instead of jumping over the form.
          pushLayerState(entry);
        }
      }

      return () => {
        const hadEntry = entries.get(id);
        entries.delete(id);
        if (handlingPopState) {
          popHandlerClosedEntryId = id;
          return;
        }
        if (hadEntry && hadEntry.historyDepth !== null) {
          scheduleHistoryReconcile();
        }
      };
    },
    syncGuard,
    handlePopState,
    triggerKeyboardBack,
    replaceUrl: (url: string) => {
      if (destroyed) return;
      if (isOAuthHash(win.location.hash)) return;
      // Preserve our exact `__qk` history state object when syncing hash route.
      win.history.replaceState(win.history.state, '', url);
    },
    destroy: () => {
      destroyed = true;
      if (syncTimer !== null) {
        win.clearTimeout(syncTimer);
        syncTimer = null;
      }
      if (programmaticResetTimer !== null) {
        win.clearTimeout(programmaticResetTimer);
        programmaticResetTimer = null;
      }
      win.removeEventListener('popstate', onPopStateListener);
      win.removeEventListener('pointerdown', onUserGesture, { capture: true });
      win.removeEventListener('keydown', onKeyDown, { capture: true });
      entries.clear();
    },
    getStackSize: () => entries.size,
    getTopPriority: () => getTopEntry()?.priority ?? null,
    getCurrentDepth: () => currentDepth,
  };
}

let activeController: BackController | null = null;
const pendingEntries = new Map<number, { id: number; priority: number; seq: number; onBack: () => void }>();
const entryCleanupMap = new Map<number, () => void>();
let pendingNextId = 1;
let pendingNextSeq = 1;

export function installBackNavigation(options: BackControllerOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  if (activeController) {
    activeController.destroy();
  }
  const ctrl = createBackController(window as unknown as WindowLike, options);
  activeController = ctrl;
  // Transfer any handlers registered before installBackNavigation ran, ordered by priority/seq.
  const ordered = [...pendingEntries.values()].sort((a, b) =>
    a.priority !== b.priority ? a.priority - b.priority : a.seq - b.seq
  );
  pendingEntries.clear();
  for (const entry of ordered) {
    const unreg = ctrl.register(entry.priority, entry.onBack);
    entryCleanupMap.set(entry.id, unreg);
  }
  ctrl.syncGuard();

  return () => {
    ctrl.destroy();
    if (activeController === ctrl) {
      activeController = null;
    }
  };
}

export function isInternalHistoryState(state: unknown): boolean {
  return isQkState(state);
}

export function replaceHistoryUrlSafe(url: string): void {
  if (typeof window === 'undefined') return;
  if (activeController) {
    activeController.replaceUrl(url);
    return;
  }
  if (defaultIsOAuthHash(window.location.hash)) return;
  window.history.replaceState(window.history.state, '', url);
}

/**
 * Registers a back-button handler while `active` is true.
 * Each active layer gets its own real browser history entry.
 * Higher `priority` wins; ties break by most recently activated (LIFO).
 */
export function useBackHandler(
  active: boolean,
  priority: number,
  onBack: () => void
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;

    const invoke = () => {
      onBackRef.current();
    };

    if (activeController) {
      return activeController.register(priority, invoke);
    }

    const id = pendingNextId++;
    pendingEntries.set(id, {
      id,
      priority,
      seq: pendingNextSeq++,
      onBack: invoke,
    });
    return () => {
      pendingEntries.delete(id);
      const cleanup = entryCleanupMap.get(id);
      if (cleanup) {
        cleanup();
        entryCleanupMap.delete(id);
      }
    };
  }, [active, priority]);
}

/**
 * Pure helper to determine whether pressing back/close on a form should show
 * a discard confirmation or close immediately.
 */
export function handleBackOrCloseWithDirty(
  isDirty: boolean,
  openDiscardConfirm: () => void,
  closeImmediately: () => void
): void {
  if (isDirty) {
    openDiscardConfirm();
  } else {
    closeImmediately();
  }
}
