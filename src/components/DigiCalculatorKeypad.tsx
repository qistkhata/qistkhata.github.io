import React, { useEffect, useRef, useState } from 'react';
import { Calculator, ChevronDown, CornerDownLeft, Delete } from 'lucide-react';
import {
  evaluateCalcExpression,
  formatEvaluatedFieldValue,
  normalizeOperatorChar,
} from '../utils/calcExpression';
import { formatNumber } from '../utils/formatters';
import { isInteractiveControlForEnter } from '../utils/keyboardEnter';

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
  /** Extra-compact sizing on wide screens (768px and up) while keeping phone sizing unchanged */
  desktopCompact?: boolean;
  /** Hide the visual keypad while keeping the physical keyboard listener active */
  hidden?: boolean;
  /** Show a built-in Hide / Show toggle bar on wide screens (768px+). Defaults to true when desktopCompact is enabled. */
  showDesktopToggle?: boolean;
  /** Localized label for hiding the keypad on wide screens */
  hideKeypadLabel?: string;
  /** Localized label for showing the keypad on wide screens */
  showKeypadLabel?: string;
  /** Current raw expression of the active numeric field (used by M+ / M-) */
  activeRawValue?: string;
  /** Called for standard key presses (digits, operators, %, ., AC, BACKSPACE, =, ENTER) */
  onKeyPress: (key: DigiKeypadKey) => void;
  /** Optional handler invoked on physical keyboard Enter/NumpadEnter (not Tab or on-screen button) */
  onEnterSubmit?: () => void;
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
  desktopCompact = true,
  hidden = false,
  showDesktopToggle = true,
  hideKeypadLabel = 'Hide keypad',
  showKeypadLabel = 'Show keypad',
  activeRawValue = '',
  onKeyPress,
  onEnterSubmit,
  onRecallMemory,
  enableKeyboard = true,
  backspaceAriaLabel = 'Backspace',
  enterAriaLabel = 'Enter / Next',
}) => {
  const [memory, setMemory] = useState<number>(0);
  const [desktopOpen, setDesktopOpen] = useState<boolean>(true);
  const onKeyPressRef = useRef(onKeyPress);
  const onEnterSubmitRef = useRef(onEnterSubmit);

  useEffect(() => {
    onKeyPressRef.current = onKeyPress;
    onEnterSubmitRef.current = onEnterSubmit;
  }, [onKeyPress, onEnterSubmit]);

  const handleMemoryOp = (sign: 1 | -1) => {
    const res = evaluateCalcExpression(activeRawValue);
    if (res.valid && res.value !== null) {
      const nextMem = Math.round((memory + sign * res.value) * 100) / 100;
      setMemory(Math.abs(nextMem) < 1e-9 ? 0 : nextMem);
    }
    onKeyPress(sign > 0 ? 'M+' : 'M-');
  };

  const keepFocusOnMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  useEffect(() => {
    if (!enableKeyboard) return;
    const mapCodeFallback = (code: string): DigiKeypadKey | null => {
      switch (code) {
        case 'Numpad0':
          return '0';
        case 'Numpad1':
          return '1';
        case 'Numpad2':
          return '2';
        case 'Numpad3':
          return '3';
        case 'Numpad4':
          return '4';
        case 'Numpad5':
          return '5';
        case 'Numpad6':
          return '6';
        case 'Numpad7':
          return '7';
        case 'Numpad8':
          return '8';
        case 'Numpad9':
          return '9';
        case 'NumpadDecimal':
          return '.';
        case 'NumpadAdd':
          return '+';
        case 'NumpadSubtract':
          return '-';
        case 'NumpadMultiply':
          return '×';
        case 'NumpadDivide':
          return '÷';
        case 'NumpadEnter':
          return 'ENTER';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;

      const isEnterKey = e.key === 'Enter' || e.code === 'NumpadEnter';
      const target = e.target as HTMLElement | null;

      if (isEnterKey) {
        if (e.shiftKey) return;
        if (isInteractiveControlForEnter(target)) {
          return;
        }
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (onEnterSubmitRef.current) {
          onEnterSubmitRef.current();
        } else {
          onKeyPressRef.current('ENTER');
        }
        return;
      }

      if (target) {
        const tag = target.tagName;
        if (target.isContentEditable) return;
        if (tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (tag === 'INPUT') {
          const inp = target as HTMLInputElement;
          // Bypass physical keyboard shortcuts when typing in a real editable text/date input
          if (!inp.readOnly && inp.inputMode !== 'none') {
            return;
          }
        }
      }

      const op = normalizeOperatorChar(e.key);
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        onKeyPressRef.current(e.key as DigiKeypadKey);
      } else if (e.key === '.' || (e.code === 'NumpadDecimal' && e.key === ',')) {
        e.preventDefault();
        onKeyPressRef.current('.');
      } else if (e.key === '%') {
        e.preventDefault();
        onKeyPressRef.current('%');
      } else if (op !== null) {
        e.preventDefault();
        onKeyPressRef.current(op as DigiKeypadKey);
      } else if (e.key === '=') {
        e.preventDefault();
        onKeyPressRef.current('=');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onKeyPressRef.current('BACKSPACE');
      } else {
        const numpadKey = mapCodeFallback(e.code);
        if (numpadKey !== null) {
          e.preventDefault();
          onKeyPressRef.current(numpadKey);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [enableKeyboard]);

  if (hidden) return null;

  const useDesktopToggle = desktopCompact && showDesktopToggle;
  const phoneRowHeight = compact
    ? 'min-h-[48px] h-[48px] sm:h-[50px]'
    : 'min-h-[48px] h-[48px] sm:h-[52px]';
  const rowHeight = desktopCompact
    ? `${phoneRowHeight} md:min-h-[34px] md:h-[34px]`
    : phoneRowHeight;
  const digitText = desktopCompact ? 'text-xl sm:text-2xl md:text-base' : 'text-xl sm:text-2xl';
  const opText = desktopCompact ? 'text-lg sm:text-xl md:text-sm' : 'text-lg sm:text-xl';
  const fnText = desktopCompact ? 'text-sm sm:text-base md:text-xs' : 'text-sm sm:text-base';

  const digitClass = `${rowHeight} rounded-lg bg-white border border-[#CBD5E1] ${digitText} font-bold font-num text-[#0F1F1A] active:bg-[#E2E8F0] active:scale-[0.97] transition shadow-2xs flex items-center justify-center select-none`;
  const opClass = `${rowHeight} rounded-lg bg-[var(--theme-primary-soft)] border border-[var(--theme-primary-border)] ${opText} font-bold font-num text-[var(--theme-primary-text)] active:brightness-95 active:scale-[0.97] transition flex items-center justify-center select-none`;
  const memClass = `${rowHeight} rounded-lg bg-[#F1F5F9] border border-[#CBD5E1] ${fnText} font-bold font-num text-[#334155] active:bg-[#E2E8F0] active:scale-[0.97] transition flex items-center justify-center select-none`;
  const enterBg =
    accent === 'red'
      ? 'bg-[#B91C1C] border-[#B91C1C] active:bg-[#991B1B]'
      : 'bg-[#15803D] border-[#15803D] active:bg-[#166534]';

  return (
    <div dir="ltr" className="shrink-0 select-none w-full">
      {useDesktopToggle && (
        <div className="hidden md:block bg-white border-t border-[#DDE5E1] px-2 py-1">
          <div className="w-full lg:max-w-[420px] lg:mx-auto">
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={keepFocusOnMouseDown}
              onClick={() => setDesktopOpen((prev) => !prev)}
              aria-expanded={desktopOpen}
              className="w-full min-h-[28px] px-2 rounded-lg border border-[#DDE5E1] bg-[#F7F9F8] hover:bg-[var(--theme-primary-soft)] text-[11px] font-bold text-[#334155] flex items-center justify-center gap-1.5 transition"
            >
              {desktopOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  <span>{hideKeypadLabel}</span>
                </>
              ) : (
                <>
                  <Calculator className="w-3.5 h-3.5 shrink-0 text-[var(--theme-primary)]" />
                  <span>{showKeypadLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <div
        className={`bg-[#E6ECE9] border-t border-[#CBD5E1] px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] ${
          desktopCompact ? 'md:px-2 md:py-1' : ''
        } ${useDesktopToggle && !desktopOpen ? 'md:hidden' : ''}`}
      >
      <div className="w-full lg:max-w-[420px] lg:mx-auto">
      {/* Optional tiny memory recall indicator when M != 0 */}
      {memory !== 0 && (
        <div className="mb-1 flex items-center justify-between px-1.5 py-0.5 rounded-md bg-white/90 border border-[#CBD5E1] text-[11px] font-bold font-num text-[#334155]">
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={keepFocusOnMouseDown}
            onClick={() =>
              onRecallMemory?.(formatEvaluatedFieldValue(Math.abs(memory), 'money'))
            }
            className="text-[var(--theme-primary)] hover:underline"
          >
            MR: {memory < 0 ? '-' : ''}
            {formatNumber(Math.round(Math.abs(memory)))}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={keepFocusOnMouseDown}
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
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('AC')}
          className={`${rowHeight} rounded-lg bg-[#FEF9C3] border border-[#FDE047] ${fnText} font-extrabold font-num text-[#92400E] active:bg-[#FEF08A] active:scale-[0.97] transition flex items-center justify-center select-none`}
        >
          AC
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => handleMemoryOp(1)}
          className={memClass}
        >
          M+
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => handleMemoryOp(-1)}
          className={memClass}
        >
          M-
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('BACKSPACE')}
          aria-label={backspaceAriaLabel}
          className={`${rowHeight} rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] active:bg-[#FECACA] active:scale-[0.97] transition flex items-center justify-center select-none`}
        >
          <Delete
            className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} ${desktopCompact ? 'md:w-3.5 md:h-3.5' : ''}`}
          />
        </button>

        {/* Row 2: %, ÷, ×, - */}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('%')}
          className={opClass}
        >
          %
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('÷')}
          className={opClass}
        >
          ÷
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('×')}
          className={opClass}
        >
          ×
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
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
            tabIndex={-1}
            onMouseDown={keepFocusOnMouseDown}
            onClick={() => onKeyPress(k)}
            className={digitClass}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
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
            tabIndex={-1}
            onMouseDown={keepFocusOnMouseDown}
            onClick={() => onKeyPress(k)}
            className={digitClass}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('=')}
          className={`${rowHeight} rounded-lg bg-[var(--theme-primary)] border border-[var(--theme-primary)] ${opText} font-bold font-num text-white active:bg-[var(--theme-primary-dark)] active:scale-[0.97] transition flex items-center justify-center select-none`}
        >
          =
        </button>

        {/* Row 5: 1, 2, 3, and tall 2-row ↵ (Enter / Next field) */}
        {(['1', '2', '3'] as const).map((k) => (
          <button
            key={k}
            type="button"
            tabIndex={-1}
            onMouseDown={keepFocusOnMouseDown}
            onClick={() => onKeyPress(k)}
            className={digitClass}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('ENTER')}
          aria-label={enterAriaLabel}
          className={`row-span-2 h-full rounded-lg border text-white font-bold active:scale-[0.97] transition flex items-center justify-center shadow-xs select-none ${enterBg}`}
        >
          <CornerDownLeft
            className={`${compact ? 'w-5 h-5' : 'w-6 h-6'} ${desktopCompact ? 'md:w-4 md:h-4' : ''}`}
          />
        </button>

        {/* Row 6: wide 2-col 0, and . */}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('0')}
          className={`col-span-2 ${digitClass}`}
        >
          0
        </button>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={keepFocusOnMouseDown}
          onClick={() => onKeyPress('.')}
          className={digitClass}
        >
          .
        </button>
      </div>
      </div>
      </div>
    </div>
  );
};
