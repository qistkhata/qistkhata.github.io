import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Bundle the PDF.js worker locally via Vite ?url import so parsing works 100% offline (no CDN).
GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfTextToken {
  str: string;
  x: number;
  y: number;
  width: number;
  centerX: number;
  fontSize: number;
}

export interface PdfLine {
  page: number;
  y: number;
  tokens: PdfTextToken[];
  text: string;
}

export type RowClassification = 'debit' | 'credit';

export interface ParsedPdfRow {
  rowNumber: number;
  date: string; // YYYY-MM-DD
  details: string;
  amount: number;
  signedBalance: number;
  balanceDisplay: string; // e.g. "Rs 17,440 dr", "Rs 20 cr", "Rs 0"
  youGave: number;
  youGot: number;
  byBalance: RowClassification;
  byPosition: RowClassification | 'unknown';
  methodMismatch: boolean;
  page: number;
}

export interface PdfCheckResult {
  id:
    | 'openingZero'
    | 'countMatches'
    | 'sequentialNumbers'
    | 'sumsMatchSummary'
    | 'finalBalanceMatchesNet'
    | 'grandTotalMatches'
    | 'methodsAgree';
  passed: boolean;
  detail: string;
}

export interface ParsedDigiKhataPdf {
  fileName: string;
  customerName: string;
  phone: string | null;
  pageCount: number;
  openingBalance: number | null;
  totalDebitSummary: number | null;
  totalCreditSummary: number | null;
  netBalanceSummary: number | null;
  netBalanceQualifier: 'will_give' | 'will_get' | 'settled' | 'dr' | 'cr' | null;
  declaredEntriesCount: number | null;
  grandTotalDebit: number | null;
  grandTotalCredit: number | null;
  parsedTotalDebit: number;
  parsedTotalCredit: number;
  finalSignedBalance: number;
  firstDate: string | null;
  lastDate: string | null;
  rows: ParsedPdfRow[];
  checks: PdfCheckResult[];
  importable: boolean;
  rawSummaryLines: string[];
  rawLines: string[];
  parseError?: string;
}

const ZERO_WIDTH_AND_BIDI_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670]/g;

const ARABIC_SCRIPT_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_TOKEN_RE = /^[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\u0640\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\s]+$/;

/** Normalizes extracted Urdu/English display names via NFKC, stripping zero-width chars & tatweel. */
export function normalizeUrduDisplayName(raw: string): string {
  return (raw || '')
    .normalize('NFKC')
    .replace(ZERO_WIDTH_AND_BIDI_RE, '')
    .replace(/\u0640/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** If a single token arrived as Arabic letters separated by single spaces, collapse and reverse them. */
function collapseSpacedArabicToken(str: string): string {
  const cleaned = str.replace(ZERO_WIDTH_AND_BIDI_RE, '').replace(/\u0640/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    const singleLetterCount = parts.filter(
      (p) => Array.from(p).length === 1 && ARABIC_SCRIPT_CHAR_RE.test(p)
    ).length;
    if (singleLetterCount === parts.length || singleLetterCount / parts.length >= 0.7) {
      return cleaned
        .split(/\s{2,}/)
        .reverse()
        .map((word) => Array.from(word.replace(/ /g, '')).reverse().join(''))
        .join(' ')
        .trim();
    }
  }
  return cleaned;
}

/**
 * Reconstructs a title line containing separate visual-order Urdu letter items and Latin runs:
 * - Consecutive Arabic-script items form one Urdu run, sorted by x descending, joined without spaces
 *   except where the horizontal gap exceeds 0.3 * fontSize.
 * - Latin runs remain left-to-right.
 * - Runs are joined in visual left-to-right order, "Statement" is removed, and NFKC is applied.
 */
function reconstructTitleLine(tokens: PdfTextToken[]): string {
  const sortedLtr = [...tokens].sort((a, b) => a.x - b.x);
  const runs: Array<{ type: 'urdu' | 'latin'; tokens: PdfTextToken[] }> = [];

  for (const tok of sortedLtr) {
    const stripped = tok.str.replace(ZERO_WIDTH_AND_BIDI_RE, '').trim();
    if (!stripped) continue;
    const isUrdu = ARABIC_SCRIPT_CHAR_RE.test(stripped) && ARABIC_TOKEN_RE.test(stripped);
    const type: 'urdu' | 'latin' = isUrdu ? 'urdu' : 'latin';
    const last = runs[runs.length - 1];
    if (last && last.type === type) {
      last.tokens.push(tok);
    } else {
      runs.push({ type, tokens: [tok] });
    }
  }

  const runStrings = runs.map((run) => {
    if (run.type === 'latin') {
      return run.tokens.map((t) => t.str).join(' ');
    }
    if (run.tokens.length === 1) {
      return collapseSpacedArabicToken(run.tokens[0].str);
    }
    // Sort Urdu run by x descending (RTL reading order)
    const sortedRtl = [...run.tokens].sort((a, b) => b.x - a.x);
    let out = '';
    for (let i = 0; i < sortedRtl.length; i++) {
      const curr = sortedRtl[i];
      const text = collapseSpacedArabicToken(curr.str);
      if (i > 0) {
        const prev = sortedRtl[i - 1];
        const gap = prev.x - (curr.x + curr.width);
        if (gap > 2.5) {
          out += ' ';
        }
      }
      out += text;
    }
    return out;
  });

  const combined = runStrings
    .join(' ')
    .replace(/\bstatement\b/gi, '')
    .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '');

  return normalizeUrduDisplayName(combined);
}

/** Normalizes a name for fuzzy matching: strips spaces, unifies ی/ي, ک/ك, ہ/ه/ۃ, lowercases Latin. */
export function normalizeForCustomerMatch(raw: string): string {
  return normalizeUrduDisplayName(raw)
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[\u064A\u0649]/g, '\u06CC') // ي/ى -> ی
    .replace(/\u0643/g, '\u06A9') // ك -> ک
    .replace(/[\u0647\u06C3\u0629]/g, '\u06C1') // ه/ۃ/ة -> ہ
    .replace(/\s+/g, '')
    .toLowerCase();
}

