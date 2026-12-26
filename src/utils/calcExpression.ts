export type CalcOperator = '+' | '-' | '×' | '÷';

export interface ExpressionToken {
  type: 'number' | 'operator';
  value: string;
}

export interface ExpressionEvalResult {
  valid: boolean;
  isExpression: boolean;
  value: number | null;
  divByZero?: boolean;
}

const MAX_EXPRESSION_LENGTH = 36;

export function isCalcOperator(ch: string): ch is CalcOperator {
  return ch === '+' || ch === '-' || ch === '×' || ch === '÷';
}

export function normalizeOperatorChar(ch: string): CalcOperator | null {
  if (ch === '+') return '+';
  if (ch === '-' || ch === '−') return '-';
  if (ch === '×' || ch === '*' || ch === 'x' || ch === 'X') return '×';
  if (ch === '÷' || ch === '/') return '÷';
  return null;
}

export function hasCalcOperator(raw: string): boolean {
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '%') return true;
    if (isCalcOperator(ch)) {
      // Ignore a leading unary minus if present
      if (i === 0 && ch === '-') continue;
      return true;
    }
  }
  return false;
}

/**
 * Splits a raw expression string into alternating number and operator tokens
 * for syntax-colored rendering (operators & % in a distinct color).
 */
export function tokenizeForDisplay(raw: string): ExpressionToken[] {
  const tokens: ExpressionToken[] = [];
  let buf = '';

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if ((isCalcOperator(ch) && !(i === 0 && ch === '-')) || ch === '%') {
      if (buf) {
        tokens.push({ type: 'number', value: buf });
        buf = '';
      }
      tokens.push({ type: 'operator', value: ch });
    } else {
      buf += ch;
    }
  }

  if (buf) {
    tokens.push({ type: 'number', value: buf });
  }

  return tokens;
}

interface ParsedNumToken {
  value: number;
  isPercent: boolean;
}

function parseSingleNumberToken(token: string): ParsedNumToken | null {
  if (!token) return null;
  const isPercent = token.endsWith('%');
  const numPart = isPercent ? token.slice(0, -1) : token;
  if (
    numPart === '' ||
    numPart === '-' ||
    numPart === '.' ||
    numPart === '-.' ||
    numPart.includes('%')
  ) {
    return null;
  }
  const parsed = Number(numPart);
  if (!Number.isFinite(parsed)) return null;
  return { value: parsed, isPercent };
}

/**
 * Safe arithmetic parser (NO eval, NO new Function).
 * Handles +, -, ×, ÷ with standard precedence (× and ÷ before + and -),
 * decimals, and pocket-calculator % (e.g., 10000+20% = 12000, 10000-10% = 9000, 30000×20% = 6000).
 * Returns { valid: false, value: null } for empty, incomplete, or division-by-zero inputs.
 */
export function evaluateCalcExpression(raw: string): ExpressionEvalResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, isExpression: false, value: null };
  }

  const nums: ParsedNumToken[] = [];
  const ops: CalcOperator[] = [];
  let current = '';

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const op = normalizeOperatorChar(ch);

    if (op !== null) {
      // Allow leading unary minus
      if (i === 0 && op === '-') {
        current = '-';
        continue;
      }
      const parsed = parseSingleNumberToken(current);
      if (!parsed) {
        return { valid: false, isExpression: true, value: null };
      }
      nums.push(parsed);
      ops.push(op);
      current = '';
    } else if ((ch >= '0' && ch <= '9') || ch === '.' || ch === '%') {
      // Nothing may follow % inside the same number token
      if (current.endsWith('%')) {
        return { valid: false, isExpression: true, value: null };
      }
      current += ch;
    } else {
      return { valid: false, isExpression: ops.length > 0, value: null };
    }
  }

  const lastToken = parseSingleNumberToken(current);
  const isExpression = ops.length > 0 || trimmed.includes('%');

  if (!lastToken) {
    return { valid: false, isExpression, value: null };
  }
  nums.push(lastToken);

  if (nums.length !== ops.length + 1) {
    return { valid: false, isExpression, value: null };
  }

  // Pass 1: evaluate × and ÷ left-to-right; preserve % flag on additive terms for Pass 2
  const firstVal = nums[0].isPercent ? nums[0].value / 100 : nums[0].value;
  const additiveTerms: Array<{ value: number; isPercentOfRunningTotal: boolean }> = [
    { value: firstVal, isPercentOfRunningTotal: false },
  ];
  const additiveOps: Array<'+' | '-'> = [];

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const nextTok = nums[i + 1];

    if (op === '×') {
      const prevTerm = additiveTerms[additiveTerms.length - 1];
      const base = prevTerm.isPercentOfRunningTotal ? prevTerm.value / 100 : prevTerm.value;
      const factor = nextTok.isPercent ? nextTok.value / 100 : nextTok.value;
      additiveTerms[additiveTerms.length - 1] = {
        value: base * factor,
        isPercentOfRunningTotal: false,
      };
    } else if (op === '÷') {
      const prevTerm = additiveTerms[additiveTerms.length - 1];
      const base = prevTerm.isPercentOfRunningTotal ? prevTerm.value / 100 : prevTerm.value;
      const divisor = nextTok.isPercent ? nextTok.value / 100 : nextTok.value;
      if (divisor === 0) {
        return { valid: false, isExpression: true, value: null, divByZero: true };
      }
      additiveTerms[additiveTerms.length - 1] = {
        value: base / divisor,
        isPercentOfRunningTotal: false,
      };
    } else {
      additiveOps.push(op);
      additiveTerms.push({
        value: nextTok.value,
        isPercentOfRunningTotal: nextTok.isPercent,
      });
    }
  }

  // Pass 2: evaluate + and - left-to-right (A + B% => A + A * B / 100)
  let total = additiveTerms[0].value;
  for (let i = 0; i < additiveOps.length; i++) {
    const term = additiveTerms[i + 1];
    const delta = term.isPercentOfRunningTotal ? (total * term.value) / 100 : term.value;
    total = additiveOps[i] === '+' ? total + delta : total - delta;
  }

  if (!Number.isFinite(total)) {
    return { valid: false, isExpression, value: null };
  }

  // Normalize tiny floating-point noise (e.g., 0.1 + 0.2 = 0.30000000000000004)
  const cleaned = Math.abs(total) < 1e-12 ? 0 : Number(total.toPrecision(12));

  return { valid: true, isExpression, value: cleaned };
}

