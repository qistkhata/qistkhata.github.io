/**
 * Pure helper for replace-on-first-key behavior on native text/numeric <input> elements.
 * - Digits ('0'-'9') replace the current value when armed.
 * - '.' replaces the current value with '0.' when armed.
 * - Backspace/Delete edits the current value (never clears the whole field).
 * - Nothing typed keeps the existing value untouched.
 */
export function sanitizeNativeNumericInput(raw: string, allowNegative = false): string {
  let cleaned = '';
  let hasDot = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      cleaned += ch;
    } else if (ch === '.' && !hasDot) {
      hasDot = true;
      cleaned += cleaned === '' || cleaned === '-' ? '0.' : '.';
    } else if (ch === '-' && allowNegative && cleaned === '') {
      cleaned = '-';
    }
  }
  return cleaned;
}

export interface NativeReplaceKeyResult {
  handled: boolean;
  nextValue?: string;
  nextArmed: boolean;
}

export function resolveNativeReplaceKeyDown(
  key: string,
  armed: boolean,
  hasModifier: boolean
): NativeReplaceKeyResult {
  if (!armed || hasModifier) {
    return { handled: false, nextArmed: armed };
  }
  if (key >= '0' && key <= '9') {
    return { handled: true, nextValue: key, nextArmed: false };
  }
  if (key === '.') {
    return { handled: true, nextValue: '0.', nextArmed: false };
  }
  if (
    key === 'Backspace' ||
    key === 'Delete' ||
    key === 'ArrowLeft' ||
    key === 'ArrowRight' ||
    key === 'Home' ||
    key === 'End'
  ) {
    return { handled: false, nextArmed: false };
  }
  return { handled: false, nextArmed: armed };
}

export function resolveNativeReplaceChange(
  newRaw: string,
  armed: boolean,
  inputType: string | undefined,
  data: string | null | undefined,
  allowNegative = false
): { nextValue: string; nextArmed: boolean } {
  if (armed && (inputType === 'insertText' || inputType === 'insertReplacementText') && data) {
    if (/^\d+$/.test(data)) {
      return { nextValue: data, nextArmed: false };
    }
    if (data === '.') {
      return { nextValue: '0.', nextArmed: false };
    }
  }
  return {
    nextValue: sanitizeNativeNumericInput(newRaw, allowNegative),
    nextArmed: false,
  };
}