interface MergedCellToken {
  text: string;
  x: number;
  endX: number;
  centerX: number;
  isMoney: boolean;
  rawAmount: number;
  suffix: 'dr' | 'cr' | null;
  signedValue: number;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  sept: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

const Y_LINE_TOLERANCE = 3.2;

/** Formats a signed number with DigiKhata dr/cr notation. */
export function formatSignedBalance(val: number): string {
  const rounded = Math.round(val || 0);
  if (rounded > 0) return `Rs ${rounded.toLocaleString('en-US')} dr`;
  if (rounded < 0) return `Rs ${Math.abs(rounded).toLocaleString('en-US')} cr`;
  return 'Rs 0';
}

function parsePlainNumber(raw: string): number {
  const cleaned = raw.replace(/rs\.?/gi, '').replace(/[,\s]/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(Math.abs(num)) : 0;
}

/**
 * Parses a signed DigiKhata balance string:
 * dr = positive, cr = negative, no suffix = 0.
 */
function parseSignedBalance(raw: string): {
  signed: number;
  abs: number;
  suffix: 'dr' | 'cr' | null;
} {
  const suffixMatch = raw.match(/\b(dr|cr)\b/i);
  const suffix = suffixMatch
    ? (suffixMatch[1].toLowerCase() as 'dr' | 'cr')
    : null;
  const numStr = raw.replace(/\b(dr|cr)\b/gi, '');
  const abs = parsePlainNumber(numStr);
  if (suffix === 'dr') return { signed: abs, abs, suffix };
  if (suffix === 'cr') return { signed: -abs, abs, suffix };
  return { signed: 0, abs, suffix: null };
}

function parseMoneyString(raw: string): {
  matched: boolean;
  rawAmount: number;
  suffix: 'dr' | 'cr' | null;
  signedValue: number;
} {
  const trimmed = raw.trim();
  const m = trimmed.match(/^(?:rs\.?\s*)?([\d,]+(?:\.\d{1,2})?)(?:\s*(dr|cr))?$/i);
  if (!m) {
    return { matched: false, rawAmount: 0, suffix: null, signedValue: 0 };
  }
  const hasRs = /^rs\.?\s*/i.test(trimmed);
  const hasComma = m[1].includes(',');
  const suffix = m[2] ? (m[2].toLowerCase() as 'dr' | 'cr') : null;
  if (!hasRs && !suffix && !hasComma && m[1].length < 1) {
    return { matched: false, rawAmount: 0, suffix: null, signedValue: 0 };
  }
  const rawAmount = parsePlainNumber(m[1]);
  const signedValue = suffix === 'dr' ? rawAmount : suffix === 'cr' ? -rawAmount : 0;
  return { matched: true, rawAmount, suffix, signedValue };
}

/** Converts "05 Nov 23" (or "5 Nov 2023") into "YYYY-MM-DD". */
function parseDigiKhataDate(dd: string, mon: string, yy: string): string | null {
  const day = Number(dd);
  const mm = MONTH_MAP[mon.toLowerCase()];
  if (!mm || !Number.isFinite(day) || day < 1 || day > 31) return null;
  const yearNum = yy.length === 2 ? 2000 + Number(yy) : Number(yy);
  if (!Number.isFinite(yearNum) || yearNum < 2000 || yearNum > 2100) return null;
  return `${yearNum}-${mm}-${String(day).padStart(2, '0')}`;
}

function extractLinesFromPageItems(
  items: Array<Record<string, unknown>>,
  pageNumber: number
): PdfLine[] {
  const tokens: PdfTextToken[] = [];
  for (const item of items) {
    const str = typeof item.str === 'string' ? item.str : '';
    if (!str.trim()) continue;
    const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
    const x = Number(transform[4]) || 0;
    const y = Number(transform[5]) || 0;
    const width = Number(item.width) || 0;
    const heightVal = Number(item.height) || 0;
    const scaleY = Math.hypot(Number(transform[2]) || 0, Number(transform[3]) || 0);
    const fontSize = heightVal > 0 ? heightVal : scaleY > 0 ? scaleY : 12;
    tokens.push({
      str: str.trim(),
      x,
      y,
      width,
      centerX: x + width / 2,
      fontSize,
    });
  }

  // Group into horizontal lines by y coordinate
  const lineGroups: Array<{ avgY: number; tokens: PdfTextToken[] }> = [];
  const sortedByY = [...tokens].sort((a, b) => b.y - a.y || a.x - b.x);

  for (const tok of sortedByY) {
    let bestGroup: { avgY: number; tokens: PdfTextToken[] } | null = null;
    let bestDiff = Y_LINE_TOLERANCE + 0.001;
    for (const g of lineGroups) {
      const diff = Math.abs(g.avgY - tok.y);
      if (diff <= Y_LINE_TOLERANCE && diff < bestDiff) {
        bestDiff = diff;
        bestGroup = g;
      }
    }
    if (bestGroup) {
      const n = bestGroup.tokens.length;
      bestGroup.avgY = (bestGroup.avgY * n + tok.y) / (n + 1);
      bestGroup.tokens.push(tok);
    } else {
      lineGroups.push({ avgY: tok.y, tokens: [tok] });
    }
  }

  return lineGroups
    .sort((a, b) => b.avgY - a.avgY)
    .map((g) => {
      const sortedTokens = g.tokens.sort((a, b) => a.x - b.x);
      return {
        page: pageNumber,
        y: g.avgY,
        tokens: sortedTokens,
        text: sortedTokens.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim(),
      };
    });
}

/** Merges split PDF text items belonging to the same currency value (e.g. "Rs" + "17,440" + "dr"). */
function mergeRowMoneyTokens(tokens: PdfTextToken[]): MergedCellToken[] {
  const merged: MergedCellToken[] = [];
  let i = 0;
  while (i < tokens.length) {
    const cur = tokens[i];
    const next = tokens[i + 1];
    const next2 = tokens[i + 2];

    // Pattern A: "Rs" | "17,440" | "dr"/"cr"
    if (/^rs\.?$/i.test(cur.str) && next && /^[\d,]+(?:\.\d{1,2})?$/.test(next.str)) {
      const hasSuffix = next2 && /^(dr|cr)$/i.test(next2.str);
      const endTok = hasSuffix ? next2 : next;
      const combinedText = hasSuffix
        ? `${cur.str} ${next.str} ${next2.str}`
        : `${cur.str} ${next.str}`;
      const info = parseMoneyString(combinedText);
      merged.push({
        text: combinedText,
        x: cur.x,
        endX: endTok.x + endTok.width,
        centerX: (cur.x + endTok.x + endTok.width) / 2,
        isMoney: info.matched,
        rawAmount: info.rawAmount,
        suffix: info.suffix,
        signedValue: info.signedValue,
      });
      i += hasSuffix ? 3 : 2;
      continue;
    }

    // Pattern B: "Rs 17,440" | "dr"/"cr" OR "17,440" | "dr"/"cr"
    if (
      /^(?:rs\.?\s*)?[\d,]+(?:\.\d{1,2})?$/i.test(cur.str) &&
      next &&
      /^(dr|cr)$/i.test(next.str)
    ) {
      const combinedText = `${cur.str} ${next.str}`;
      const info = parseMoneyString(combinedText);
      merged.push({
        text: combinedText,
        x: cur.x,
        endX: next.x + next.width,
        centerX: (cur.x + next.x + next.width) / 2,
        isMoney: info.matched,
        rawAmount: info.rawAmount,
        suffix: info.suffix,
        signedValue: info.signedValue,
      });
      i += 2;
      continue;
    }

    // Single token: check if it looks like a money amount (requires Rs prefix, dr/cr suffix, comma, or pure digits)
    const isStrictMoney =
      /^(?:rs\.?\s*)?[\d,]+(?:\.\d{1,2})?(?:\s*(?:dr|cr))?$/i.test(cur.str) &&
      (/rs/i.test(cur.str) || /(?:dr|cr)/i.test(cur.str) || cur.str.includes(',') || /^\d+$/.test(cur.str));
    const info = isStrictMoney ? parseMoneyString(cur.str) : { matched: false, rawAmount: 0, suffix: null, signedValue: 0 };

    merged.push({
      text: cur.str,
      x: cur.x,
      endX: cur.x + cur.width,
      centerX: cur.centerX,
      isMoney: info.matched,
      rawAmount: info.rawAmount,
      suffix: info.suffix,
      signedValue: info.signedValue,
    });
    i += 1;
  }
  return merged;
}

function isIgnoredBoilerplateLine(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('start using digikhata')) return true;
  if (lower === 'install' || /\binstall\b/i.test(text) && lower.includes('digikhata')) return true;
  if (lower.includes('help:')) return true;
  if (lower.includes('report generated')) return true;
  if (lower.includes('digikhata.pk')) return true;
  if (/^page\s+\d+\s+of\s+\d+$/i.test(text.trim())) return true;
  return false;
}

function isTableHeaderLine(text: string): boolean {
  const lower = text.toLowerCase();
  return lower.includes('debit') && lower.includes('credit') && lower.includes('balance');
}

function extractMoneyFromText(text: string): string | null {
  const m = text.match(/rs\.?\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:dr|cr))?/i);
  if (m) return m[0];
  const m2 = text.match(/[\d,]+(?:\.\d{1,2})?\s*(?:dr|cr)\b/i);
  return m2 ? m2[0] : null;
}