/**
 * Formats a plain number (no operators) with thousands separators.
 * Returns raw unchanged if it contains an operator or %.
 */
export function formatPlainNumberWithCommas(raw: string): string {
  if (!raw) return '';
  if (hasCalcOperator(raw)) return raw;
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const hasDot = unsigned.includes('.');
  const [intPart, decPart] = unsigned.split('.');
  const formattedInt = intPart ? Number(intPart).toLocaleString('en-US') : '0';
  const sign = negative ? '-' : '';
  if (hasDot) {
    return `${sign}${formattedInt}.${decPart ?? ''}`;
  }
  return `${sign}${formattedInt}`;
}

/**
 * Formats an evaluated result for replacing the active field value.
 * - Money & months modes: round to nearest integer (nearest rupee / whole month), clamped >= 0.
 * - Percent mode: up to 2 decimal places, clamped >= 0.
 * - Decimal mode: preserves exact typed decimal precision (stripping tiny float noise), clamped >= 0.
 */
export function formatEvaluatedFieldValue(
  value: number,
  mode: 'money' | 'percent' | 'months' | 'decimal'
): string {
  const safe = Math.max(0, value);
  if (mode === 'decimal') {
    const cleaned = Math.abs(safe) < 1e-12 ? 0 : Number(safe.toPrecision(12));
    return String(cleaned);
  }
  if (mode === 'percent') {
    const rounded = Math.round(safe * 100) / 100;
    return String(rounded);
  }
  return String(Math.round(safe));
}

/**
 * Applies a keypad character (digit, '00', '.', '%', or operator '+','-','×','÷')
 * to the current raw expression string.
 * - Typing an operator twice in a row replaces the previous operator (last one wins).
 * - Prevents multiple decimal points or '%' signs in the same number token.
 */
export function appendCalcKey(prev: string, key: string): string {
  const op = normalizeOperatorChar(key);

  if (op !== null) {
    if (!prev) return prev;
    const lastChar = prev[prev.length - 1];
    if (isCalcOperator(lastChar)) {
      // Last operator wins
      return `${prev.slice(0, -1)}${op}`;
    }
    if (lastChar === '.') {
      const trimmed = prev.slice(0, -1);
      if (!trimmed) return '';
      return `${trimmed}${op}`;
    }
    if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
    return `${prev}${op}`;
  }

  // Extract current number segment (everything after the last operator)
  let lastOpIndex = -1;
  for (let i = prev.length - 1; i >= 0; i--) {
    if (isCalcOperator(prev[i]) && !(i === 0 && prev[i] === '-')) {
      lastOpIndex = i;
      break;
    }
  }
  const prefix = prev.slice(0, lastOpIndex + 1);
  const seg = prev.slice(lastOpIndex + 1);

  if (key === '%') {
    if (!seg || seg === '-' || seg === '.' || seg.endsWith('%')) return prev;
    if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
    return `${prev}%`;
  }

  // Cannot append digits or decimal directly after '%' (user must type an operator or '=')
  if (seg.endsWith('%')) return prev;

  if (key === '.') {
    if (seg.includes('.')) return prev;
    if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
    return seg === '' ? `${prefix}0.` : `${prev}.`;
  }

  if (key === '00') {
    if (seg === '') {
      if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
      return `${prefix}0`;
    }
    if (seg === '0') return prev;
    if (prev.length + 2 > MAX_EXPRESSION_LENGTH) return prev;
    return `${prev}00`;
  }

  // Single digit 0-9
  if (key >= '0' && key <= '9') {
    if (seg === '0') {
      return `${prefix}${key}`;
    }
    if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
    return `${prev}${key}`;
  }

  return prev;
}

export interface CalcKeyStepResult {
  value: string;
  replaceNext: boolean;
}

/**
 * Applies a keypad key press with optional "replace on first key" semantics.
 * When `replaceNext` is true (e.g. right after tapping/focusing a field):
 * - Digits ('0'-'9', '00') replace the current value (`appendCalcKey('', key)`).
 * - '.' replaces the current value with '0.' (`appendCalcKey('', '.')`).
 * - Operators (+, -, ×, ÷) and '%' continue from the current value.
 * - 'BACKSPACE' edits the current value (removes last character).
 * - 'AC' clears to ''.
 * In all those cases, `replaceNext` becomes `false` so subsequent keys edit normally.
 */
export function applyCalcKeyWithReplace(
  prev: string,
  key: string,
  replaceNext: boolean
): CalcKeyStepResult {
  if (key === 'AC') {
    return { value: '', replaceNext: false };
  }
  if (key === 'BACKSPACE') {
    return { value: prev.slice(0, -1), replaceNext: false };
  }

  const op = normalizeOperatorChar(key);
  if (op !== null || key === '%') {
    return { value: appendCalcKey(prev, key), replaceNext: false };
  }

  if (key === '.' || key === '00' || (key >= '0' && key <= '9')) {
    const base = replaceNext ? '' : prev;
    return { value: appendCalcKey(base, key), replaceNext: false };
  }

  return { value: prev, replaceNext };
}

