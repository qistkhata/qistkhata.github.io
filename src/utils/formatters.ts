import { getTranslations } from '../i18n/translations';
import type {
  Customer,
  EntryItem,
  Language,
  LedgerEntry,
  PaymentMethod,
  Supplier,
  SupplierEntry,
} from '../types/models';
import {
  addMonthsLocalISO,
  daysBetweenLocalISO,
  getLocalTodayISO,
  normalizeLocalDateISO,
  parseLocalDateParts,
  toLocalDateISO,
  useLocalTodayISO,
} from './localDate';

export {
  addMonthsLocalISO,
  addMonthsLocalISO as addMonthsISO,
  daysBetweenLocalISO,
  daysBetweenLocalISO as daysBetweenISO,
  getLocalTodayISO,
  getLocalTodayISO as getTodayISO,
  normalizeLocalDateISO,
  toLocalDateISO,
  useLocalTodayISO,
};

export function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function daysSinceTimestamp(isoTimestamp?: string): number | null {
  if (!isoTimestamp) return null;
  const ms = Date.now() - new Date(isoTimestamp).getTime();
  if (Number.isNaN(ms)) return null;
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

export function formatPKR(amount: number): string {
  const rounded = Math.round(amount || 0);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}Rs. ${Math.abs(rounded).toLocaleString('en-PK')}`;
}

export function formatNumber(n: number): string {
  return Math.round(n || 0).toLocaleString('en-PK');
}

export function formatDate(isoDate: string | undefined, lang: Language): string {
  const t = getTranslations(lang);
  if (!isoDate) return t.noneDash;
  const parts = parseLocalDateParts(isoDate);
  if (!parts) return isoDate;
  const [y, m, d] = parts;
  return `${d} ${t.months[m - 1] || ''} ${y}`;
}

export function formatDateTime(isoTimestamp: string | undefined, lang: Language): string {
  const t = getTranslations(lang);
  if (!isoTimestamp) return t.neverBackedUp;
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return t.noneDash;
  const day = date.getDate();
  const month = t.months[date.getMonth()];
  const year = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} · ${hh}:${mm}`;
}

export function formatMonthLabel(ym: string, lang: Language): string {
  const t = getTranslations(lang);
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${t.months[m - 1]} ${y}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const DEVICE_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeDeviceId(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 3 || cleaned.length > 12) return undefined;
  return cleaned;
}

export function generateDeviceId(length = 8): string {
  const chars: string[] = [];
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      chars.push(DEVICE_ID_ALPHABET[bytes[i] % DEVICE_ID_ALPHABET.length]);
    }
    return chars.join('');
  }
  for (let i = 0; i < length; i++) {
    chars.push(
      DEVICE_ID_ALPHABET[Math.floor(Math.random() * DEVICE_ID_ALPHABET.length)]
    );
  }
  return chars.join('');
}

export function formatReceiptNo(
  seq: number,
  _dateISO?: string,
  deviceId?: string
): string {
  const cleanSeq = Math.max(1, Math.round(seq || 1));
  const seqStr = String(cleanSeq).padStart(4, '0');
  const cleanDevice = normalizeDeviceId(deviceId);
  if (cleanDevice) {
    return `QK-${cleanDevice}-${seqStr}`;
  }
  return `QK-${seqStr}`;
}

export function parseDeviceReceiptSeq(
  receiptNo: string | undefined,
  deviceId?: string
): number | null {
  if (!receiptNo) return null;
  const cleanDevice = normalizeDeviceId(deviceId);
  if (!cleanDevice) return null;
  const match = receiptNo
    .trim()
    .toUpperCase()
    .match(new RegExp(`^QK-${cleanDevice}-(\\d+)$`));
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : null;
}

export function formatItemLine(item: EntryItem): string {
  const name = (item.name || '').trim() || 'Item';
  return `${name} x ${formatNumber(item.qty)} = ${formatPKR(item.total)}`;
}

export function formatItemsSummary(
  items: EntryItem[] | undefined,
  moreSuffix: (extraCount: number) => string
): string | null {
  if (!items || items.length === 0) return null;
  const valid = items.filter((it) => (it.name || '').trim().length > 0 || it.total > 0);
  if (valid.length === 0) return null;
  const first = valid[0];
  const firstName = (first.name || '').trim() || formatPKR(first.total);
  const firstLabel =
    first.qty > 1 && (first.name || '').trim().length > 0
      ? `${firstName} x ${formatNumber(first.qty)}`
      : firstName;
  if (valid.length === 1) return firstLabel;
  return `${firstLabel} ${moreSuffix(valid.length - 1)}`;
}

/**
 * Converts Urdu (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII (0-9).
 */
export function toAsciiDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Normalizes a numeric text input: converts Urdu/Arabic digits, removes non-digits,
 * and strips leading zeros.
 */
export function sanitizeIntegerInput(raw: string): string {
  const digits = toAsciiDigits(raw).replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '');
}