function findSummaryColumnCenters(line: PdfLine): {
  debitX: number | null;
  creditX: number | null;
  balanceX: number | null;
} {
  let debitX: number | null = null;
  let creditX: number | null = null;
  let balanceX: number | null = null;
  for (const t of line.tokens) {
    const low = t.str.toLowerCase();
    if (low.includes('debit') && debitX === null) debitX = t.centerX;
    else if (low.includes('credit') && creditX === null) creditX = t.centerX;
    else if (low.includes('balance') && balanceX === null) balanceX = t.centerX;
  }
  return { debitX, creditX, balanceX };
}

type SummaryKey =
  | 'openingBalance'
  | 'totalDebit'
  | 'totalCredit'
  | 'netBalance'
  | 'runningBalance';

type NetQualifier = 'will_give' | 'will_get' | 'settled' | 'dr' | 'cr' | null;

interface ExtractedSummaryField {
  absAmount: number | null;
  suffix: 'dr' | 'cr' | null;
  qualifier: NetQualifier;
}

const SUMMARY_LABEL_PATTERNS: Array<{ key: SummaryKey; pattern: RegExp }> = [
  { key: 'openingBalance', pattern: /opening\s*balance/gi },
  { key: 'totalDebit', pattern: /total\s*debit(?:\s*\(\s*-\s*\))?/gi },
  { key: 'totalCredit', pattern: /total\s*credit(?:\s*\(\s*\+\s*\))?/gi },
  { key: 'netBalance', pattern: /net\s*balance/gi },
  { key: 'runningBalance', pattern: /running\s*balance/gi },
];

