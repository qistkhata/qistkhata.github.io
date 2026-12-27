import React from 'react';
import { X } from 'lucide-react';
import {
  evaluateCalcExpression,
  formatPlainNumberWithCommas,
  hasCalcOperator,
  tokenizeForDisplay,
} from '../utils/calcExpression';
import { formatDecimalNumber, formatNumber } from '../utils/formatters';

interface CalcAmountBoxProps {
  /** Primary large box at top of DigiKhata screen, or compact secondary field */
  variant?: 'primary' | 'compact';
  accent?: 'red' | 'green';
  /** Currency or unit prefix (defaults to 'Rs.'; pass '' for unitless quantity inputs) */
  prefix?: string;
  label?: string;
  rawValue: string;
  active: boolean;
  /** When true, preserve decimal digits in live expression results (for Qty / unit price / decimal amounts) */
  decimal?: boolean;
  placeholder?: string;
  onFocusField: () => void;
  onClearField: () => void;
  clearAriaLabel?: string;
  subText?: React.ReactNode;
}

/**
 * Picks a large bold calculator readout size (44–52px default) and steps down automatically
 * for very long numbers so digits never clip or wrap.
 */
export function getLargeReadoutSizeClass(text: string): string {
  const len = text.length;
  if (len <= 8) return 'text-[46px] sm:text-[52px]';
  if (len <= 10) return 'text-[42px] sm:text-[48px]';
  if (len <= 12) return 'text-[36px] sm:text-[42px]';
  if (len <= 15) return 'text-[30px] sm:text-[34px]';
  if (len <= 18) return 'text-[24px] sm:text-[28px]';
  return 'text-[20px] sm:text-[24px]';
}

export function renderFormattedExpressionTokens(raw: string): React.ReactNode {
  return tokenizeForDisplay(raw).map((tok, i) =>
    tok.type === 'operator' ? (
      <span key={i} className="text-[#D97706] font-bold px-1">
        {tok.value}
      </span>
    ) : (
      <span key={i}>{formatPlainNumberWithCommas(tok.value)}</span>
    )
  );
}

/**
 * Custom numeric display box with inputMode="none" so the native phone keyboard NEVER opens.
 * Primary variant uses a large two-line LTR calculator readout: grey ~20px expression line above
 * and a large 44-52px bold formatted number below that auto-shrinks for long numbers.
 */
