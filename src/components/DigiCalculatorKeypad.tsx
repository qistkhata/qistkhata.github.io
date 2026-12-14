import React, { useEffect, useState } from 'react';
import { CornerDownLeft, Delete } from 'lucide-react';
import {
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  normalizeOperatorChar,
} from '../utils/calcExpression';
import { formatNumber } from '../utils/formatters';

export type DigiKeypadKey =
  | 'AC'
  | 'M+'
  | 'M-'
  | 'BACKSPACE'
  | '%'
  | '÷'
  | '×'
  | '-'
  | '+'
  | '='
  | 'ENTER'
  | '.'
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9';

interface DigiCalculatorKeypadProps {
  /** Accent color for the tall 2-row Enter button */
  accent?: 'red' | 'green';
  /** Compact height variant for dense screens like the 4-row Bill & Qist Calculator */
  compact?: boolean;
  /** Current raw expression of the active numeric field (used by M+ / M-) */
  activeRawValue?: string;
  /** Called for standard key presses (digits, operators, %, ., AC, BACKSPACE, =, ENTER) */
  onKeyPress: (key: DigiKeypadKey) => void;
  /** Optional callback when user taps the Memory badge to recall memory into the active field */
  onRecallMemory?: (valueStr: string) => void;
  /** Allow physical desktop keyboard typing when no real text input/textarea is focused */
  enableKeyboard?: boolean;
  /** Accessible label for Backspace */
  backspaceAriaLabel?: string;
  /** Accessible label for Enter / Next field */
  enterAriaLabel?: string;
}

/**
 * Universal DigiKhata-style 4-column x 6-row Calculator Keypad.
 * Always dir="ltr" in all 3 languages (Urdu, Roman Urdu, English).
 *
 * Layout:
 *   Row 1: AC   M+   M-   ⌫
 *   Row 2: %    ÷    ×    -
 *   Row 3: 7    8    9    +
 *   Row 4: 4    5    6    =
 *   Row 5: 1    2    3    ↵ (spans rows 5 & 6)
 *   Row 6: 0 (2 cols) .   ↵
 */