function detectQualifier(text: string, suffix: 'dr' | 'cr' | null): NetQualifier {
  const low = text.toLowerCase();
  if (low.includes('settled')) return 'settled';
  if (low.includes('will give')) return 'will_give';
  if (low.includes('will get')) return 'will_get';
  if (suffix === 'dr') return 'dr';
  if (suffix === 'cr') return 'cr';
  return null;
}

function findLabelStartXOnLine(line: PdfLine, baseRe: RegExp): number | null {
  const m = line.text.match(baseRe);
  if (!m || m.index === undefined) return null;
  const matchStart = m.index;
  const matchEnd = m.index + m[0].length;

  let cursor = 0;
  for (const tok of line.tokens) {
    const tokStart = cursor;
    const tokEnd = cursor + tok.str.length;
    if (tokEnd > matchStart && tokStart < matchEnd) {
      return tok.x;
    }
    cursor = tokEnd + 1;
  }
  return line.tokens[0]?.x ?? null;
}

/** Filters out parenthesized annotation tokens like "(settled)", "(on 21 Dec 26)", "(Ali will give)". */
function stripParenthesizedTokens(tokens: PdfTextToken[]): PdfTextToken[] {
  const out: PdfTextToken[] = [];
  let depth = 0;
  for (const tok of tokens) {
    const s = tok.str;
    if (depth === 0 && s.startsWith('(')) {
      let local = 0;
      for (const ch of s) {
        if (ch === '(') local += 1;
        else if (ch === ')') local = Math.max(0, local - 1);
      }
      depth += local;
      continue;
    }
    if (depth > 0) {
      for (const ch of s) {
        if (ch === '(') depth += 1;
        else if (ch === ')') depth = Math.max(0, depth - 1);
      }
      continue;
    }
    out.push(tok);
  }
  return out;
}

/** Assigns an x-position to the summary label with the nearest x start on its left (x >= label.x - 5). */
function assignToLeftLabel(
  x: number,
  sortedLabels: Array<{ key: SummaryKey; x: number }>
): SummaryKey | null {
  let chosen: SummaryKey | null = null;
  for (const lbl of sortedLabels) {
    if (x >= lbl.x - 5) {
      chosen = lbl.key;
    } else {
      break;
    }
  }
  return chosen;
}

/**
 * Extracts values from side-by-side DigiKhata summary boxes:
 * - Finds the horizontal labels line (containing 2+ of Opening Balance, Total Debit (-),
 *   Total Credit (+), Net Balance, Running Balance) and records each label's x start.
 * - Scans lines BELOW the labels line and ABOVE "No. of Entries" on the same page.
 * - Ignores parenthesized texts like "(settled)", "(on ...)", "(... will give)" when extracting amounts.
 * - Assigns each amount to the label with the nearest x start on its left (amount.x >= label.x - 5),
 *   keeping the FIRST (highest on page) amount per label.
 * - Collects full box text (including parentheses) for Net Balance sign detection.
 */