export const CalcAmountBox: React.FC<CalcAmountBoxProps> = ({
  variant = 'primary',
  accent = 'green',
  prefix = 'Rs.',
  label,
  rawValue,
  active,
  decimal = false,
  placeholder = '0',
  onFocusField,
  onClearField,
  clearAriaLabel = 'Clear',
  subText,
}) => {
  const evalRes = evaluateCalcExpression(rawValue);
  const isExpr = hasCalcOperator(rawValue);
  const hasLiveResult = isExpr && evalRes.valid && evalRes.value !== null;

  const activeBorder =
    accent === 'red'
      ? 'border-[#B91C1C] ring-4 ring-[#B91C1C]/20 bg-[#FEF2F2]/40'
      : 'border-[#15803D] ring-4 ring-[#15803D]/20 bg-[#ECFDF5]/40';
  const activeDotColor = accent === 'red' ? 'bg-[#B91C1C]' : 'bg-[#15803D]';
  const inactiveBorder = 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]';
  const amountColor =
    accent === 'red' ? 'text-[#B91C1C]' : 'text-[#15803D]';

  const formatLiveEval = (val: number): string =>
    decimal
      ? formatDecimalNumber(Math.max(0, val))
      : formatNumber(Math.max(0, Math.round(val)));

  if (variant === 'primary') {
    const mainNumberText = !rawValue
      ? placeholder
      : isExpr
        ? hasLiveResult
          ? formatLiveEval(evalRes.value!)
          : formatPlainNumberWithCommas(rawValue)
        : formatPlainNumberWithCommas(rawValue);

    const sizeClass = getLargeReadoutSizeClass(
      prefix ? `${prefix} ${mainNumberText}` : mainNumberText
    );

    return (
      <div className="space-y-1">
        <div
          role="button"
          tabIndex={0}
          data-calc-field="true"
          onClick={onFocusField}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === ' ') {
              e.preventDefault();
              onFocusField();
            }
          }}
          dir="ltr"
          className={`relative w-full rounded-2xl border-2 px-3.5 py-2.5 flex flex-col gap-1 cursor-pointer transition shadow-2xs ${
            active ? activeBorder : inactiveBorder
          }`}
        >
          {/* Hidden/readonly input with inputMode="none" to enforce zero OS keyboard popup */}
          <input
            type="text"
            inputMode="none"
            readOnly
            tabIndex={-1}
            aria-label={label || 'Amount'}
            value={rawValue}
            className="sr-only"
          />

          {/* Top bar: small field label + optional clear button */}
          <div className="flex items-center justify-between gap-2 min-h-[24px]">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] truncate">
              {active && (
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full shrink-0 ${activeDotColor}`}
                />
              )}
              <bdi className="bidi-plain">{label || ''}</bdi>
            </span>

            {rawValue ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearField();
                }}
                aria-label={clearAriaLabel}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center shrink-0 transition"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          {/* Line 1: Grey expression line (~20px, LTR right-aligned) */}
          <div className="min-h-[26px] w-full text-right overflow-x-auto whitespace-nowrap">
            {isExpr ? (
              <span className="text-[19px] sm:text-[20px] font-semibold font-num text-[#64748B] leading-tight">
                {renderFormattedExpressionTokens(rawValue)}
              </span>
            ) : (
              <span className="text-[19px] sm:text-[20px] font-num text-transparent select-none leading-tight">
                0
              </span>
            )}
          </div>

          {/* Line 2: Large bold current number (44-52px, auto-shrinking, thousands separators, LTR) */}
          <div className="w-full flex items-baseline justify-end gap-2 min-w-0 overflow-hidden">
            {prefix ? (
              <span
                className={`text-xl sm:text-2xl font-extrabold font-num shrink-0 leading-none ${
                  !rawValue ? 'text-[#94A3B8]' : amountColor
                }`}
              >
                {prefix}
              </span>
            ) : null}
            <span
              className={`${sizeClass} font-extrabold font-num tracking-tight whitespace-nowrap leading-none ${
                !rawValue ? 'text-[#94A3B8]' : amountColor
              }`}
            >
              {mainNumberText}
            </span>
          </div>
        </div>
        {subText}
      </div>
    );
  }

  // Compact secondary numeric field (Cost Price, Advance, Monthly Installment)
  return (
    <div className="min-w-0">
      {label && (
        <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A5D56] mb-1 truncate leading-tight">
          {active && (
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 ${activeDotColor}`}
            />
          )}
          <span className="truncate">{label}</span>
        </p>
      )}
      <div
        role="button"
        tabIndex={0}
        data-calc-field="true"
        onClick={onFocusField}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === ' ') {
            e.preventDefault();
            onFocusField();
          }
        }}
        dir="ltr"
        className={`relative w-full min-h-[44px] rounded-xl border-2 px-2.5 py-1 flex items-center gap-1.5 cursor-pointer transition ${
          active ? activeBorder : inactiveBorder
        }`}
      >
        <input
          type="text"
          inputMode="none"
          readOnly
          tabIndex={-1}
          aria-label={label || 'Amount'}
          value={rawValue}
          className="sr-only"
        />
        {prefix ? (
          <span className="text-xs font-bold font-num text-[#64748B] shrink-0">
            {prefix}
          </span>
        ) : null}

        <div className="flex-1 min-w-0 text-left">
          {!rawValue ? (
            <span className="text-sm font-bold font-num text-[#94A3B8]">{placeholder}</span>
          ) : isExpr ? (
            <div className="min-w-0">
              <div className="text-xs font-bold font-num text-[#0F1F1A] truncate leading-tight">
                {tokenizeForDisplay(rawValue).map((tok, i) =>
                  tok.type === 'operator' ? (
                    <span key={i} className="text-[#D97706] font-extrabold px-0.5">
                      {tok.value}
                    </span>
                  ) : (
                    <span key={i}>{tok.value}</span>
                  )
                )}
              </div>
              {hasLiveResult && (
                <div className="text-[11px] font-bold font-num text-[var(--theme-primary)] leading-tight">
                  = {formatLiveEval(evalRes.value!)}
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm sm:text-base font-bold font-num text-[#0F1F1A] truncate leading-tight">
              {formatPlainNumberWithCommas(rawValue)}
            </div>
          )}
        </div>

        {rawValue && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClearField();
            }}
            aria-label={clearAriaLabel}
            className="w-6 h-6 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {subText}
    </div>
  );
};
