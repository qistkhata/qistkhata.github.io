import { hasCalcOperator } from './calcExpression';

const INTERACTIVE_ROLES = new Set([
  'button',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'listbox',
  'combobox',
  'tab',
  'checkbox',
  'radio',
  'switch',
]);

const INTERACTIVE_TAGS = new Set([
  'BUTTON',
  'A',
  'SELECT',
  'TEXTAREA',
  'SUMMARY',
]);

let lastEnterSubmitTimestamp = 0;

/** Records that an Enter key press just triggered a form save/action. */
export function markEnterActionHandled(now = Date.now()): void {
  lastEnterSubmitTimestamp = now;
}

/**
 * Returns true if an Enter action was handled very recently (default 450ms),
 * used to prevent a fast double-tap from both saving a form AND closing the
 * newly opened receipt modal in one go.
 */
export function wasEnterActionRecent(windowMs = 450, now = Date.now()): boolean {
  return lastEnterSubmitTimestamp > 0 && now - lastEnterSubmitTimestamp < windowMs;
}

/** Resets recent Enter timestamp (for deterministic tests). */
export function resetEnterActionCooldown(): void {
  lastEnterSubmitTimestamp = 0;
}

const INTERACTIVE_SELECTOR =
  'button,a,select,textarea,summary,[role="button"],[role="link"],[role="listbox"],[role="option"],[role="combobox"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="tab"],[role="checkbox"],[role="radio"],[role="switch"]';

/**
 * Checks whether the focused event target is an interactive control
 * (button, link, dropdown, listbox/option, menu item, editable input/textarea)
 * where pressing Enter should ONLY activate or interact with that control.
 *
 * Numeric display boxes marked with `data-calc-field="true"` are treated as
 * numeric inputs (not action buttons) so pressing Enter while a numeric field
 * is focused calculates/saves. Real buttons inside them (e.g. Clear X) still
 * return true.
 */
export function isInteractiveControlForEnter(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    readOnly?: boolean;
    inputMode?: string;
    type?: string;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };

  if (el.isContentEditable) return true;

  if (el.getAttribute?.('data-calc-field') === 'true') {
    return false;
  }

  const tag = (el.tagName || '').toUpperCase();
  if (INTERACTIVE_TAGS.has(tag)) return true;

  if (tag === 'INPUT') {
    const inputType = (el.type || '').toLowerCase();
    if (
      inputType === 'checkbox' ||
      inputType === 'radio' ||
      inputType === 'button' ||
      inputType === 'submit' ||
      inputType === 'reset'
    ) {
      return true;
    }
    if (!el.readOnly && el.inputMode !== 'none') {
      return true;
    }
  }

  if (typeof el.closest === 'function') {
    const closestInteractive = el.closest(INTERACTIVE_SELECTOR) as
      | { getAttribute?: (name: string) => string | null }
      | null
      | undefined;
    if (closestInteractive) {
      if (closestInteractive.getAttribute?.('data-calc-field') === 'true') {
        return false;
      }
      return true;
    }
  }

  const role = (el.getAttribute?.('role') || '').toLowerCase();
  if (role && INTERACTIVE_ROLES.has(role)) return true;

  return false;
}

/**
 * Determines whether Enter should calculate an unfinished keypad expression
 * or trigger Save. Returns `true` when it is safe to save.
 */
export function shouldSaveOnEnter(rawValues: string[]): boolean {
  for (const raw of rawValues) {
    if (raw && hasCalcOperator(raw)) {
      return false;
    }
  }
  return true;
}

/** Returns the index of the first raw numeric field with an unfinished operator, or -1. */
export function findUnfinishedCalcFieldIndex(rawValues: string[]): number {
  for (let i = 0; i < rawValues.length; i++) {
    if (rawValues[i] && hasCalcOperator(rawValues[i])) {
      return i;
    }
  }
  return -1;
}