function extractSummaryFields(
  allLines: PdfLine[],
  noEntriesLineIdx: number,
  firstTableHeaderIdx: number
): Record<SummaryKey, ExtractedSummaryField> {
  const result: Record<SummaryKey, ExtractedSummaryField> = {
    openingBalance: { absAmount: null, suffix: null, qualifier: null },
    totalDebit: { absAmount: null, suffix: null, qualifier: null },
    totalCredit: { absAmount: null, suffix: null, qualifier: null },
    netBalance: { absAmount: null, suffix: null, qualifier: null },
    runningBalance: { absAmount: null, suffix: null, qualifier: null },
  };

  if (allLines.length === 0) return result;

  // Find the line that contains the side-by-side summary labels (2+ matching labels)
  const searchUpperBound =
    noEntriesLineIdx > 0
      ? noEntriesLineIdx
      : firstTableHeaderIdx > 0
        ? firstTableHeaderIdx
        : Math.min(allLines.length, 30);

  let labelsLineIdx = -1;
  let bestCount = 0;
  let labels: Array<{ key: SummaryKey; x: number }> = [];

  for (let i = 0; i < searchUpperBound; i++) {
    const line = allLines[i];
    const found: Array<{ key: SummaryKey; x: number }> = [];
    for (const def of SUMMARY_LABEL_PATTERNS) {
      const re = new RegExp(def.pattern.source, 'i');
      if (!re.test(line.text)) continue;
      const startX = findLabelStartXOnLine(line, re);
      if (startX !== null) {
        found.push({ key: def.key, x: startX });
      }
    }
    if (found.length >= 2 && found.length > bestCount) {
      bestCount = found.length;
      labelsLineIdx = i;
      labels = found;
    }
  }

  if (labelsLineIdx < 0 || labels.length === 0) {
    return result;
  }

  labels.sort((a, b) => a.x - b.x);
  const labelsPage = allLines[labelsLineIdx].page;

  // Scan lines strictly BELOW the labels line and strictly ABOVE "No. of Entries"
  const upperBoundIdx =
    noEntriesLineIdx > labelsLineIdx
      ? noEntriesLineIdx
      : firstTableHeaderIdx > labelsLineIdx
        ? firstTableHeaderIdx
        : allLines.length;

  const boxTextByKey: Record<SummaryKey, string[]> = {
    openingBalance: [],
    totalDebit: [],
    totalCredit: [],
    netBalance: [],
    runningBalance: [],
  };

  for (let i = labelsLineIdx + 1; i < upperBoundIdx; i++) {
    const line = allLines[i];
    if (line.page !== labelsPage) break;
    if (isIgnoredBoilerplateLine(line.text)) continue;

    // Collect full token text (including parentheses) per column for qualifier detection
    for (const tok of line.tokens) {
      const key = assignToLeftLabel(tok.x, labels);
      if (key) boxTextByKey[key].push(tok.str);
    }

    // Ignore "(settled)", "(on ...)", "(... will give/get)" when extracting amounts
    const valueTokens = stripParenthesizedTokens(line.tokens);
    const merged = mergeRowMoneyTokens(valueTokens).filter(
      (t) => t.isMoney && (/rs/i.test(t.text) || t.suffix !== null || t.text.includes(','))
    );

    for (const mt of merged) {
      const key = assignToLeftLabel(mt.x, labels);
      if (!key) continue;
      // Keep the FIRST (highest on page) amount for each label
      if (result[key].absAmount !== null) continue;
      const parsed = parseSignedBalance(mt.text);
      result[key] = {
        absAmount: parsed.abs,
        suffix: parsed.suffix,
        qualifier: parsed.suffix === 'dr' ? 'dr' : parsed.suffix === 'cr' ? 'cr' : null,
      };
    }
  }

  // Apply box-text qualifiers ("will give", "will get", "settled") for every box, especially Net Balance
  for (const key of Object.keys(result) as SummaryKey[]) {
    if (result[key].absAmount === null) continue;
    const colText = boxTextByKey[key].join(' ');
    const qual = detectQualifier(colText, result[key].suffix);
    if (qual) result[key].qualifier = qual;
  }

  return result;
}

/**
 * Parses a single text-based DigiKhata customer statement PDF file completely locally.
 * Performs NO IndexedDB writes and NO network calls.
 */
