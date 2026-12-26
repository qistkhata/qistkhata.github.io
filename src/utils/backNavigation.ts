import { useEffect, useRef } from 'react';

export const BACK_PRIORITY = {
  TAB: 10,
  LEDGER: 20,
  SHEET: 30,
  NESTED_SHEET: 35,
  DIALOG: 40,
  DRIVE_PASSWORD_DIALOG: 42,
  CONFIRM_DIALOG: 50,
  KEYPAD: 60,
  NESTED_KEYPAD: 65,
  DISCARD_CONFIRM: 80,
} as const;

export interface HistoryLike {
  state: unknown;
  length: number;
  pushState: (data: unknown, unused: string, url?: string | URL | null) => void;
  replaceState: (data: unknown, unused: string, url?: string | URL | null) => void;
  back: () => void;
}

export interface WindowLike {
  history: HistoryLike;
  location: {
    pathname: string;
    search: string;
    hash: string;
  };
  addEventListener: (type: 'popstate', listener: (ev: PopStateEvent) => void) => void;
  removeEventListener: (type: 'popstate', listener: (ev: PopStateEvent) => void) => void;
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
}

interface BackEntry {
  id: number;
  priority: number;
  seq: number;
  onBack: () => void;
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
  updateHandler: (entryId: number, priority: number, onBack: () => void) => void;
  syncGuard: () => void;
  handlePopState: () => void;
  replaceUrl: (url: string) => void;
  destroy: () => void;
  getStackSize: () => number;
  getTopPriority: () => number | null;
}

const GUARD_FLAG = '__qkGuard';
const BASE_FLAG = '__qkBase';

function defaultIsOAuthHash(hash: string): boolean {
  if (!hash) return false;
  return hash.includes('access_token=') || hash.includes('error=');
}

function asObject(val: unknown): Record<string, unknown> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

export function createBackController(
  win: WindowLike,
  options: BackControllerOptions = {}
): BackController {
  const entries = new Map<number, BackEntry>();
  let nextId = 1;
  let nextSeq = 1;
  let guardInstalled = false;
  let exitArmedUntil = 0;
  let exiting = false;
  let exitResetTimer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;

  const isOAuthHash = options.isOAuthHash ?? defaultIsOAuthHash;
  const exitWindowMs = options.exitWindowMs ?? 2000;
  const now = options.now ?? (() => Date.now());

  const currentUrl = () =>
    `${win.location.pathname}${win.location.search}${win.location.hash}`;

  const canManipulateHistory = () => {
    if (destroyed) return false;
    if (options.isBlocked?.()) return false;
    if (isOAuthHash(win.location.hash)) return false;
    return true;
  };

  const pushGuard = () => {
    const prev = asObject(win.history.state);
    const nextState: Record<string, unknown> = { ...prev, [GUARD_FLAG]: true };
    delete nextState[BASE_FLAG];
    win.history.pushState(nextState, '', currentUrl());
    guardInstalled = true;
  };

  const syncGuard = () => {
    if (!canManipulateHistory()) return;
    if (exiting) return;

    const st = asObject(win.history.state);
    if (st[GUARD_FLAG] === true) {
      guardInstalled = true;
      return;
    }

    if (!guardInstalled) {
      const baseState: Record<string, unknown> = { ...st, [BASE_FLAG]: true };
      delete baseState[GUARD_FLAG];
      win.history.replaceState(baseState, '', currentUrl());
    }
    pushGuard();
  };

  const getTopEntry = (): BackEntry | null => {
    let best: BackEntry | null = null;
    for (const entry of entries.values()) {
      if (
        !best ||
        entry.priority > best.priority ||
        (entry.priority === best.priority && entry.seq > best.seq)
      ) {
        best = entry;
      }
    }
    return best;
  };

  const handlePopState = () => {
    if (destroyed) return;
    if (exiting) {
      return;
    }
    if (!canManipulateHistory()) {
      return;
    }

    // If history moved forward or stayed on a guard entry, ignore.
    const st = asObject(win.history.state);
    if (st[GUARD_FLAG] === true) {
      guardInstalled = true;
      return;
    }

    const top = getTopEntry();
    if (top) {
      exitArmedUntil = 0;
      // Re-arm sentinel before invoking handler so the next Back press fires popstate again.
      pushGuard();
      top.onBack();
      return;
    }

    // No active handler -> we are on Home (or lock screen) with nothing open.
    const t = now();
    if (exitArmedUntil > 0 && t <= exitArmedUntil) {
      exitArmedUntil = 0;
      exiting = true;
      guardInstalled = false;
      if (exitResetTimer) win.clearTimeout(exitResetTimer);
      exitResetTimer = win.setTimeout(() => {
        exiting = false;
        exitResetTimer = null;
      }, 400);
      // Pop past the base entry so a second Back actually exits the app.
      win.history.back();
      return;
    }

    exitArmedUntil = t + exitWindowMs;
    pushGuard();
    options.onExitPrompt?.();
  };

  const onPopStateListener = () => {
    handlePopState();
  };

  win.addEventListener('popstate', onPopStateListener);

  return {
    register: (priority: number, onBack: () => void) => {
      const id = nextId++;
      entries.set(id, { id, priority, seq: nextSeq++, onBack });
      // Entering a deeper screen/modal cancels any armed Home exit countdown.
      exitArmedUntil = 0;
      return () => {
        entries.delete(id);
      };
    },
    updateHandler: (entryId: number, priority: number, onBack: () => void) => {
      const existing = entries.get(entryId);
      if (existing) {
        existing.priority = priority;
        existing.onBack = onBack;
      }
    },
    syncGuard,
    handlePopState,
    replaceUrl: (url: string) => {
      if (destroyed) return;
      if (isOAuthHash(win.location.hash)) return;
      win.history.replaceState(win.history.state, '', url);
    },
    destroy: () => {
      destroyed = true;
      if (exitResetTimer) {
        win.clearTimeout(exitResetTimer);
        exitResetTimer = null;
      }
      win.removeEventListener('popstate', onPopStateListener);
      entries.clear();
    },
    getStackSize: () => entries.size,
    getTopPriority: () => getTopEntry()?.priority ?? null,
  };
}

let activeController: BackController | null = null;
const pendingEntries = new Map<number, BackEntry>();
let pendingNextId = 1;
let pendingNextSeq = 1;

export function installBackNavigation(options: BackControllerOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  if (activeController) {
    activeController.destroy();
  }
  const ctrl = createBackController(window as unknown as WindowLike, options);
  activeController = ctrl;
  // Transfer any handlers registered before installBackNavigation ran.
  for (const entry of pendingEntries.values()) {
    const unreg = ctrl.register(entry.priority, entry.onBack);
    entryCleanupMap.set(entry.id, unreg);
  }
  pendingEntries.clear();
  ctrl.syncGuard();

  return () => {
    ctrl.destroy();
    if (activeController === ctrl) {
      activeController = null;
    }
  };
}

const entryCleanupMap = new Map<number, () => void>();

export function syncBackNavigationGuard(): void {
  activeController?.syncGuard();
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
 * Higher `priority` wins; ties break by most recently activated (LIFO).
 * Uses a ref for `onBack` so handlers always see fresh state without re-registering.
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
