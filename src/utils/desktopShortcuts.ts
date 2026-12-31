export type DesktopShortcutAction =
  | 'focus_search'
  | 'primary_new'
  | 'customer_gave'
  | 'customer_got'
  | 'open_help'
  | 'nav_dashboard'
  | 'nav_customers'
  | 'nav_suppliers'
  | 'nav_stock'
  | 'nav_wallet'
  | 'nav_calculator'
  | 'nav_reports'
  | 'nav_settings';

export interface DesktopShortcutContext {
  isPinLocked: boolean;
  hasOpenDialog: boolean;
  isTyping: boolean;
  hasActiveBusiness: boolean;
  isCustomerLedgerOpen: boolean;
  isCashCustomerLedger: boolean;
  isCalculatorView?: boolean;
}

const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Returns true if the event target is a normal text/form field where typing
 * should never trigger single-letter desktop keyboard shortcuts.
 */
export function isTypingTargetForShortcut(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    readOnly?: boolean;
    inputMode?: string;
    type?: string;
  };
  if (el.isContentEditable) return true;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const inputType = (el.type || '').toLowerCase();
    if (
      inputType === 'button' ||
      inputType === 'submit' ||
      inputType === 'reset' ||
      inputType === 'checkbox' ||
      inputType === 'radio'
    ) {
      return false;
    }
    if (!el.readOnly && el.inputMode !== 'none') {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a desktop keyboard shortcut using `event.code` so letter shortcuts
 * work identically on Urdu, Pashto, and English keyboard layouts.
 *
 * Rules:
 * - Ignored when Ctrl, Alt, or Meta is pressed.
 * - Ignored while composing IME text or repeating a held key.
 * - Ignored while typing in an editable field or when any dialog is open.
 * - On Calculator, `/` and `NumpadDivide` stay divide instead of focusing search.
 * - No delete shortcuts are defined.
 */
export function resolveDesktopShortcut(
  e: {
    code: string;
    key: string;
    shiftKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    isComposing?: boolean;
    repeat?: boolean;
    defaultPrevented?: boolean;
    target?: EventTarget | null;
  },
  ctx: DesktopShortcutContext
): DesktopShortcutAction | null {
  if (e.defaultPrevented || e.isComposing || e.repeat) return null;
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (ctx.isPinLocked || ctx.hasOpenDialog) return null;
  if (ctx.isTyping || isTypingTargetForShortcut(e.target ?? null)) return null;

  // Help window: "?" (Shift + Slash on physical keyboard, or literal '?' fallback)
  if ((e.code === 'Slash' && e.shiftKey) || e.key === '?') {
    return 'open_help';
  }

  // Search focus: "/" or numeric keypad "/" (never hijack divide on Calculator)
  if ((e.code === 'Slash' || e.code === 'NumpadDivide') && !e.shiftKey) {
    if (ctx.isCalculatorView) return null;
    return ctx.hasActiveBusiness ? 'focus_search' : null;
  }

  if (e.shiftKey) return null;

  // Section navigation shortcuts (match sidebar disabled rules when !hasActiveBusiness)
  switch (e.code) {
    case 'KeyH':
      return 'nav_dashboard';
    case 'KeyW':
      return 'nav_wallet';
    case 'KeyT':
      return 'nav_settings';
    case 'KeyC':
      return ctx.hasActiveBusiness ? 'nav_customers' : null;
    case 'KeyS':
      return ctx.hasActiveBusiness ? 'nav_suppliers' : null;
    case 'KeyI':
      return ctx.hasActiveBusiness ? 'nav_stock' : null;
    case 'KeyK':
      return ctx.hasActiveBusiness ? 'nav_calculator' : null;
    case 'KeyP':
      return ctx.hasActiveBusiness ? 'nav_reports' : null;
    case 'KeyN':
      // Primary create: "N" -> New Bill in Simple cash shop mode, otherwise New Customer
      return ctx.hasActiveBusiness ? 'primary_new' : null;
    default:
      break;
  }

  // Customer ledger shortcuts: "G" (You Gave) / "R" (You Got)
  if (ctx.isCustomerLedgerOpen && !ctx.isCashCustomerLedger) {
    if (e.code === 'KeyG') return 'customer_gave';
    if (e.code === 'KeyR') return 'customer_got';
  }

  return null;
}

function getEffectiveZIndex(el: HTMLElement): number {
  let maxZ = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body) {
    const zRaw = window.getComputedStyle(cur).zIndex;
    const z = Number.parseInt(zRaw, 10);
    if (Number.isFinite(z) && z > maxZ) {
      maxZ = z;
    }
    cur = cur.parentElement;
  }
  return maxZ;
}

function isElementVisible(el: HTMLElement): boolean {
  if (el.hidden) return false;
  if (el.closest('[hidden], [aria-hidden="true"]')) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  return true;
}

/**
 * Returns the topmost visible open dialog/alertdialog in the DOM.
 */
export function getTopOpenDialog(doc: Document = document): HTMLElement | null {
  const candidates = Array.from(doc.querySelectorAll<HTMLElement>(DIALOG_SELECTOR)).filter(
    isElementVisible
  );
  if (candidates.length === 0) return null;

  let best: HTMLElement = candidates[0];
  let bestZ = getEffectiveZIndex(best);
  for (let i = 1; i < candidates.length; i++) {
    const el = candidates[i];
    const z = getEffectiveZIndex(el);
    // >= prefers later DOM order when z-index values tie (nested modals render later)
    if (z >= bestZ) {
      best = el;
      bestZ = z;
    }
  }
  return best;
}

/**
 * Collects visible, keyboard-focusable controls inside a dialog container in DOM order.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return nodes.filter((el) => {
    if (el.tabIndex < 0) return false;
    if (el.hasAttribute('disabled')) return false;
    if (!isElementVisible(el)) return false;
    // Skip elements hidden via sr-only or offscreen? No, sr-only readonly inputs already have tabIndex=-1.
    return true;
  });
}

/**
 * Handles Tab / Shift+Tab so focus wraps and stays trapped inside the topmost open dialog.
 */
export function handleDialogFocusTrapKeyDown(
  e: KeyboardEvent,
  doc: Document = document
): boolean {
  if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
    return false;
  }
  const dialog = getTopOpenDialog(doc);
  if (!dialog) return false;

  const focusables = getFocusableElements(dialog);
  if (focusables.length === 0) {
    e.preventDefault();
    dialog.focus({ preventScroll: true });
    return true;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = doc.activeElement as HTMLElement | null;

  if (!active || !dialog.contains(active)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus({ preventScroll: true });
    return true;
  }

  if (e.shiftKey) {
    if (active === first || active === dialog) {
      e.preventDefault();
      last.focus({ preventScroll: true });
      return true;
    }
  } else if (active === last) {
    e.preventDefault();
    first.focus({ preventScroll: true });
    return true;
  }

  return false;
}