export async function parseDigiKhataStatementPdf(file: File): Promise<ParsedDigiKhataPdf> {
  const fallbackName = normalizeUrduDisplayName(file.name.replace(/\.pdf$/i, ''));
  const emptyResult = (errMsg: string): ParsedDigiKhataPdf => ({
    fileName: file.name,
    customerName: fallbackName,
    phone: null,
    pageCount: 0,
    openingBalance: null,
    totalDebitSummary: null,
    totalCreditSummary: null,
    netBalanceSummary: null,
    netBalanceQualifier: null,
    declaredEntriesCount: null,
    grandTotalDebit: null,
    grandTotalCredit: null,
    parsedTotalDebit: 0,
    parsedTotalCredit: 0,
    finalSignedBalance: 0,
    firstDate: null,
    lastDate: null,
    rows: [],
    checks: [],
    importable: false,
    rawSummaryLines: [],
    rawLines: [],
    parseError: errMsg,
  });

  let pageCount = 0;
  const allLines: PdfLine[] = [];

  try {
    const buf = await file.arrayBuffer();
    const loadingTask = getDocument({
      data: new Uint8Array(buf),
    });
    try {
      const pdf = await loadingTask.promise;
      pageCount = pdf.numPages;

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const pageLines = extractLinesFromPageItems(
          content.items as unknown as Array<Record<string, unknown>>,
          p
        );
        allLines.push(...pageLines);
      }
    } finally {
      await loadingTask.destroy();
    }
  } catch (err) {
    return emptyResult(
      err instanceof Error ? err.message : 'Unable to read this PDF file.'
    );
  }

  const rawLines = allLines.map(
    (l) => `[P${l.page} y=${Math.round(l.y)}] ${l.text}`
  );

  // 1. Find customer name from title line containing "Statement"
  let statementLineIdx = -1;
  let customerName = '';
  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i];
    if (isIgnoredBoilerplateLine(line.text)) continue;
    if (/\bstatement\b/i.test(line.text)) {
      statementLineIdx = i;
      customerName = reconstructTitleLine(line.tokens);
      break;
    }
  }
  if (!customerName) {
    customerName = normalizeUrduDisplayName(file.name.replace(/\.pdf$/i, '').trim());
  }

  // 2. Optional "Phone Number: <digits>" directly under the title (ignore header/footer shop phones)
  let phone: string | null = null;
  if (statementLineIdx >= 0) {
    for (let i = statementLineIdx + 1; i < Math.min(allLines.length, statementLineIdx + 6); i++) {
      const line = allLines[i];
      if (isIgnoredBoilerplateLine(line.text) || isTableHeaderLine(line.text)) break;
      const pm = line.text.match(/phone\s*number\s*:\s*([+\d][\d\s-]{4,})/i);
      if (pm) {
        phone = pm[1].replace(/\s+/g, ' ').trim();
        break;
      }
    }
  }

  // 3. Locate "No. of Entries" line and first table header line
  const firstTableHeaderIdx = allLines.findIndex((l) => isTableHeaderLine(l.text));
  let noEntriesLineIdx = -1;
  let declaredEntriesCount: number | null = null;
  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i];
    const em = line.text.match(/no\.?\s*of\s*entries\s*:?\s*(\d+)/i);
    if (em) {
      noEntriesLineIdx = i;
      declaredEntriesCount = Number(em[1]);
      break;
    }
  }

  // Debug: print every line from the title line down to the "No. of Entries" line as [x, width, text]
  const headerStartIdx = statementLineIdx >= 0 ? statementLineIdx : 0;
  const headerEndIdx =
    noEntriesLineIdx >= headerStartIdx
      ? noEntriesLineIdx
      : firstTableHeaderIdx > headerStartIdx
        ? firstTableHeaderIdx
        : Math.min(allLines.length - 1, headerStartIdx + 24);
  const rawSummaryLines =
    allLines.length > 0
      ? allLines.slice(headerStartIdx, headerEndIdx + 1).map((l) => {
          const itemsStr = l.tokens
            .map((t) => `x=${Math.round(t.x)} w=${Math.round(t.width)} ${t.str}`)
            .join(' | ');
          return `[P${l.page} y=${Math.round(l.y)}] ${itemsStr}`;
        })
      : [];

  // 4. Read side-by-side summary box values (x >= label.x - 5, lines below labels & above No. of Entries)
  const summaryFields = extractSummaryFields(allLines, noEntriesLineIdx, firstTableHeaderIdx);
  let openingBalance: number | null =
    summaryFields.openingBalance.absAmount !== null
      ? summaryFields.openingBalance.suffix === 'cr'
        ? -summaryFields.openingBalance.absAmount
        : summaryFields.openingBalance.absAmount
      : null;
  const totalDebitSummary: number | null = summaryFields.totalDebit.absAmount;
  const totalCreditSummary: number | null = summaryFields.totalCredit.absAmount;
  const netBalanceAbs: number | null = summaryFields.netBalance.absAmount;
  const netBalanceQualifier: NetQualifier = summaryFields.netBalance.qualifier;

  // 5. Walk all lines to detect column headers, Opening Balance row, Grand Total, and data rows
  let debitColX: number | null = null;
  let creditColX: number | null = null;
  let balanceColX: number | null = null;
  let skippedFirstOpeningRow = false;
  let grandTotalDebit: number | null = null;
  let grandTotalCredit: number | null = null;

  interface RawParsedRow {
    rowNumber: number;
    date: string;
    details: string;
    amount: number;
    amountCenterX: number | null;
    signedBalance: number;
    balanceDisplay: string;
    page: number;
  }

  const rawRows: RawParsedRow[] = [];

  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i];
    const text = line.text;

    if (isIgnoredBoilerplateLine(text)) continue;

    // Update column x-positions on every repeated table header
    if (isTableHeaderLine(text)) {
      const cols = findSummaryColumnCenters(line);
      if (cols.debitX !== null) debitColX = cols.debitX;
      if (cols.creditX !== null) creditColX = cols.creditX;
      if (cols.balanceX !== null) balanceColX = cols.balanceX;
      continue;
    }

    // Extract Grand Total row sums and skip it as a data row
    if (/grand\s*total/i.test(text)) {
      const gtTokens = mergeRowMoneyTokens(line.tokens).filter(
        (t) => t.isMoney && (/rs/i.test(t.text) || t.text.includes(',') || t.rawAmount >= 0)
      );
      // Filter out any non-numeric words; keep tokens that contain digits
      const numericGt = gtTokens.filter((t) => /\d/.test(t.text));
      if (numericGt.length >= 2 && debitColX !== null && creditColX !== null) {
        let bestDebit: MergedCellToken | null = null;
        let bestCredit: MergedCellToken | null = null;
        let bestDebitDist = Infinity;
        let bestCreditDist = Infinity;
        for (const tok of numericGt) {
          const dd = Math.abs(tok.centerX - debitColX);
          const dc = Math.abs(tok.centerX - creditColX);
          if (dd <= dc && dd < bestDebitDist) {
            bestDebitDist = dd;
            bestDebit = tok;
          } else if (dc < dd && dc < bestCreditDist) {
            bestCreditDist = dc;
            bestCredit = tok;
          }
        }
        grandTotalDebit = bestDebit ? bestDebit.rawAmount : null;
        grandTotalCredit = bestCredit ? bestCredit.rawAmount : null;
      } else if (numericGt.length >= 2) {
        grandTotalDebit = numericGt[0].rawAmount;
        grandTotalCredit = numericGt[1].rawAmount;
      }
      continue;
    }

    // Skip the first "Opening Balance" row inside the table (and use it as fallback if box value wasn't found)
    if (/opening\s*balance/i.test(text) && !skippedFirstOpeningRow && i >= Math.max(0, firstTableHeaderIdx)) {
      skippedFirstOpeningRow = true;
      if (openingBalance === null) {
        const obMatch = text.match(/opening\s*balance\s*:?\s*(rs\.?\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:dr|cr))?)/i);
        const moneyStr = obMatch ? obMatch[1] : extractMoneyFromText(text);
        if (moneyStr) {
          const parsed = parseSignedBalance(moneyStr);
          openingBalance = parsed.suffix === 'cr' ? -parsed.abs : parsed.abs;
        }
      }
      continue;
    }

    // Skip lines before table starts
    if (firstTableHeaderIdx >= 0 && i < firstTableHeaderIdx) continue;

    // Data row must start with integer # then date "DD Mon YY"
    const rowStartMatch = text.match(/^(\d+)\s+(\d{1,2})\s+([A-Za-z]{3,4})\s+(\d{2,4})\b/);
    if (!rowStartMatch) continue;

    const rowNumber = Number(rowStartMatch[1]);
    const isoDate = parseDigiKhataDate(rowStartMatch[2], rowStartMatch[3], rowStartMatch[4]);
    if (!isoDate) continue;

    const mergedTokens = mergeRowMoneyTokens(line.tokens);

    // Locate where the date tokens end on this line (require month token first so day==year like "23 Nov 23" works cleanly)
    let dateEndIdx = 0;
    const monLower = rowStartMatch[3].toLowerCase();
    const yearStr = rowStartMatch[4];
    let seenMonth = false;
    for (let tIdx = 0; tIdx < Math.min(mergedTokens.length, 6); tIdx++) {
      const tokLower = mergedTokens[tIdx].text.toLowerCase();
      if (tokLower.includes(monLower)) {
        seenMonth = true;
        if (new RegExp(`\\b${yearStr}$`).test(mergedTokens[tIdx].text)) {
          dateEndIdx = tIdx;
          break;
        }
        continue;
      }
      if (seenMonth && (mergedTokens[tIdx].text === yearStr || new RegExp(`\\b${yearStr}\\b`).test(mergedTokens[tIdx].text))) {
        dateEndIdx = tIdx;
        break;
      }
    }
    const afterDateTokens = mergedTokens.slice(dateEndIdx + 1);

    // Identify money cells in the remainder of the row
    const moneyIndices: number[] = [];
    for (let k = 0; k < afterDateTokens.length; k++) {
      const tok = afterDateTokens[k];
      if (
        tok.isMoney &&
        (/rs/i.test(tok.text) || tok.suffix !== null || tok.text.includes(',') || tok.text === '0')
      ) {
        moneyIndices.push(k);
      }
    }

    if (moneyIndices.length === 0) continue;

    // Rightmost money token (closest to balanceColX) is the Balance
    const balIdx = moneyIndices[moneyIndices.length - 1];
    const balanceToken = afterDateTokens[balIdx];
    const balParsed = parseSignedBalance(balanceToken.text);

    // Transaction amount token is the money token immediately before Balance (if present)
    const amtIdx = moneyIndices.length >= 2 ? moneyIndices[moneyIndices.length - 2] : -1;
    const amountToken = amtIdx >= 0 ? afterDateTokens[amtIdx] : null;

    // Details text = everything strictly between the date and the transaction amount (or balance)
    const detailsEndIdx = amtIdx >= 0 ? amtIdx : balIdx;
    const details = afterDateTokens
      .slice(0, detailsEndIdx)
      .map((t) => t.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    rawRows.push({
      rowNumber,
      date: isoDate,
      details,
      amount: amountToken ? amountToken.rawAmount : 0,
      amountCenterX: amountToken ? amountToken.centerX : null,
      signedBalance: balParsed.signed,
      balanceDisplay: formatSignedBalance(balParsed.signed),
      page: line.page,
    });
  }

  // Sort rows in order of # across pages
  rawRows.sort((a, b) => a.rowNumber - b.rowNumber);

  // 6. Classify each row by BOTH balance change AND amount x-position
  const effectiveOpening = openingBalance ?? 0;
  let prevBalance = effectiveOpening;
  let parsedTotalDebit = 0;
  let parsedTotalCredit = 0;
  let mismatchCount = 0;

  const rows: ParsedPdfRow[] = rawRows.map((rr) => {
    const delta = rr.signedBalance - prevBalance;
    const byBalance: RowClassification = delta > 0 ? 'debit' : 'credit';
    const amountByBalance = Math.abs(delta);
    prevBalance = rr.signedBalance;

    let byPosition: RowClassification | 'unknown' = 'unknown';
    if (rr.amountCenterX !== null && debitColX !== null && creditColX !== null) {
      const distDebit = Math.abs(rr.amountCenterX - debitColX);
      const distCredit = Math.abs(rr.amountCenterX - creditColX);
      byPosition = distDebit <= distCredit ? 'debit' : 'credit';
    }

    const methodMismatch = byPosition !== byBalance;
    if (methodMismatch) mismatchCount += 1;

    const youGave = byBalance === 'debit' ? amountByBalance : 0;
    const youGot = byBalance === 'credit' ? amountByBalance : 0;
    parsedTotalDebit += youGave;
    parsedTotalCredit += youGot;

    return {
      rowNumber: rr.rowNumber,
      date: rr.date,
      details: rr.details,
      amount: amountByBalance,
      signedBalance: rr.signedBalance,
      balanceDisplay: rr.balanceDisplay,
      youGave,
      youGot,
      byBalance,
      byPosition,
      methodMismatch,
      page: rr.page,
    };
  });

  const finalSignedBalance =
    rows.length > 0 ? rows[rows.length - 1].signedBalance : effectiveOpening;

  // Derive signed Net Balance from qualifier ("will give" / "will get" / "settled"), dr/cr suffix, or last row sign
  let netBalanceSummary: number | null = null;
  if (netBalanceAbs !== null) {
    if (netBalanceQualifier === 'settled') {
      netBalanceSummary = 0;
    } else if (netBalanceQualifier === 'will_give' || netBalanceQualifier === 'dr') {
      netBalanceSummary = Math.abs(netBalanceAbs);
    } else if (netBalanceQualifier === 'will_get' || netBalanceQualifier === 'cr') {
      netBalanceSummary = -Math.abs(netBalanceAbs);
    } else if (rows.length > 0) {
      netBalanceSummary =
        finalSignedBalance > 0
          ? Math.abs(netBalanceAbs)
          : finalSignedBalance < 0
            ? -Math.abs(netBalanceAbs)
            : 0;
    } else {
      netBalanceSummary = Math.abs(netBalanceAbs) === 0 ? 0 : Math.abs(netBalanceAbs);
    }
  }

  const firstDate = rows.length > 0 ? rows[0].date : null;
  const lastDate = rows.length > 0 ? rows[rows.length - 1].date : null;

  // 7. Compute all 7 verification checks (missing summary values MUST fail, never silently pass)
  const openingZeroPassed = openingBalance !== null && openingBalance === 0;
  const countMatchesPassed =
    declaredEntriesCount !== null && rows.length === declaredEntriesCount;

  let sequentialPassed = rows.length > 0 || declaredEntriesCount === 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].rowNumber !== i + 1) {
      sequentialPassed = false;
      break;
    }
  }

  const sumsMatchSummaryPassed =
    totalDebitSummary !== null &&
    totalCreditSummary !== null &&
    parsedTotalDebit === totalDebitSummary &&
    parsedTotalCredit === totalCreditSummary;

  const finalBalanceMatchesNetPassed =
    netBalanceSummary !== null &&
    Math.abs(netBalanceSummary) === Math.abs(finalSignedBalance) &&
    netBalanceSummary === finalSignedBalance;

  const grandTotalMatchesPassed =
    grandTotalDebit !== null &&
    grandTotalCredit !== null &&
    grandTotalDebit === parsedTotalDebit &&
    grandTotalCredit === parsedTotalCredit;

  const methodsAgreePassed = mismatchCount === 0;

  const checks: PdfCheckResult[] = [
    {
      id: 'openingZero',
      passed: openingZeroPassed,
      detail: openingZeroPassed
        ? 'Opening Balance is Rs 0'
        : openingBalance === null
          ? 'Opening Balance: not found — export with All entries'
          : `Opening Balance is ${formatSignedBalance(openingBalance)} — export with All entries`,
    },
    {
      id: 'countMatches',
      passed: countMatchesPassed,
      detail: `Parsed ${rows.length} / declared ${declaredEntriesCount ?? 'not found'}`,
    },
    {
      id: 'sequentialNumbers',
      passed: sequentialPassed,
      detail: sequentialPassed
        ? rows.length > 0
          ? `Rows 1..${rows.length} without gaps`
          : '0 entries'
        : `Sequence mismatch in #1..${rows.length}`,
    },
    {
      id: 'sumsMatchSummary',
      passed: sumsMatchSummaryPassed,
      detail: `Dr ${parsedTotalDebit.toLocaleString('en-US')} / ${totalDebitSummary !== null ? totalDebitSummary.toLocaleString('en-US') : 'not found'} · Cr ${parsedTotalCredit.toLocaleString('en-US')} / ${totalCreditSummary !== null ? totalCreditSummary.toLocaleString('en-US') : 'not found'}`,
    },
    {
      id: 'finalBalanceMatchesNet',
      passed: finalBalanceMatchesNetPassed,
      detail: `${formatSignedBalance(finalSignedBalance)} vs ${netBalanceSummary !== null ? formatSignedBalance(netBalanceSummary) : 'not found'}`,
    },
    {
      id: 'grandTotalMatches',
      passed: grandTotalMatchesPassed,
      detail:
        grandTotalDebit !== null && grandTotalCredit !== null
          ? `Dr ${grandTotalDebit.toLocaleString('en-US')} · Cr ${grandTotalCredit.toLocaleString('en-US')}`
          : 'Grand Total row: not found',
    },
    {
      id: 'methodsAgree',
      passed: methodsAgreePassed,
      detail: methodsAgreePassed
        ? 'Balance change matches column position on every row'
        : `${mismatchCount} row(s) disagreed between balance change and column position`,
    },
  ];

  const importable = checks.every((c) => c.passed);

  return {
    fileName: file.name,
    customerName,
    phone,
    pageCount,
    openingBalance,
    totalDebitSummary,
    totalCreditSummary,
    netBalanceSummary,
    netBalanceQualifier,
    declaredEntriesCount,
    grandTotalDebit,
    grandTotalCredit,
    parsedTotalDebit,
    parsedTotalCredit,
    finalSignedBalance,
    firstDate,
    lastDate,
    rows,
    checks,
    importable,
    rawSummaryLines,
    rawLines,
  };
}