export const DigiCalculatorKeypad: React.FC<DigiCalculatorKeypadProps> = ({
  accent = 'green',
  compact = false,
  activeRawValue = '',
  onKeyPress,
  onRecallMemory,
  enableKeyboard = true,
  backspaceAriaLabel = 'Backspace',
  enterAriaLabel = 'Enter / Next',
}) => {
  const [memory, setMemory] = useState<number>(0);

  const handleMemoryOp = (sign: 1 | -1) => {
    const res = evaluateCalcExpression(activeRawValue);
    if (res.valid && res.value !== null) {
      const nextMem = Math.round((memory + sign * res.value) * 100) / 100;
      setMemory(Math.abs(nextMem) < 1e-9 ? 0 : nextMem);
    }
    onKeyPress(sign > 0 ? 'M+' : 'M-');
  };

  useEffect(() => {
    if (!enableKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (tag === 'INPUT') {
          const inp = target as HTMLInputElement;
          // Only bypass physical keyboard shortcuts when user is typing in a real editable text/date input
          if (!inp.readOnly && inp.inputMode !== 'none') {
            return;
          }
        }
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        onKeyPress(e.key as DigiKeypadKey);
      } else if (e.key === '.') {
        e.preventDefault();
        onKeyPress('.');
      } else if (e.key === '%') {
        e.preventDefault();
        onKeyPress('%');
      } else if (normalizeOperatorChar(e.key) !== null) {
        e.preventDefault();
        onKeyPress(normalizeOperatorChar(e.key)! as DigiKeypadKey);
      } else if (e.key === '=') {
        e.preventDefault();
        onKeyPress('=');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onKeyPress('BACKSPACE');
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        onKeyPress('ENTER');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onKeyPress('AC');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableKeyboard, onKeyPress]);

  const rowHeight = compact ? 'min-h-[48px] h-[48px] sm:h-[50px]' : 'min-h-[48px] h-[48px] sm:h-[52px]';
  const digitText = 'text-xl sm:text-2xl';
  const opText = 'text-lg sm:text-xl';
  const fnText = 'text-sm sm:text-base';

  const digitClass = `${rowHeight} rounded-lg bg-white border border-[#CBD5E1] ${digitText} font-bold font-num text-[#0F1F1A] active:bg-[#E2E8F0] active:scale-[0.97] transition shadow-2xs flex items-center justify-center select-none`;
  const opClass = `${rowHeight} rounded-lg bg-[#DCFCE7] border border-[#86EFAC] ${opText} font-bold font-num text-[#065F46] active:bg-[#BBF7D0] active:scale-[0.97] transition flex items-center justify-center select-none`;
  const memClass = `${rowHeight} rounded-lg bg-[#F1F5F9] border border-[#CBD5E1] ${fnText} font-bold font-num text-[#334155] active:bg-[#E2E8F0] active:scale-[0.97] transition flex items-center justify-center select-none`;
  const enterBg =
    accent === 'red'
      ? 'bg-[#B91C1C] border-[#B91C1C] active:bg-[#991B1B]'
      : 'bg-[#15803D] border-[#15803D] active:bg-[#166534]';

  return (
    <div
      dir="ltr"
      className="shrink-0 bg-[#E6ECE9] border-t border-[#CBD5E1] px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] select-none"
    >
      {/* Optional tiny memory recall indicator when M != 0 */}
      {memory !== 0 && (
        <div className="mb-1 flex items-center justify-between px-1.5 py-0.5 rounded-md bg-white/90 border border-[#CBD5E1] text-[11px] font-bold font-num text-[#334155]">
          <button
            type="button"
            onClick={() =>
              onRecallMemory?.(formatEvaluatedFieldValue(Math.abs(memory), 'money'))
            }
            className="text-[#0B6B4F] hover:underline"
          >
            MR: {memory < 0 ? '-' : ''}
            {formatNumber(Math.round(Math.abs(memory)))}
          </button>
          <button
            type="button"
            onClick={() => setMemory(0)}
            className="text-[#B91C1C] px-1.5 hover:underline"
          >
            MC
          </button>
        </div>
      )}

      {/* 4 columns x 6 rows DigiKhata Calculator Keypad */}
      <div className="grid grid-cols-4 grid-rows-6 gap-1">
        {/* Row 1: AC, M+, M-, ⌫ */}
        <button
          type="button"
          onClick={() => onKeyPress('AC')}
          className={`${rowHeight} rounded-lg bg-[#FEF9C3] border border-[#FDE047] ${fnText} font-extrabold font-num text-[#92400E] active:bg-[#FEF08A] active:scale-[0.97] transition flex items-center justify-center select-none`}
        >
          AC
        </button>
        <button
          type="button"
          onClick={() => handleMemoryOp(1)}
          className={memClass}
        >
          M+
        </button>
        <button
          type="button"
          onClick={() => handleMemoryOp(-1)}
          className={memClass}
        >
          M-
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('BACKSPACE')}
          aria-label={backspaceAriaLabel}
          className={`${rowHeight} rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] active:bg-[#FECACA] active:scale-[0.97] transition flex items-center justify-center select-none`}
        >
          <Delete className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        </button>

        {/* Row 2: %, ÷, ×, - */}
        <button
          type="button"
          onClick={() => onKeyPress('%')}
          className={opClass}
        >
          %
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('÷')}
          className={opClass}
        >
          ÷
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('×')}
          className={opClass}
        >
          ×
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('-')}
          className={opClass}
        >
          −
        </button>

        {/* Row 3: 7, 8, 9, + */}
        {(['7', '8', '9'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onKeyPress(k)}
            className={digitClass}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onKeyPress('+')}
          className={opClass}
        >
          +
        </button>

        {/* Row 4: 4, 5, 6, = */}
        {(['4', '5', '6'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onKeyPress(k)}
            className={digitClass}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onKeyPress('=')}
          className={`${rowHeight} rounded-lg bg-[#0B6B4F] border border-[#0B6B4F] ${opText} font-bold font-num text-white active:bg-[#08543D] active:scale-[0.97] transition flex items-center justify-center select-none`}
        >
          =
        </button>

        {/* Row 5: 1, 2, 3, and tall 2-row ↵ (Enter / Next field) */}
        {(['1', '2', '3'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onKeyPress(k)}
            className={digitClass}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onKeyPress('ENTER')}
          aria-label={enterAriaLabel}
          className={`row-span-2 h-full rounded-lg border text-white font-bold active:scale-[0.97] transition flex items-center justify-center shadow-xs select-none ${enterBg}`}
        >
          <CornerDownLeft className={compact ? 'w-5 h-5' : 'w-6 h-6'} />
        </button>

        {/* Row 6: wide 2-col 0, and . */}
        <button
          type="button"
          onClick={() => onKeyPress('0')}
          className={`col-span-2 ${digitClass}`}
        >
          0
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('.')}
          className={digitClass}
        >
          .
        </button>
      </div>
    </div>
  );
};
