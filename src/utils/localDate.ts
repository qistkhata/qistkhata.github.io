import { useEffect, useState } from 'react';

const YYYY_MM_DD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Formats a Date object as a LOCAL calendar date string (YYYY-MM-DD)
 * built strictly from getFullYear(), getMonth(), and getDate() — never UTC.
 */
export function toLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the device's current LOCAL calendar date as YYYY-MM-DD.
 */
export function getLocalTodayISO(): string {
  return toLocalDateISO(new Date());
}

/**
 * Normalizes a date value to a local YYYY-MM-DD string.
 * - Pure YYYY-MM-DD strings are returned as-is.
 * - Full ISO timestamps (e.g. with "T...Z") are converted to the device's local calendar date.
 * - Empty or invalid values fall back to `fallback` (defaults to local today).
 */
export function normalizeLocalDateISO(
  value: string | undefined | null,
  fallback: string = getLocalTodayISO()
): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  if (YYYY_MM_DD_RE.test(trimmed)) return trimmed;

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalDateISO(parsed);
  }
  return fallback;
}

/**
 * Parses a local YYYY-MM-DD string into [year, month(1-12), day(1-31)],
 * or returns null if invalid.
 */
export function parseLocalDateParts(isoDate: string): [number, number, number] | null {
  const clean = normalizeLocalDateISO(isoDate, '');
  const match = YYYY_MM_DD_RE.exec(clean);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return [y, m, d];
}

export const MIN_VALID_DATE_YEAR = 2000;

export function getMaxValidDateYear(now: Date = new Date()): number {
  return now.getFullYear() + 5;
}

export function getValidDateBounds(now: Date = new Date()): {
  min: string;
  max: string;
  minYear: number;
  maxYear: number;
} {
  const maxYear = getMaxValidDateYear(now);
  return {
    min: `${MIN_VALID_DATE_YEAR}-01-01`,
    max: `${maxYear}-12-31`,
    minYear: MIN_VALID_DATE_YEAR,
    maxYear,
  };
}

/**
 * Validates that a YYYY-MM-DD string is a real calendar date with year
 * between 2000 and (current year + 5), inclusive.
 */
export function isValidAppDateISO(isoDate: string, now: Date = new Date()): boolean {
  const trimmed = (isoDate || '').trim();
  const match = YYYY_MM_DD_RE.exec(trimmed);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const maxYear = getMaxValidDateYear(now);
  if (y < MIN_VALID_DATE_YEAR || y > maxYear) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Adds whole calendar months to a local YYYY-MM-DD string, clamping day-of-month safely.
 */
export function addMonthsLocalISO(isoDate: string, monthsToAdd: number): string {
  const parts = parseLocalDateParts(isoDate);
  if (!parts) return getLocalTodayISO();
  const [y, m, d] = parts;
  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfMonth);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

/**
 * Adds whole calendar days to a local YYYY-MM-DD string using pure UTC calendar math
 * so DST transitions never shift the result by a day.
 */
export function addDaysLocalISO(isoDate: string, daysToAdd: number): string {
  const parts = parseLocalDateParts(isoDate);
  if (!parts) return getLocalTodayISO();
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

/**
 * Computes the exact difference in whole calendar days between two local YYYY-MM-DD dates:
 * (toISO - fromISO). Uses pure calendar-day arithmetic so DST shifts never cause off-by-1 errors.
 */
export function daysBetweenLocalISO(fromISO: string, toISO: string): number {
  const fromParts = parseLocalDateParts(fromISO);
  const toParts = parseLocalDateParts(toISO);
  if (!fromParts || !toParts) return 0;
  const [y1, m1, d1] = fromParts;
  const [y2, m2, d2] = toParts;
  const day1 = Date.UTC(y1, m1 - 1, d1);
  const day2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((day2 - day1) / MS_PER_DAY);
}

/**
 * React hook returning the current local YYYY-MM-DD date and automatically updating
 * if the calendar day rolls over while the app stays open.
 */
export function useLocalTodayISO(): string {
  const [today, setToday] = useState<string>(() => getLocalTodayISO());

  useEffect(() => {
    const sync = () => {
      const next = getLocalTodayISO();
      setToday((prev) => (prev === next ? prev : next));
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };

    const interval = window.setInterval(sync, 60_000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return today;
}