/**
 * Formats a clean digit string or raw input with thousands commas (e.g. "1500" -> "1,500").
 */
export function formatIntegerInput(raw: string): string {
  const clean = sanitizeIntegerInput(raw);
  if (!clean) return '';
  return Number(clean).toLocaleString('en-US');
}

/**
 * Parses a formatted or raw numeric text input (including Urdu/Arabic digits & commas) to an integer.
 */
export function parseIntegerInput(raw: string): number {
  const clean = sanitizeIntegerInput(raw);
  if (!clean) return 0;
  const num = Number(clean);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

/**
 * Normalizes search queries and searchable fields:
 * - Converts Urdu/Arabic digits to ASCII
 * - Ignores upper/lower case
 * - Ignores spaces and hyphens so partial matches work anywhere in name/phone/area/guarantor
 */
export function normalizeSearchText(raw?: string): string {
  if (!raw) return '';
  return toAsciiDigits(raw).toLowerCase().replace(/[\s\-_]+/g, '');
}

/**
 * Normalizes a Pakistani phone number (e.g. 0300-1234567 -> 923001234567).
 * Accepts Urdu/Arabic digits as well. Returns empty string if no digits exist.
 */
export function normalizePakistanPhone(raw?: string): string {
  if (!raw) return '';
  const digits = toAsciiDigits(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0092')) return digits.slice(2);
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

export function getCustomerWhatsAppPhone(customer: Customer): string {
  if (customer.whatsappPhone !== undefined && customer.whatsappPhone.trim()) {
    return customer.whatsappPhone.trim();
  }
  return (customer.phone || '').trim();
}

/**
 * Builds a wa.me link:
 * - With a valid phone number: https://wa.me/92XXXXXXXXXX?text=...
 * - Without a phone number: https://wa.me/?text=... (choose contact inside WhatsApp)
 * ALWAYS returns a valid clickable URL.
 */
export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const normalized = normalizePakistanPhone(phone);
  if (!normalized) {
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds an SMS link compatible with both Android and iOS.
 */
export function buildSmsUrl(phone: string | undefined, message: string): string {
  const cleaned = toAsciiDigits(phone || '').replace(/[^\d+]/g, '');
  const encoded = encodeURIComponent(message);
  if (!cleaned) {
    return `sms:?&body=${encoded}`;
  }
  return `sms:${cleaned}?&body=${encoded}`;
}

export interface WhatsAppReminderParams {
  phone?: string;
  customerName: string;
  totalBalance: number;
  monthlyInstallment?: number;
  nextDueDate?: string;
  shopName: string;
  shopPhone?: string;
  isOverdue?: boolean;
}

export function buildWhatsAppReminderMessage(
  params: WhatsAppReminderParams,
  lang: Language
): string {
  const t = getTranslations(lang);
  const displayShopName = params.shopName?.trim() || t.appDefaultName;
  const plan =
    params.totalBalance > 0 && params.monthlyInstallment && params.monthlyInstallment > 0
      ? calculateBalancePlan(params.totalBalance, params.monthlyInstallment)
      : null;
  const remainingMonthsCountText =
    plan && plan.months > 0 ? t.billModal.remainingMonthsCount(plan.months) : undefined;
  const remainingMonthsBreakdownText =
    plan && plan.months > 0
      ? t.billModal.remainingMonthsBreakdown(
          plan.regularCount,
          formatPKR(plan.regularAmount),
          plan.months,
          plan.hasDifferentLast ? formatPKR(plan.lastInstallment) : undefined
        )
      : undefined;

  return t.whatsappTemplates.reminder({
    customerName: params.customerName,
    totalBalance: formatPKR(params.totalBalance),
    monthlyInstallment:
      params.monthlyInstallment && params.monthlyInstallment > 0
        ? formatPKR(params.monthlyInstallment)
        : undefined,
    remainingMonthsCountText,
    remainingMonthsBreakdownText,
    nextDueDate: params.nextDueDate ? formatDate(params.nextDueDate, lang) : undefined,
    shopName: displayShopName,
    shopPhone: params.shopPhone,
    isOverdue: params.isOverdue,
  });
}

export interface BillSummaryParams {
  customerName: string;
  customerPhone?: string;
  itemNote?: string;
  items?: EntryItem[];
  date: string;
  receiptNo?: string;
  method?: PaymentMethod;
  /** True when the entry is a cash sale (balance unchanged) */
  isCashSale?: boolean;
  /** True when the entry is an installment sale (I GAVE) */
  isSale?: boolean;
  /** Customer's balance right BEFORE this transaction */
  previousBalance: number;
  /** Sale amount (for I GAVE entries) */
  thisSale?: number;
  /** Payment received (for I GOT or advance on I GAVE) */
  paymentReceived?: number;
  /** Final balance right AFTER this transaction (negative means customer credit) */
  totalDueNow: number;
  /** Whether customer had prior balance or multiple sales so breakdown is shown */
  showPreviousBalanceBreakdown?: boolean;
  /** Installment plan details for the whole customer balance */
  monthlyInstallment?: number;
  remainingMonths?: number;
  lastInstallment?: number;
  nextDueDate?: string;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
}

export function buildWhatsAppBillMessage(params: BillSummaryParams, lang: Language): string {
  const t = getTranslations(lang);
  const showPrev =
    params.showPreviousBalanceBreakdown ||
    params.previousBalance !== 0 ||
    (params.thisSale !== undefined && params.paymentReceived !== undefined);

  const isCredit = params.totalDueNow < 0;
  const displayShopName = params.shopName?.trim() || t.appDefaultName;
  const plan =
    params.totalDueNow > 0 && params.monthlyInstallment && params.monthlyInstallment > 0
      ? calculateBalancePlan(params.totalDueNow, params.monthlyInstallment)
      : null;

  const remainingMonthsCountText =
    plan && plan.months > 0 ? t.billModal.remainingMonthsCount(plan.months) : undefined;
  const remainingMonthsBreakdownText =
    plan && plan.months > 0
      ? t.billModal.remainingMonthsBreakdown(
          plan.regularCount,
          formatPKR(plan.regularAmount),
          plan.months,
          plan.hasDifferentLast ? formatPKR(plan.lastInstallment) : undefined
        )
      : undefined;

  const itemLines =
    params.items && params.items.length > 0
      ? params.items
          .filter((it) => (it.name || '').trim().length > 0 || it.total > 0)
          .map(formatItemLine)
      : undefined;

  return t.whatsappTemplates.bill({
    customerName: params.customerName,
    itemLines,
    itemNote: params.itemNote,
    date: formatDate(params.date, lang),
    receiptNo: params.receiptNo,
    previousBalance: showPrev ? formatPKR(params.previousBalance) : undefined,
    thisSale: params.thisSale !== undefined ? formatPKR(params.thisSale) : undefined,
    paymentReceived:
      params.paymentReceived !== undefined && params.paymentReceived > 0
        ? formatPKR(params.paymentReceived)
        : undefined,
    totalDueNow: formatPKR(Math.abs(params.totalDueNow)),
    isCredit,
    isCashSale: params.isCashSale,
    monthlyInstallment:
      params.totalDueNow > 0 && params.monthlyInstallment && params.monthlyInstallment > 0
        ? formatPKR(params.monthlyInstallment)
        : undefined,
    remainingMonthsCountText,
    remainingMonthsBreakdownText,
    nextDueDate:
      params.totalDueNow > 0 && params.nextDueDate
        ? formatDate(params.nextDueDate, lang)
        : undefined,
    shopName: displayShopName,
    shopPhone: params.shopPhone,
    shopAddress: params.shopAddress,
  });
}

/**
 * Deterministic avatar color & first-letter helper for the Customers ledger list.
 */
const AVATAR_PALETTE = [
  { bg: '#E6F4EF', text: '#0B6B4F' },
  { bg: '#E8F1FD', text: '#1D4ED8' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#FCE7F3', text: '#BE185D' },
  { bg: '#EDE9FE', text: '#6D28D9' },
  { bg: '#E0F2FE', text: '#0369A1' },
  { bg: '#FFEDD5', text: '#C2410C' },
  { bg: '#DCFCE7', text: '#15803D' },
];

export function getCustomerInitial(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return '?';
  return Array.from(trimmed)[0].toUpperCase();
}

export function getAvatarColor(seed: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

/**
 * Installment plan calculation for any remaining balance and monthly installment:
 * months = ceil(balance / monthly)
 * lastInstallment = balance - monthly * (months - 1)
 * hasDifferentLast = true ONLY when months > 1 and lastInstallment !== monthly
 */
export interface GaveInstallmentPlan {
  remaining: number;
  months: number;
  regularCount: number;
  regularAmount: number;
  lastInstallment: number;
  hasDifferentLast: boolean;
}

export function calculateBalancePlan(
  balance: number,
  monthly: number
): GaveInstallmentPlan {
  const remaining = Math.max(0, Math.round(balance || 0));
  const cleanMonthly = Math.max(0, Math.round(monthly || 0));

  if (remaining <= 0 || cleanMonthly <= 0) {
    return {
      remaining,
      months: 0,
      regularCount: 0,
      regularAmount: cleanMonthly,
      lastInstallment: 0,
      hasDifferentLast: false,
    };
  }

  const months = Math.ceil(remaining / cleanMonthly);
  const regularCount = Math.max(0, months - 1);
  const lastInstallment = remaining - cleanMonthly * regularCount;
  const hasDifferentLast = months > 1 && lastInstallment !== cleanMonthly;

  return {
    remaining,
    months,
    regularCount,
    regularAmount: cleanMonthly,
    lastInstallment,
    hasDifferentLast,
  };
}

export function calculateGaveInstallmentPlan(
  amount: number,
  advance: number,
  monthly: number
): GaveInstallmentPlan {
  const cleanAmount = Math.max(0, Math.round(amount || 0));
  const cleanAdvance = Math.max(0, Math.round(advance || 0));
  const remaining = Math.max(0, cleanAmount - cleanAdvance);
  return calculateBalancePlan(remaining, monthly);
}

export interface ComputedLedgerEntry extends LedgerEntry {
  balanceBefore: number;
  runningBalance: number;
}

export interface CustomerLedgerSummary {
  entriesAsc: ComputedLedgerEntry[];
  entriesDesc: ComputedLedgerEntry[];
  balance: number;
  receivable: number;
  totalGaveInstallment: number;
  totalGaveCash: number;
  totalGot: number;
  salesCount: number;
  lastActivityDate?: string;
  lastActivityAt: string;
  /** First due date anchor for the active balance cycle */
  firstDueDate?: string;
  /** Next due date calculated from firstDueDate + floor(nonAdvancePayments / monthly) */
  computedNextDueDate?: string;
  /** Total non-advance installment payments in the current active balance cycle */
  nonAdvancePaidInCycle: number;
  /** Number of full monthly installments already paid in the current active cycle */
  paidInstallmentsCount: number;
  isOverdue: boolean;
  isDueToday: boolean;
  overdueDays: number;
  /** Number of missed monthly installments when overdue */
  missedInstallments: number;
  dueAmount: number;
}

/**
 * Computes a customer's complete DigiKhata ledger with running balance after every entry,
 * plus paid-installments-based next due date and missed installments count.
 */
export function computeCustomerLedger(
  customer: Customer,
  allEntries: LedgerEntry[],
  todayISO: string = getLocalTodayISO()
): CustomerLedgerSummary {
  const todayLocal = normalizeLocalDateISO(todayISO, getLocalTodayISO());
  const custEntries = allEntries
    .filter((e) => e.customerId === customer.id)
    .map((e) => {
      const normalizedDate = normalizeLocalDateISO(e.date, todayLocal);
      return normalizedDate === e.date ? e : { ...e, date: normalizedDate };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
      // Ensure a sale sorts before its linked advance payment if timestamps match
      if (a.id === b.linkedEntryId) return -1;
      if (b.id === a.linkedEntryId) return 1;
      return a.id < b.id ? -1 : 1;
    });

  let running = 0;
  let totalGaveInstallment = 0;
  let totalGaveCash = 0;
  let totalGot = 0;
  let salesCount = 0;

  const entriesAsc: ComputedLedgerEntry[] = custEntries.map((entry) => {
    const balanceBefore = running;
    if (entry.type === 'gave_installment') {
      running += entry.amount;
      totalGaveInstallment += entry.amount;
      salesCount += 1;
    } else if (entry.type === 'gave_cash') {
      totalGaveCash += entry.amount;
      salesCount += 1;
    } else if (entry.type === 'got') {
      running -= entry.amount;
      totalGot += entry.amount;
    }
    return {
      ...entry,
      balanceBefore,
      runningBalance: running,
    };
  });

  const entriesDesc = [...entriesAsc].reverse();
  const balance = running;
  const receivable = Math.max(0, balance);
  const lastEntry = entriesAsc[entriesAsc.length - 1];
  const lastActivityDate = lastEntry?.date;
  const lastActivityAt = lastEntry?.createdAt || customer.updatedAt || customer.createdAt;

  // Determine the start of the active positive-balance cycle so old settled plans
  // do not inflate paid installments on a brand-new plan.
  let cycleStartIdx = 0;
  if (receivable > 0) {
    for (let i = entriesAsc.length - 1; i >= 0; i--) {
      if (entriesAsc[i].runningBalance <= 0) {
        cycleStartIdx = i + 1;
        break;
      }
    }
  }
  const activeCycleEntries = receivable > 0 ? entriesAsc.slice(cycleStartIdx) : [];

  // Count total installment payments (excluding advances) in the active cycle
  let nonAdvancePaidInCycle = 0;
  let firstInstallmentSaleInCycle: ComputedLedgerEntry | undefined;
  for (const e of activeCycleEntries) {
    if (e.type === 'gave_installment' && !firstInstallmentSaleInCycle) {
      firstInstallmentSaleInCycle = e;
    }
    if (e.type === 'got' && !e.isAdvance) {
      nonAdvancePaidInCycle += e.amount;
    }
  }

  const monthly =
    customer.monthlyInstallment && customer.monthlyInstallment > 0
      ? customer.monthlyInstallment
      : 0;
  const paidInstallmentsCount =
    monthly > 0 ? Math.floor(nonAdvancePaidInCycle / monthly) : 0;

  // Resolve anchor firstDueDate:
  // 1) Explicit customer.firstDueDate if set
  // 2) First installment sale date + 1 month in the active cycle
  // 3) Fallback to legacy customer.nextDueDate if present
  let firstDueDate: string | undefined;
  let computedNextDueDate: string | undefined;

  if (receivable > 0) {
    if (customer.firstDueDate) {
      firstDueDate = normalizeLocalDateISO(customer.firstDueDate, '');
      if (firstDueDate) {
        computedNextDueDate = addMonthsLocalISO(firstDueDate, paidInstallmentsCount);
      }
    } else if (firstInstallmentSaleInCycle) {
      firstDueDate = addMonthsLocalISO(firstInstallmentSaleInCycle.date, 1);
      computedNextDueDate = addMonthsLocalISO(firstDueDate, paidInstallmentsCount);
    } else if (customer.nextDueDate) {
      firstDueDate = normalizeLocalDateISO(customer.nextDueDate, '');
      if (firstDueDate) {
        computedNextDueDate = addMonthsLocalISO(firstDueDate, paidInstallmentsCount);
      }
    }
  }

  const hasDueDate = Boolean(computedNextDueDate);
  const isOverdue = receivable > 0 && hasDueDate && computedNextDueDate! < todayLocal;
  const isDueToday = receivable > 0 && hasDueDate && computedNextDueDate === todayLocal;
  const overdueDays = isOverdue ? daysBetweenLocalISO(computedNextDueDate!, todayLocal) : 0;

  let missedInstallments = 0;
  if (isOverdue && computedNextDueDate) {
    let cursor = computedNextDueDate;
    while (cursor < todayLocal && missedInstallments < 120) {
      missedInstallments += 1;
      cursor = addMonthsLocalISO(computedNextDueDate, missedInstallments);
    }
    if (monthly > 0) {
      const remainingInst = Math.ceil(receivable / monthly);
      missedInstallments = Math.min(missedInstallments, Math.max(1, remainingInst));
    }
  }

  const dueAmount =
    receivable > 0
      ? monthly > 0
        ? Math.min(receivable, monthly)
        : receivable
      : 0;

  return {
    entriesAsc,
    entriesDesc,
    balance,
    receivable,
    totalGaveInstallment,
    totalGaveCash,
    totalGot,
    salesCount,
    lastActivityDate,
    lastActivityAt,
    firstDueDate,
    computedNextDueDate,
    nonAdvancePaidInCycle,
    paidInstallmentsCount,
    isOverdue,
    isDueToday,
    overdueDays,
    missedInstallments,
    dueAmount,
  };
}

export interface ComputedSupplierEntry extends SupplierEntry {
  balanceBefore: number;
  runningBalance: number;
}

export interface SupplierLedgerSummary {
  entriesAsc: ComputedSupplierEntry[];
  entriesDesc: ComputedSupplierEntry[];
  /** Positive = you owe supplier (payable); Negative = advance credit with supplier */
  balance: number;
  payable: number;
  totalPurchased: number;
  totalPaid: number;
  lastActivityDate?: string;
  lastActivityAt: string;
}

/**
 * Computes a supplier's complete ledger with running payable balance after every entry.
 */
export function computeSupplierLedger(
  supplier: Supplier,
  allEntries: SupplierEntry[]
): SupplierLedgerSummary {
  const todayLocal = getLocalTodayISO();
  const supEntries = allEntries
    .filter((e) => e.supplierId === supplier.id)
    .map((e) => {
      const normalizedDate = normalizeLocalDateISO(e.date, todayLocal);
      return normalizedDate === e.date ? e : { ...e, date: normalizedDate };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
      return a.id < b.id ? -1 : 1;
    });

  let running = 0;
  let totalPurchased = 0;
  let totalPaid = 0;

  const entriesAsc: ComputedSupplierEntry[] = supEntries.map((entry) => {
    const balanceBefore = running;
    if (entry.type === 'purchase') {
      running += entry.amount;
      totalPurchased += entry.amount;
    } else {
      running -= entry.amount;
      totalPaid += entry.amount;
    }
    return {
      ...entry,
      balanceBefore,
      runningBalance: running,
    };
  });

  const entriesDesc = [...entriesAsc].reverse();
  const lastEntry = entriesAsc[entriesAsc.length - 1];

  return {
    entriesAsc,
    entriesDesc,
    balance: running,
    payable: Math.max(0, running),
    totalPurchased,
    totalPaid,
    lastActivityDate: lastEntry?.date,
    lastActivityAt: lastEntry?.createdAt || supplier.updatedAt || supplier.createdAt,
  };
}

export interface InstallmentScheduleRow {
  installmentNo: number;
  dueDate: string;
  amount: number;
  remainingAfter: number;
}

/**
 * Generates a full month-by-month installment schedule from financed remaining amount & months.
 */
export function buildInstallmentSchedule(
  financedRemaining: number,
  months: number,
  firstDueDate: string
): {
  rows: InstallmentScheduleRow[];
  monthlyAmount: number;
  lastInstallment: number;
  hasDifferentLast: boolean;
} {
  const cleanRemaining = Math.max(0, Math.round(financedRemaining || 0));
  const cleanMonths = Math.max(0, Math.round(months || 0));
  if (cleanRemaining <= 0 || cleanMonths <= 0) {
    return { rows: [], monthlyAmount: 0, lastInstallment: 0, hasDifferentLast: false };
  }

  const baseMonthly = Math.floor(cleanRemaining / cleanMonths);
  const regularAmount = baseMonthly > 0 ? baseMonthly : cleanRemaining;
  const rows: InstallmentScheduleRow[] = [];
  let remaining = cleanRemaining;

  for (let i = 0; i < cleanMonths; i++) {
    const isLast = i === cleanMonths - 1;
    const amount = isLast ? remaining : Math.min(remaining, regularAmount);
    remaining = Math.max(0, remaining - amount);
    rows.push({
      installmentNo: i + 1,
      dueDate: addMonthsLocalISO(firstDueDate, i),
      amount,
      remainingAfter: remaining,
    });
    if (remaining <= 0 && !isLast) break;
  }

  const monthlyAmount = rows[0]?.amount || 0;
  const lastInstallment = rows[rows.length - 1]?.amount || 0;
  const hasDifferentLast = rows.length > 1 && lastInstallment !== monthlyAmount;

  return {
    rows,
    monthlyAmount,
    lastInstallment,
    hasDifferentLast,
  };
}

export interface FinancialSummary {
  monthSales: number;
  monthInstallmentSales: number;
  monthCashSales: number;
  monthPurchases: number;
  monthSupplierPaid: number;
  monthCollection: number;
  monthPaymentsCount: number;
  /** Profit earned on money collected in selectedMonth (strictly from sales with costPrice > 0) */
  monthMarkupProfit: number;
  hasRecordedMarkupInMonth: boolean;
  /** Number of sales in selectedMonth with costPrice > 0 */
  salesWithCostInMonth: number;
  /** Number of sales in selectedMonth excluded from profit because costPrice was not entered */
  salesWithoutCostInMonth: number;
  /** Total sales across all time missing costPrice */
  allTimeSalesWithoutCost: number;
  monthNetSalesMinusPurchases: number;
  /** Monthly Profit = profit earned on money collected in selectedMonth from sales with costPrice > 0 */
  monthlyProfit: number;
  allTimeSales: number;
  allTimeInstallmentSales: number;
  allTimeCashSales: number;
  allTimeCollected: number;
  allTimePurchases: number;
  allTimeSupplierPaid: number;
  totalReceivable: number;
  customersWithBalanceCount: number;
  totalPayable: number;
  suppliersWithPayableCount: number;
  expectedMonthlyDue: number;
  dueTodayTotal: number;
  dueTodayCount: number;
  overdueTotal: number;
  overdueCount: number;
}

/**
 * Computes accurate monthly & all-time financial summary.
 * PROFIT RULE:
 * - Only sales with a costPrice > 0 count toward profit; sales without cost are excluded
 *   (never treated as 0 cost).
 * - Monthly Profit = profit earned on the money collected in selectedMonth:
 *   - Cash sales in selectedMonth with costPrice > 0 earn (amount - costPrice) immediately.
 *   - Installment collections (`got` entries in selectedMonth, including advances) are
 *     allocated FIFO against each customer's open installment sales, earning the proportional
 *     profit margin `(amount - costPrice) / amount` for sales with costPrice > 0.
 */
export function computeFinancialSummary(params: {
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  selectedMonth: string; // YYYY-MM
  todayISO?: string;
}): FinancialSummary {
  const today = normalizeLocalDateISO(params.todayISO, getLocalTodayISO());

  let monthInstallmentSales = 0;
  let monthCashSales = 0;
  let monthCollection = 0;
  let monthPaymentsCount = 0;
  let monthCollectedProfit = 0;
  let hasRecordedMarkupInMonth = false;
  let salesWithCostInMonth = 0;
  let salesWithoutCostInMonth = 0;
  let allTimeSalesWithoutCost = 0;

  let allTimeInstallmentSales = 0;
  let allTimeCashSales = 0;
  let allTimeCollected = 0;

  // Group ledger entries by customer for exact FIFO collected-profit allocation
  const entriesByCustomer = new Map<string, LedgerEntry[]>();

  for (const rawEntry of params.ledgerEntries) {
    const entryDate = normalizeLocalDateISO(rawEntry.date, today);
    const e = entryDate === rawEntry.date ? rawEntry : { ...rawEntry, date: entryDate };
    const list = entriesByCustomer.get(e.customerId);
    if (list) list.push(e);
    else entriesByCustomer.set(e.customerId, [e]);

    const inMonth = e.date.startsWith(params.selectedMonth);
    const hasCost = typeof e.costPrice === 'number' && e.costPrice > 0;

    if (e.type === 'gave_installment') {
      allTimeInstallmentSales += e.amount;
      if (!hasCost) {
        allTimeSalesWithoutCost += 1;
        if (inMonth) salesWithoutCostInMonth += 1;
      } else if (inMonth) {
        salesWithCostInMonth += 1;
      }
      if (inMonth) {
        monthInstallmentSales += e.amount;
      }
    } else if (e.type === 'gave_cash') {
      allTimeCashSales += e.amount;
      if (!hasCost) {
        allTimeSalesWithoutCost += 1;
        if (inMonth) salesWithoutCostInMonth += 1;
      } else if (inMonth) {
        salesWithCostInMonth += 1;
      }
      if (inMonth) {
        monthCashSales += e.amount;
        // Cash sale is collected immediately
        if (hasCost) {
          monthCollectedProfit += e.amount - e.costPrice!;
          hasRecordedMarkupInMonth = true;
        }
      }
    } else if (e.type === 'got') {
      allTimeCollected += e.amount;
      if (inMonth) {
        monthCollection += e.amount;
        monthPaymentsCount += 1;
      }
    }
  }

  // FIFO allocation of customer payments (`got`) against installment sales to compute collected profit
  for (const custEntries of entriesByCustomer.values()) {
    const sorted = [...custEntries].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
      if (a.id === b.linkedEntryId) return -1;
      if (b.id === a.linkedEntryId) return 1;
      return a.id < b.id ? -1 : 1;
    });

    interface OpenSaleSlot {
      id: string;
      remaining: number;
      hasCost: boolean;
      profitRatio: number;
    }

    const openSales: OpenSaleSlot[] = [];

    for (const e of sorted) {
      if (e.type === 'gave_installment') {
        const hasCost = typeof e.costPrice === 'number' && e.costPrice > 0;
        const profitRatio =
          hasCost && e.amount > 0 ? (e.amount - e.costPrice!) / e.amount : 0;
        openSales.push({
          id: e.id,
          remaining: e.amount,
          hasCost,
          profitRatio,
        });
      } else if (e.type === 'got') {
        let paymentLeft = e.amount;
        const inSelectedMonth = e.date.startsWith(params.selectedMonth);

        // If this is an advance linked to a specific sale, allocate to that sale first
        if (e.linkedEntryId) {
          const linked = openSales.find((s) => s.id === e.linkedEntryId && s.remaining > 0);
          if (linked) {
            const applied = Math.min(paymentLeft, linked.remaining);
            linked.remaining -= applied;
            paymentLeft -= applied;
            if (inSelectedMonth && linked.hasCost && applied > 0) {
              monthCollectedProfit += applied * linked.profitRatio;
              hasRecordedMarkupInMonth = true;
            }
          }
        }

        // Allocate any remaining payment FIFO against oldest open installment sales
        for (const slot of openSales) {
          if (paymentLeft <= 0) break;
          if (slot.remaining <= 0) continue;
          const applied = Math.min(paymentLeft, slot.remaining);
          slot.remaining -= applied;
          paymentLeft -= applied;
          if (inSelectedMonth && slot.hasCost && applied > 0) {
            monthCollectedProfit += applied * slot.profitRatio;
            hasRecordedMarkupInMonth = true;
          }
        }
      }
    }
  }

  let monthPurchases = 0;
  let monthSupplierPaid = 0;
  let allTimePurchases = 0;
  let allTimeSupplierPaid = 0;

  for (const se of params.supplierEntries) {
    const seDate = normalizeLocalDateISO(se.date, today);
    const inMonth = seDate.startsWith(params.selectedMonth);
    if (se.type === 'purchase') {
      allTimePurchases += se.amount;
      if (inMonth) monthPurchases += se.amount;
    } else {
      allTimeSupplierPaid += se.amount;
      if (inMonth) monthSupplierPaid += se.amount;
    }
  }

  let totalReceivable = 0;
  let customersWithBalanceCount = 0;
  let expectedMonthlyDue = 0;
  let dueTodayTotal = 0;
  let dueTodayCount = 0;
  let overdueTotal = 0;
  let overdueCount = 0;

  for (const c of params.customers) {
    const sum = computeCustomerLedger(c, params.ledgerEntries, today);
    if (sum.receivable > 0) {
      totalReceivable += sum.receivable;
      customersWithBalanceCount += 1;
      expectedMonthlyDue += Math.min(
        sum.receivable,
        c.monthlyInstallment && c.monthlyInstallment > 0 ? c.monthlyInstallment : sum.receivable
      );
      if (sum.isDueToday) {
        dueTodayTotal += sum.dueAmount;
        dueTodayCount += 1;
      }
      if (sum.isOverdue) {
        overdueTotal += sum.dueAmount;
        overdueCount += 1;
      }
    }
  }

  let totalPayable = 0;
  let suppliersWithPayableCount = 0;
  for (const s of params.suppliers) {
    const sum = computeSupplierLedger(s, params.supplierEntries);
    if (sum.payable > 0) {
      totalPayable += sum.payable;
      suppliersWithPayableCount += 1;
    }
  }

  const monthSales = monthInstallmentSales + monthCashSales;
  const allTimeSales = allTimeInstallmentSales + allTimeCashSales;
  const monthNetSalesMinusPurchases = monthSales - monthPurchases;
  const roundedCollectedProfit = Math.round(monthCollectedProfit);

  return {
    monthSales,
    monthInstallmentSales,
    monthCashSales,
    monthPurchases,
    monthSupplierPaid,
    monthCollection,
    monthPaymentsCount,
    monthMarkupProfit: roundedCollectedProfit,
    hasRecordedMarkupInMonth,
    salesWithCostInMonth,
    salesWithoutCostInMonth,
    allTimeSalesWithoutCost,
    monthNetSalesMinusPurchases,
    monthlyProfit: roundedCollectedProfit,
    allTimeSales,
    allTimeInstallmentSales,
    allTimeCashSales,
    allTimeCollected,
    allTimePurchases,
    allTimeSupplierPaid,
    totalReceivable,
    customersWithBalanceCount,
    totalPayable,
    suppliersWithPayableCount,
    expectedMonthlyDue,
    dueTodayTotal,
    dueTodayCount,
    overdueTotal,
    overdueCount,
  };
}

export function buildWhatsAppSupplierSummaryMessage(
  params: {
    supplierName: string;
    totalPurchased: number;
    totalPaid: number;
    balance: number;
    lastEntryLine?: string;
    lastEntryItems?: EntryItem[];
    shopName: string;
    shopPhone?: string;
  },
  lang: Language
): string {
  const t = getTranslations(lang);
  const itemLines =
    params.lastEntryItems && params.lastEntryItems.length > 0
      ? params.lastEntryItems
          .filter((it) => (it.name || '').trim().length > 0 || it.total > 0)
          .map(formatItemLine)
      : undefined;
  return t.whatsappTemplates.supplierSummary({
    supplierName: params.supplierName,
    date: formatDate(getLocalTodayISO(), lang),
    totalPurchased: formatPKR(params.totalPurchased),
    totalPaid: formatPKR(params.totalPaid),
    payableNow: formatPKR(Math.abs(params.balance)),
    isAdvance: params.balance < 0,
    lastEntryLine: params.lastEntryLine,
    itemLines,
    shopName: params.shopName?.trim() || t.appDefaultName,
    shopPhone: params.shopPhone,
  });
}

export function buildWhatsAppScheduleMessage(
  params: {
    customerName?: string;
    itemNote?: string;
    itemPrice: number;
    advance: number;
    markup: number;
    totalPayable: number;
    months: number;
    monthlyInstallment: number;
    lastInstallment?: number;
    firstDueDate: string;
    shopName: string;
    shopPhone?: string;
  },
  lang: Language
): string {
  const t = getTranslations(lang);
  return t.whatsappTemplates.schedule({
    customerName: params.customerName,
    itemNote: params.itemNote,
    itemPrice: formatPKR(params.itemPrice),
    advance: formatPKR(params.advance),
    markup: formatPKR(params.markup),
    totalPayable: formatPKR(params.totalPayable),
    months: params.months,
    monthlyInstallment: formatPKR(params.monthlyInstallment),
    lastInstallment:
      params.lastInstallment !== undefined ? formatPKR(params.lastInstallment) : undefined,
    firstDueDate: formatDate(params.firstDueDate, lang),
    shopName: params.shopName?.trim() || t.appDefaultName,
    shopPhone: params.shopPhone,
  });
}

export function buildWhatsAppMonthlyReportMessage(
  params: {
    selectedMonth: string;
    summary: FinancialSummary;
    shopName: string;
    shopPhone?: string;
  },
  lang: Language
): string {
  const t = getTranslations(lang);
  return t.whatsappTemplates.monthlyReport({
    monthLabel: formatMonthLabel(params.selectedMonth, lang),
    monthlyProfit: formatPKR(params.summary.monthlyProfit),
    monthSales: formatPKR(params.summary.monthSales),
    monthPurchases: formatPKR(params.summary.monthPurchases),
    monthCollection: formatPKR(params.summary.monthCollection),
    totalReceivable: formatPKR(params.summary.totalReceivable),
    totalPayable: formatPKR(params.summary.totalPayable),
    overdueTotal: formatPKR(params.summary.overdueTotal),
    shopName: params.shopName?.trim() || t.appDefaultName,
    shopPhone: params.shopPhone,
  });
}

export function buildWhatsAppCalculatorQuoteMessage(
  params: {
    customerName?: string;
    itemNote?: string;
    totalBill: number;
    advance: number;
    monthlyInstallment: number;
    monthsText: string;
    shopName: string;
    shopPhone?: string;
  },
  lang: Language
): string {
  const t = getTranslations(lang);
  return t.whatsappTemplates.calculatorQuote({
    customerName: params.customerName,
    itemNote: params.itemNote,
    totalBill: formatPKR(params.totalBill),
    advance: formatPKR(params.advance),
    monthlyInstallment: formatPKR(params.monthlyInstallment),
    monthsText: params.monthsText,
    shopName: params.shopName?.trim() || t.appDefaultName,
    shopPhone: params.shopPhone,
  });
}
