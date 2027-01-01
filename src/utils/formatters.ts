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

export function normalizeDecimal(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (Math.abs(n) < 1e-12) return 0;
  return Number(n.toPrecision(12));
}

export function formatDecimalNumber(n: number): string {
  const clean = normalizeDecimal(n || 0);
  return clean.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });
}

export function formatExactPKR(amount: number): string {
  const clean = normalizeDecimal(amount || 0);
  const sign = clean < 0 ? '-' : '';
  return `${sign}Rs. ${formatDecimalNumber(Math.abs(clean))}`;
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeDeviceId(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (UUID_REGEX.test(trimmed)) return trimmed.toLowerCase();
  const cleaned = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 3 || cleaned.length > 12) return undefined;
  return cleaned;
}

export function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20
  )}-${hex.slice(20)}`;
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
    return `QK-${cleanDevice.toUpperCase()}-${seqStr}`;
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
  const escaped = cleanDevice.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = receiptNo
    .trim()
    .toUpperCase()
    .match(new RegExp(`^QK-${escaped}-(\\d+)$`));
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : null;
}

export function formatItemLine(item: EntryItem): string {
  const name = (item.name || '').trim() || 'Item';
  return `${name} x ${formatDecimalNumber(item.qty)} = ${formatExactPKR(item.total)}`;
}

export function formatItemsSummary(
  items: EntryItem[] | undefined,
  moreSuffix: (extraCount: number) => string
): string | null {
  if (!items || items.length === 0) return null;
  const valid = items.filter((it) => (it.name || '').trim().length > 0 || it.total > 0);
  if (valid.length === 0) return null;
  const first = valid[0];
  const firstName = (first.name || '').trim() || formatExactPKR(first.total);
  const qty = normalizeDecimal(first.qty);
  const firstLabel =
    qty > 0 && qty !== 1 && (first.name || '').trim().length > 0
      ? `${firstName} x ${formatDecimalNumber(qty)}`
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

function formatMessagePlans(
  params: {
    balance: number;
    activePlans?: ActiveInstallmentPlan[];
    nextPaymentAmount?: number;
    nextDueDate?: string;
    todayISO?: string;
  },
  lang: Language
): { planLines?: string[]; nextPaymentLine?: string } {
  if (params.balance <= 0) {
    return {};
  }

  const t = getTranslations(lang);
  const todayLocal = normalizeLocalDateISO(params.todayISO, getLocalTodayISO());
  const plans = params.activePlans && params.activePlans.length > 0 ? params.activePlans : [];
  const planLines: string[] = [];

  for (const p of plans) {
    if (p.isUdhaar) {
      const title = p.saleDate && p.label
        ? `${t.ledger.udhaarLabel} — ${p.label} (${formatDate(p.saleDate, lang)})`
        : p.saleDate
          ? `${t.ledger.udhaarLabel} (${formatDate(p.saleDate, lang)})`
          : p.label
            ? `${t.ledger.udhaarLabel} — ${p.label}`
            : t.ledger.udhaarLabel;
      const duePart =
        p.overdueAmount > 0 && p.overdueSinceDate
          ? t.ledger.overdueSinceLine(
              formatPKR(p.overdueAmount),
              formatDate(p.overdueSinceDate, lang)
            )
          : p.dueTodayAmount > 0
            ? t.ledger.dueTodayAmountLine(formatPKR(p.dueTodayAmount))
            : `${t.ledger.udhaarDueLabel}: ${formatDate(p.nextFutureDueDate || p.nextDueDate, lang)}`;
      planLines.push(`• ${title}`);
      planLines.push(`${t.ledger.planRemainingLabel} ${formatPKR(p.remainingAmount)} | ${duePart}`);
      continue;
    }

    const title = p.isSavedPlan
      ? t.ledger.savedPlanLabel
      : p.saleDate && p.label
        ? `${p.label} (${formatDate(p.saleDate, lang)})`
        : p.saleDate
          ? formatDate(p.saleDate, lang)
          : p.label || t.ledger.savedPlanLabel;

    const monthlyLabel =
      lang === 'ur'
        ? 'ماہانہ'
        : lang === 'ps'
          ? 'میاشتنۍ'
          : lang === 'roman'
            ? 'Mahana'
            : 'Monthly';
    planLines.push(`• ${title}`);
    planLines.push(
      `${t.ledger.planRemainingLabel} ${formatPKR(p.remainingAmount)} | ${monthlyLabel} ${formatPKR(p.monthlyAmount)} | ${t.ledger.planMonthsLeft(p.monthsLeft)}`
    );
  }

  // "Next payment" MUST strictly be a future date (> todayLocal), never past or today.
  let futureDate: string | undefined;
  let unpaidOnFuture = 0;

  if (plans.length > 0) {
    const futureCandidates = plans
      .map((p) => {
        const d =
          p.nextFutureDueDate && p.nextFutureDueDate > todayLocal
            ? p.nextFutureDueDate
            : p.nextDueDate > todayLocal
              ? p.nextDueDate
              : undefined;
        const amt =
          p.nextFutureDueDate && p.nextFutureDueDate > todayLocal
            ? p.nextFutureDueAmount ?? p.nextDueAmount
            : p.nextDueDate > todayLocal
              ? p.nextDueAmount
              : 0;
        return d && amt > 0 ? { date: d, amount: amt } : null;
      })
      .filter((x): x is { date: string; amount: number } => x !== null);

    if (futureCandidates.length > 0) {
      futureDate = futureCandidates.reduce(
        (min, c) => (c.date < min ? c.date : min),
        futureCandidates[0].date
      );
      unpaidOnFuture = futureCandidates
        .filter((c) => c.date === futureDate)
        .reduce((sum, c) => sum + c.amount, 0);
    }
  } else if (params.nextDueDate && params.nextDueDate > todayLocal) {
    futureDate = params.nextDueDate;
    unpaidOnFuture =
      params.nextPaymentAmount && params.nextPaymentAmount > 0
        ? Math.round(params.nextPaymentAmount)
        : 0;
  }

  let nextPaymentLine: string | undefined;
  if (futureDate && futureDate > todayLocal && unpaidOnFuture > 0) {
    const formattedAmount = formatPKR(unpaidOnFuture);
    const formattedDate = formatDate(futureDate, lang);
    if (lang === 'ur') {
      nextPaymentLine = `اگلی ادائیگی: ${formattedAmount} (${formattedDate})`;
    } else if (lang === 'ps') {
      nextPaymentLine = `راتلونکې تادیه: ${formattedAmount} (${formattedDate})`;
    } else if (lang === 'roman') {
      nextPaymentLine = `Agli adaigi: ${formattedAmount} (${formattedDate})`;
    } else {
      nextPaymentLine = `Next payment: ${formattedAmount} on ${formattedDate}`;
    }
  }

  return {
    planLines: planLines.length > 0 ? planLines : undefined,
    nextPaymentLine,
  };
}

export interface WhatsAppReminderParams {
  phone?: string;
  customerName: string;
  totalBalance: number;
  overdueAmount?: number;
  overdueSinceDate?: string;
  dueTodayAmount?: number;
  monthlyInstallment?: number;
  nextDueDate?: string;
  nextPaymentAmount?: number;
  activePlans?: ActiveInstallmentPlan[];
  shopName: string;
  shopPhone?: string;
  isOverdue?: boolean;
  todayISO?: string;
}

export function buildWhatsAppReminderMessage(
  params: WhatsAppReminderParams,
  lang: Language
): string {
  const t = getTranslations(lang);
  const todayLocal = normalizeLocalDateISO(params.todayISO, getLocalTodayISO());
  const displayShopName = params.shopName?.trim() || t.appDefaultName;

  // Never ask an advance customer (or settled customer) to pay!
  if (params.totalBalance < -0.001) {
    const advAmount = formatPKR(Math.abs(params.totalBalance));
    if (lang === 'ur') {
      return [
        'السلام علیکم',
        params.customerName,
        '',
        'کھاتہ کی تفصیل / ایڈوانس رقم',
        `آپ کی ایڈوانس رقم ہمارے پاس جمع ہے: ${advAmount}`,
        'آپ پر فی الحال کوئی رقم واجب الادا نہیں ہے۔ شکریہ',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    } else if (lang === 'ps') {
      return [
        'سلامونه',
        params.customerName,
        '',
        'د حساب جزئیات / پیشګي پیسې',
        `ستاسو پیشګي پیسې موږ سره پرتې دي: ${advAmount}`,
        'تاسو باندې اوس مهال هېڅ تادیه نشته. مننه',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    } else if (lang === 'roman') {
      return [
        'Assalam-o-Alaikum',
        params.customerName,
        '',
        'Khata details / Advance raqam',
        `Aap ki advance raqam hamare paas jama hai: ${advAmount}`,
        'Aap par filhal koi adaigi wajib nahi hai. Shukriya',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    } else {
      return [
        'Assalam-o-Alaikum',
        params.customerName,
        '',
        'Ledger update / Advance credit',
        `Your advance credit with us is: ${advAmount}`,
        'No payment is currently due. Thank you for your business.',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    }
  }

  if (Math.abs(params.totalBalance) <= 0.001) {
    if (lang === 'ur') {
      return [
        'السلام علیکم',
        params.customerName,
        '',
        'آپ کا کھاتہ مکمل برابر ہے اور کوئی رقم واجب الادا نہیں ہے۔ شکریہ',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    } else if (lang === 'ps') {
      return [
        'سلامونه',
        params.customerName,
        '',
        'ستاسو حساب خلاص دی او هېڅ پیسې نه دي پاتې. مننه',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    } else if (lang === 'roman') {
      return [
        'Assalam-o-Alaikum',
        params.customerName,
        '',
        'Aap ka khata barabar hai aur koi raqam wajib-ul-ada nahi hai. Shukriya',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    } else {
      return [
        'Assalam-o-Alaikum',
        params.customerName,
        '',
        'Your account is fully settled with zero balance. Thank you',
        displayShopName,
        params.shopPhone,
      ].filter(Boolean).join('\n');
    }
  }

  const overdueVal =
    params.overdueAmount && params.overdueAmount > 0 ? Math.round(params.overdueAmount) : 0;
  const dueTodayVal =
    params.dueTodayAmount && params.dueTodayAmount > 0 ? Math.round(params.dueTodayAmount) : 0;

  let resolvedOverdueSince: string | undefined;
  if (overdueVal > 0) {
    if (params.overdueSinceDate && params.overdueSinceDate < todayLocal) {
      resolvedOverdueSince = params.overdueSinceDate;
    } else if (params.activePlans && params.activePlans.length > 0) {
      const planDates = params.activePlans
        .map((p) => p.overdueSinceDate || (p.nextDueDate < todayLocal ? p.nextDueDate : undefined))
        .filter((d): d is string => Boolean(d && d < todayLocal));
      if (planDates.length > 0) {
        resolvedOverdueSince = planDates.reduce((min, d) => (d < min ? d : min), planDates[0]);
      }
    } else if (params.nextDueDate && params.nextDueDate < todayLocal) {
      resolvedOverdueSince = params.nextDueDate;
    }
  }

  const { planLines, nextPaymentLine } = formatMessagePlans(
    {
      balance: params.totalBalance,
      activePlans: params.activePlans,
      nextPaymentAmount: params.nextPaymentAmount,
      nextDueDate: params.nextDueDate,
      todayISO: todayLocal,
    },
    lang
  );

  return t.whatsappTemplates.reminder({
    customerName: params.customerName,
    overdueAmount: overdueVal > 0 ? formatPKR(overdueVal) : undefined,
    overdueSinceDate: resolvedOverdueSince ? formatDate(resolvedOverdueSince, lang) : undefined,
    dueTodayAmount: dueTodayVal > 0 ? formatPKR(dueTodayVal) : undefined,
    totalBalance: formatPKR(params.totalBalance),
    planLines,
    nextPaymentLine,
    shopName: displayShopName,
    shopPhone: params.shopPhone,
    isOverdue: params.isOverdue || overdueVal > 0,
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
  /** Unpaid total on the earliest due date */
  nextPaymentAmount?: number;
  /** Per-sale active installment plans (computed on the fly) */
  activePlans?: ActiveInstallmentPlan[];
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
  const { planLines, nextPaymentLine } = formatMessagePlans(
    {
      balance: params.totalDueNow,
      activePlans: params.activePlans,
      nextPaymentAmount: params.nextPaymentAmount,
      nextDueDate: params.nextDueDate,
    },
    lang
  );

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
    planLines,
    nextPaymentLine,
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

export interface ActiveInstallmentPlan {
  id: string;
  isSavedPlan: boolean;
  isUdhaar?: boolean;
  label?: string;
  saleDate?: string;
  originalAmount: number;
  remainingAmount: number;
  monthlyAmount: number;
  monthsLeft: number;
  lastInstallment: number;
  nextDueDate: string;
  nextDueAmount: number;
  /** Unpaid amount due strictly before today for this plan */
  overdueAmount: number;
  /** Earliest unpaid due date strictly before today for this plan */
  overdueSinceDate?: string;
  /** Unpaid amount due today for this plan */
  dueTodayAmount: number;
  /** Earliest unpaid due date strictly after today for this plan */
  nextFutureDueDate?: string;
  /** Unpaid amount on nextFutureDueDate for this plan */
  nextFutureDueAmount?: number;
}

export interface CustomerLedgerSummary {
  entriesAsc: ComputedLedgerEntry[];
  entriesDesc: ComputedLedgerEntry[];
  balance: number;
  receivable: number;
  /** True when balance is negative (customer has an advance credit) */
  isAdvance: boolean;
  /** Positive amount of advance credit (Math.abs(balance) when balance < 0, else 0) */
  advanceAmount: number;
  /** True strictly when balance is exactly zero */
  isSettled: boolean;
  totalGaveInstallment: number;
  totalGaveCash: number;
  totalGot: number;
  salesCount: number;
  lastActivityDate?: string;
  lastActivityAt: string;
  /** First due date anchor for the active balance cycle */
  firstDueDate?: string;
  /** Earliest unpaid installment due date across all active plans (may be past if overdue) */
  computedNextDueDate?: string;
  /** Earliest unpaid installment due date strictly after today (never past or today) */
  nextFutureDueDate?: string;
  /** Total unpaid installment amount on nextFutureDueDate */
  nextFutureDueAmount?: number;
  /** Total non-advance installment payments in the current active balance cycle */
  nonAdvancePaidInCycle: number;
  /** Number of full monthly installments already paid across active plans */
  paidInstallmentsCount: number;
  isOverdue: boolean;
  isDueToday: boolean;
  overdueDays: number;
  /** Number of missed unpaid installments with due date strictly before today */
  missedInstallments: number;
  /** Total unpaid installment amount overdue (due date strictly before today), capped at receivable */
  overdueAmount: number;
  /** Total unpaid installment amount due today (due date equals today), capped at remaining receivable */
  dueTodayAmount: number;
  /** Total unpaid amount currently due (overdue + due today, or earliest future due date / receivable when no plans exist) */
  dueAmount: number;
  /** True when the customer has a valid user-saved separate installment plan */
  hasSavedPlan: boolean;
  /** Combined monthly installment across active plans (or single plan monthly) */
  effectiveMonthlyInstallment?: number;
  /** Remaining months for single plan, or max remaining months across active plans */
  remainingMonths: number;
  /** Last installment amount for single plan (or combined fallback) */
  lastInstallment: number;
  /** All currently unpaid installment plans, sorted by nextDueDate asc then older sale first */
  activePlans: ActiveInstallmentPlan[];
  /** Positive balance not covered by any installment plan (paid after all installments) */
  unplannedDebt: number;
}

/**
 * Returns true if a ledger entry originated from a DigiKhata import
 * (either explicitly tagged or created with the deterministic le_dk_ prefix).
 */
export function isImportedLedgerEntry(
  entry: Pick<LedgerEntry, 'id' | 'source'>
): boolean {
  return entry.source === 'digikhata_import' || entry.id.startsWith('le_dk_');
}

function isTimestampAfter(entryISO: string, cutoffISO: string): boolean {
  const entryMs = Date.parse(entryISO);
  const cutoffMs = Date.parse(cutoffISO);
  if (!Number.isNaN(entryMs) && !Number.isNaN(cutoffMs)) {
    return entryMs > cutoffMs;
  }
  return entryISO > cutoffISO;
}

interface PlanSpec {
  id: string;
  isSavedPlan: boolean;
  isUdhaar?: boolean;
  label?: string;
  saleDate?: string;
  originalAmount: number;
  monthlyAmount: number;
  firstDueDate: string;
  sortIndex: number;
}

interface ScheduleInstallment {
  planId: string;
  planSortIndex: number;
  installmentNo: number;
  dueDate: string;
  amount: number;
  remaining: number;
}

interface PaymentToken {
  amount: number;
  date: string;
  createdAt: string;
  id: string;
}

function derivePlanLabel(entry: LedgerEntry): string | undefined {
  if (entry.note && entry.note.trim()) return entry.note.trim();
  if (entry.items && entry.items.length > 0) {
    const first = entry.items.find((it) => (it.name || '').trim().length > 0);
    if (first) {
      return entry.items.length > 1
        ? `${first.name.trim()} +${entry.items.length - 1}`
        : first.name.trim();
    }
  }
  return undefined;
}

/**
 * Computes a customer's complete DigiKhata ledger with running balance after every entry,
 * plus on-the-fly per-sale installment plans and payment allocation:
 * - Each non-imported installment sale keeps its own monthly amount and first due date
 *   (amount minus its linked advance, never double-counting the advance).
 * - A saved plan from "Set installment plans" is one older plan covering the balance at the
 *   time it was set (sales before that time are inside it); ignored if balance hit <= 0 after.
 * - "I got" payments apply in date order to unpaid installments sorted by due date asc,
 *   then older sale first. Extra money carries forward.
 * - Debts without a plan (including imported entries) are paid after all installments.
 * - next due date = earliest unpaid installment; amount due = unpaid total on that date.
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
  const isAdvance = balance < -0.001;
  const advanceAmount = isAdvance ? Math.abs(balance) : 0;
  const isSettled = Math.abs(balance) <= 0.001;
  const lastEntry = entriesAsc[entriesAsc.length - 1];
  const lastActivityDate = lastEntry?.date;
  const lastActivityAt = lastEntry?.createdAt || customer.updatedAt || customer.createdAt;

  // Check whether the user's saved plan is still valid (balance never hit <= 0 after it was set).
  const savedFirstDueClean = customer.savedPlanFirstDueDate
    ? normalizeLocalDateISO(customer.savedPlanFirstDueDate, '')
    : '';
  let hasSavedPlan = Boolean(
    customer.savedPlanMonthly &&
      customer.savedPlanMonthly > 0 &&
      savedFirstDueClean &&
      customer.savedPlanSetAt
  );

  if (hasSavedPlan) {
    const reachedZeroAfterPlan = entriesAsc.some(
      (e) =>
        isTimestampAfter(e.createdAt, customer.savedPlanSetAt!) &&
        e.runningBalance <= 0
    );
    if (reachedZeroAfterPlan) {
      hasSavedPlan = false;
    }
  }

  // Build plans, unplanned debt, and payment pool from the active cycle.
  const planSpecs: PlanSpec[] = [];
  const paymentPool: PaymentToken[] = [];
  const consumedAdvanceIds = new Set<string>();
  let unplannedDebt = 0;
  let nonAdvancePaidInCycle = 0;

  if (receivable > 0) {
    let relevantEntries: ComputedLedgerEntry[] = [];
    let firstNonImportedSaleInCycleId: string | undefined;

    if (hasSavedPlan) {
      const cutoffISO = customer.savedPlanSetAt!;
      // Compute the exact balance at the moment the saved plan was set.
      let balanceAtPlanSet = 0;
      for (const e of entriesAsc) {
        if (!isTimestampAfter(e.createdAt, cutoffISO)) {
          if (e.type === 'gave_installment') balanceAtPlanSet += e.amount;
          else if (e.type === 'got') balanceAtPlanSet -= e.amount;
        }
      }
      balanceAtPlanSet = Math.round(balanceAtPlanSet);

      if (balanceAtPlanSet > 0) {
        planSpecs.push({
          id: 'saved_plan',
          isSavedPlan: true,
          originalAmount: balanceAtPlanSet,
          monthlyAmount: Math.round(customer.savedPlanMonthly!),
          firstDueDate: savedFirstDueClean,
          sortIndex: -1,
        });
      } else if (balanceAtPlanSet < 0) {
        paymentPool.push({
          amount: -balanceAtPlanSet,
          date: normalizeLocalDateISO(cutoffISO.slice(0, 10), todayLocal),
          createdAt: cutoffISO,
          id: '__saved_plan_credit__',
        });
      }

      relevantEntries = entriesAsc.filter((e) =>
        isTimestampAfter(e.createdAt, cutoffISO)
      );
    } else {
      // Determine the start of the active positive-balance cycle so settled history
      // does not bleed into new plans, while cleanly carrying forward advance credits.
      let cycleStartIdx = 0;
      for (let i = entriesAsc.length - 1; i >= 0; i--) {
        const e = entriesAsc[i];
        if (Math.abs(e.runningBalance) < 0.001) {
          cycleStartIdx = i + 1;
          break;
        }
        if (
          e.runningBalance < 0 &&
          (e.type === 'got' || i === 0 || entriesAsc[i - 1].runningBalance >= 0)
        ) {
          cycleStartIdx = i + 1;
          break;
        }
      }
      const prevBalance =
        cycleStartIdx > 0 ? Math.round(entriesAsc[cycleStartIdx - 1].runningBalance) : 0;
      if (prevBalance < 0) {
        paymentPool.push({
          amount: -prevBalance,
          date: entriesAsc[cycleStartIdx - 1].date,
          createdAt: entriesAsc[cycleStartIdx - 1].createdAt,
          id: '__cycle_carryover__',
        });
      }
      relevantEntries = entriesAsc.slice(cycleStartIdx);
    }

    // Index linked advance 'got' entries inside relevantEntries so we never double-count them.
    const linkedAdvancesBySale = new Map<string, ComputedLedgerEntry[]>();
    for (const e of relevantEntries) {
      if (e.type === 'got' && e.isAdvance && e.linkedEntryId && !isImportedLedgerEntry(e)) {
        const list = linkedAdvancesBySale.get(e.linkedEntryId) || [];
        list.push(e);
        linkedAdvancesBySale.set(e.linkedEntryId, list);
      }
    }

    // Build per-sale plans & unplanned debt.
    relevantEntries.forEach((e, idx) => {
      if (e.type !== 'gave_installment') return;

      if (isImportedLedgerEntry(e)) {
        // Imported entries count in balance/totals but NEVER drive due dates.
        unplannedDebt += Math.round(e.amount);
        return;
      }

      if (!firstNonImportedSaleInCycleId) {
        firstNonImportedSaleInCycleId = e.id;
      }

      const linkedAdvs = linkedAdvancesBySale.get(e.id) || [];
      let linkedAdvSum = 0;
      for (const adv of linkedAdvs) {
        linkedAdvSum += Math.round(adv.amount);
        consumedAdvanceIds.add(adv.id);
      }

      const rawSaleAmount = Math.round(e.amount);
      const netAmount = Math.max(0, rawSaleAmount - linkedAdvSum);
      if (linkedAdvSum > rawSaleAmount) {
        // Safety: preserve any excess advance credit in payment pool.
        const lastAdv = linkedAdvs[linkedAdvs.length - 1];
        paymentPool.push({
          amount: linkedAdvSum - rawSaleAmount,
          date: lastAdv.date,
          createdAt: lastAdv.createdAt,
          id: `${lastAdv.id}_excess`,
        });
      }

      if (e.isUdhaar) {
        const promiseDue = e.firstDueDate ? normalizeLocalDateISO(e.firstDueDate, '') : '';
        if (netAmount > 0 && promiseDue) {
          planSpecs.push({
            id: e.id,
            isSavedPlan: false,
            isUdhaar: true,
            label: derivePlanLabel(e),
            saleDate: e.date,
            originalAmount: netAmount,
            monthlyAmount: netAmount,
            firstDueDate: promiseDue,
            sortIndex: idx,
          });
        } else if (netAmount > 0) {
          unplannedDebt += netAmount;
        }
        return;
      }

      const saleMonthly =
        e.monthlyInstallmentSnapshot && e.monthlyInstallmentSnapshot > 0
          ? Math.round(e.monthlyInstallmentSnapshot)
          : customer.monthlyInstallment && customer.monthlyInstallment > 0
            ? Math.round(customer.monthlyInstallment)
            : 0;

      let saleFirstDue = '';
      if (e.firstDueDate) {
        saleFirstDue = normalizeLocalDateISO(e.firstDueDate, '');
      }
      if (
        !saleFirstDue &&
        !hasSavedPlan &&
        e.id === firstNonImportedSaleInCycleId &&
        customer.firstDueDate
      ) {
        saleFirstDue = normalizeLocalDateISO(customer.firstDueDate, '');
      }
      if (!saleFirstDue) {
        saleFirstDue = addMonthsLocalISO(e.date, 1);
      }

      if (netAmount > 0 && saleMonthly > 0 && saleFirstDue) {
        planSpecs.push({
          id: e.id,
          isSavedPlan: false,
          label: derivePlanLabel(e),
          saleDate: e.date,
          originalAmount: netAmount,
          monthlyAmount: saleMonthly,
          firstDueDate: saleFirstDue,
          sortIndex: idx,
        });
      } else if (netAmount > 0) {
        unplannedDebt += netAmount;
      }
    });

    // Collect non-consumed "I got" payments (including after saved plan set time).
    for (const e of relevantEntries) {
      if (e.type !== 'got') continue;
      if (consumedAdvanceIds.has(e.id)) continue;

      if (!isImportedLedgerEntry(e)) {
        if (hasSavedPlan || !e.isAdvance) {
          nonAdvancePaidInCycle += Math.round(e.amount);
        }
      }

      paymentPool.push({
        amount: Math.round(e.amount),
        date: e.date,
        createdAt: e.createdAt,
        id: e.id,
      });
    }

    // Legacy fallback: only when NO plans were produced from sales or savedPlan,
    // and the user manually entered customer.monthlyInstallment + firstDueDate/nextDueDate.
    if (
      planSpecs.length === 0 &&
      customer.monthlyInstallment &&
      customer.monthlyInstallment > 0 &&
      (customer.firstDueDate || customer.nextDueDate)
    ) {
      const legacyDue = normalizeLocalDateISO(
        customer.firstDueDate || customer.nextDueDate || '',
        ''
      );
      if (legacyDue) {
        planSpecs.push({
          id: 'legacy_plan',
          isSavedPlan: false,
          originalAmount: Math.round(receivable),
          monthlyAmount: Math.round(customer.monthlyInstallment),
          firstDueDate: legacyDue,
          sortIndex: 0,
        });
        unplannedDebt = 0;
        paymentPool.length = 0;
      }
    }
  }

  // Build monthly schedules for every plan (last installment = remainder, short month = last day).
  const schedule: ScheduleInstallment[] = [];
  const planMetaById = new Map<string, PlanSpec>();
  for (const spec of planSpecs) {
    planMetaById.set(spec.id, spec);
    const months = Math.ceil(spec.originalAmount / spec.monthlyAmount);
    for (let k = 0; k < months; k++) {
      const instAmount =
        k === months - 1
          ? spec.originalAmount - spec.monthlyAmount * (months - 1)
          : spec.monthlyAmount;
      if (instAmount <= 0) continue;
      schedule.push({
        planId: spec.id,
        planSortIndex: spec.sortIndex,
        installmentNo: k,
        dueDate: addMonthsLocalISO(spec.firstDueDate, k),
        amount: instAmount,
        remaining: instAmount,
      });
    }
  }

  // Sort unpaid installments by due date asc, then older sale first.
  schedule.sort((a, b) => {
    if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    if (a.planSortIndex !== b.planSortIndex) return a.planSortIndex - b.planSortIndex;
    return a.installmentNo - b.installmentNo;
  });

  // Sort "I got" payments in date order (date asc, createdAt asc, id asc).
  paymentPool.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });

  // Apply payments to unpaid installments first; extra money carries forward;
  // debts without a plan are paid after all installments.
  let instCursor = 0;
  for (const pmt of paymentPool) {
    let left = pmt.amount;
    while (left > 0 && instCursor < schedule.length) {
      const inst = schedule[instCursor];
      if (inst.remaining <= 0) {
        instCursor += 1;
        continue;
      }
      const paid = Math.min(left, inst.remaining);
      inst.remaining -= paid;
      left -= paid;
      if (inst.remaining <= 0) {
        instCursor += 1;
      }
    }
    if (left > 0 && unplannedDebt > 0) {
      unplannedDebt = Math.max(0, unplannedDebt - left);
    }
  }

  // Build activePlans summary for every plan that still has remaining balance.
  const activePlans: ActiveInstallmentPlan[] = [];
  let paidInstallmentsCount = 0;
  const unpaidByPlan = new Map<string, ScheduleInstallment[]>();
  for (const inst of schedule) {
    if (inst.remaining <= 0) {
      paidInstallmentsCount += 1;
      continue;
    }
    const list = unpaidByPlan.get(inst.planId) || [];
    list.push(inst);
    unpaidByPlan.set(inst.planId, list);
  }

  for (const spec of planSpecs) {
    const unpaid = unpaidByPlan.get(spec.id);
    if (!unpaid || unpaid.length === 0) continue;
    const remainingAmount = unpaid.reduce((sum, it) => sum + it.remaining, 0);
    if (remainingAmount <= 0) continue;
    const planOverdueAmount = unpaid
      .filter((it) => it.dueDate < todayLocal)
      .reduce((sum, it) => sum + it.remaining, 0);
    const planOverdueSinceDate =
      planOverdueAmount > 0
        ? unpaid.find((it) => it.dueDate < todayLocal)?.dueDate
        : undefined;
    const planDueTodayAmount = unpaid
      .filter((it) => it.dueDate === todayLocal)
      .reduce((sum, it) => sum + it.remaining, 0);
    const firstFuture = unpaid.find((it) => it.dueDate > todayLocal);
    activePlans.push({
      id: spec.id,
      isSavedPlan: spec.isSavedPlan,
      ...(spec.isUdhaar ? { isUdhaar: true } : {}),
      label: spec.label,
      saleDate: spec.saleDate,
      originalAmount: spec.originalAmount,
      remainingAmount,
      monthlyAmount: spec.monthlyAmount,
      monthsLeft: unpaid.length,
      lastInstallment: unpaid[unpaid.length - 1].remaining,
      nextDueDate: unpaid[0].dueDate,
      nextDueAmount: unpaid[0].remaining,
      overdueAmount: planOverdueAmount,
      overdueSinceDate: planOverdueSinceDate,
      dueTodayAmount: planDueTodayAmount,
      nextFutureDueDate: firstFuture?.dueDate,
      nextFutureDueAmount: firstFuture?.remaining,
    });
  }

  // Sort active plans by earliest nextDueDate asc, then older sale first.
  activePlans.sort((a, b) => {
    if (a.nextDueDate !== b.nextDueDate) return a.nextDueDate < b.nextDueDate ? -1 : 1;
    const sa = planMetaById.get(a.id)?.sortIndex ?? 0;
    const sb = planMetaById.get(b.id)?.sortIndex ?? 0;
    return sa - sb;
  });

  // Combined next due date = earliest unpaid installment; amount due = unpaid total on that date.
  const unpaidInstallments = schedule.filter((inst) => inst.remaining > 0);
  const computedNextDueDate =
    receivable > 0 && unpaidInstallments.length > 0
      ? unpaidInstallments[0].dueDate
      : undefined;

  const firstFutureInst =
    receivable > 0
      ? unpaidInstallments.find((inst) => inst.dueDate > todayLocal)
      : undefined;
  const nextFutureDueDate = firstFutureInst?.dueDate;
  const nextFutureDueAmount = firstFutureInst
    ? Math.min(
        receivable,
        unpaidInstallments
          .filter((inst) => inst.dueDate === firstFutureInst.dueDate)
          .reduce((sum, inst) => sum + inst.remaining, 0)
      )
    : undefined;

  const firstDueDate =
    activePlans.length > 0 ? activePlans[0].nextDueDate : undefined;

  const rawOverdueAmount =
    receivable > 0
      ? unpaidInstallments
          .filter((inst) => inst.dueDate < todayLocal)
          .reduce((sum, inst) => sum + inst.remaining, 0)
      : 0;
  const overdueAmount = Math.min(receivable, Math.max(0, rawOverdueAmount));

  const rawDueTodayAmount =
    receivable > 0
      ? unpaidInstallments
          .filter((inst) => inst.dueDate === todayLocal)
          .reduce((sum, inst) => sum + inst.remaining, 0)
      : 0;
  const dueTodayAmount = Math.min(
    Math.max(0, receivable - overdueAmount),
    Math.max(0, rawDueTodayAmount)
  );

  let dueAmount = 0;
  if (receivable > 0) {
    if (overdueAmount > 0 || dueTodayAmount > 0) {
      dueAmount = Math.min(receivable, overdueAmount + dueTodayAmount);
    } else if (computedNextDueDate) {
      dueAmount = Math.min(
        receivable,
        unpaidInstallments
          .filter((inst) => inst.dueDate === computedNextDueDate)
          .reduce((sum, inst) => sum + inst.remaining, 0)
      );
    } else {
      dueAmount = receivable;
    }
  }

  const monthlyActivePlans = activePlans.filter((p) => !p.isUdhaar);
  const effectiveMonthlyInstallment =
    monthlyActivePlans.length > 0
      ? monthlyActivePlans.reduce((sum, p) => sum + p.monthlyAmount, 0)
      : undefined;

  const remainingMonths =
    monthlyActivePlans.length === 1
      ? monthlyActivePlans[0].monthsLeft
      : monthlyActivePlans.length > 1
        ? Math.max(...monthlyActivePlans.map((p) => p.monthsLeft))
        : 0;

  const lastInstallment =
    monthlyActivePlans.length === 1
      ? monthlyActivePlans[0].lastInstallment
      : monthlyActivePlans.length > 1
        ? monthlyActivePlans[monthlyActivePlans.length - 1].lastInstallment
        : 0;

  const isOverdue = receivable > 0 && overdueAmount > 0;
  const isDueToday = receivable > 0 && dueTodayAmount > 0;
  const overdueDays =
    isOverdue && computedNextDueDate ? daysBetweenLocalISO(computedNextDueDate, todayLocal) : 0;

  const missedInstallments = isOverdue
    ? unpaidInstallments.filter((inst) => inst.dueDate < todayLocal).length
    : 0;

  return {
    entriesAsc,
    entriesDesc,
    balance,
    receivable,
    isAdvance,
    advanceAmount,
    isSettled,
    totalGaveInstallment,
    totalGaveCash,
    totalGot,
    salesCount,
    lastActivityDate,
    lastActivityAt,
    firstDueDate,
    computedNextDueDate,
    nextFutureDueDate,
    nextFutureDueAmount,
    nonAdvancePaidInCycle,
    paidInstallmentsCount,
    isOverdue,
    isDueToday,
    overdueDays,
    missedInstallments,
    overdueAmount,
    dueTodayAmount,
    dueAmount,
    hasSavedPlan,
    effectiveMonthlyInstallment,
    remainingMonths,
    lastInstallment,
    activePlans,
    unplannedDebt,
  };
}

/**
 * Computes the updated Customer and optional LedgerEntry when editing an installment
 * plan's Monthly Installment and/or Next Due Date.
 * - Targets the chosen active plan (or the sole active plan when there is only one).
 * - Preserves all existing payments by offsetting the plan's firstDueDate back by the
 *   number of full installments already covered on that plan.
 * - Leaves balances, entry amounts, dates, savedPlanSetAt, and Wallet untouched.
 */
export function computeUpdatedPlanState(params: {
  customer: Customer;
  entries: LedgerEntry[];
  targetPlanId?: string;
  monthlyInstallment?: number;
  nextDueDate?: string;
  nowISO?: string;
  todayISO?: string;
}): {
  updatedCustomer: Customer;
  updatedEntry?: LedgerEntry;
} {
  const { customer, entries, targetPlanId, monthlyInstallment, nextDueDate } = params;
  const nowISO = params.nowISO || new Date().toISOString();
  const todayLocal = normalizeLocalDateISO(params.todayISO, getLocalTodayISO());
  const summary = computeCustomerLedger(customer, entries, todayLocal);

  const cleanDueDate =
    nextDueDate && nextDueDate.trim()
      ? normalizeLocalDateISO(nextDueDate.trim(), '') || undefined
      : undefined;
  const cleanMonthly =
    monthlyInstallment && monthlyInstallment > 0
      ? Math.round(monthlyInstallment)
      : undefined;

  const targetPlan =
    (targetPlanId
      ? summary.activePlans.find((p) => p.id === targetPlanId)
      : undefined) ||
    (summary.activePlans.length === 1
      ? summary.activePlans[0]
      : summary.activePlans[0]);

  const isSinglePlan = summary.activePlans.length <= 1;

  // Case 1: Editing a specific sale plan (regular installment or Udhaar)
  if (targetPlan && !targetPlan.isSavedPlan && targetPlan.id !== 'legacy_plan') {
    const existingEntry = entries.find((e) => e.id === targetPlan.id);
    if (existingEntry) {
      let updatedEntry: LedgerEntry;
      if (targetPlan.isUdhaar) {
        updatedEntry = {
          ...existingEntry,
          firstDueDate: cleanDueDate,
          updatedAt: nowISO,
          deletedAt: existingEntry.deletedAt ?? null,
        };
      } else {
        const effectiveMonthly = cleanMonthly ?? targetPlan.monthlyAmount;
        const paidOnPlan = Math.max(
          0,
          Math.round(targetPlan.originalAmount - targetPlan.remainingAmount)
        );
        const paidFullInstallments =
          effectiveMonthly > 0 ? Math.floor(paidOnPlan / effectiveMonthly) : 0;
        const derivedFirstDueDate = cleanDueDate
          ? addMonthsLocalISO(cleanDueDate, -paidFullInstallments)
          : undefined;
        updatedEntry = {
          ...existingEntry,
          monthlyInstallmentSnapshot: effectiveMonthly,
          firstDueDate: derivedFirstDueDate,
          updatedAt: nowISO,
          deletedAt: existingEntry.deletedAt ?? null,
        };
      }

      const nextEntries = entries.map((e) =>
        e.id === updatedEntry.id ? updatedEntry : e
      );
      const customerDraft: Customer = {
        ...customer,
        ...(isSinglePlan && !targetPlan.isUdhaar
          ? { monthlyInstallment: updatedEntry.monthlyInstallmentSnapshot }
          : {}),
        ...(isSinglePlan ? { firstDueDate: updatedEntry.firstDueDate } : {}),
      };
      const recomputed = computeCustomerLedger(customerDraft, nextEntries, todayLocal);

      const updatedCustomer: Customer = {
        ...customerDraft,
        ...(isSinglePlan ? { firstDueDate: recomputed.firstDueDate } : {}),
        nextDueDate: recomputed.computedNextDueDate,
        updatedAt: nowISO,
        deletedAt: customer.deletedAt ?? null,
      };

      return { updatedCustomer, updatedEntry };
    }
  }

  // Case 2: Editing a saved plan (preserve savedPlanSetAt so cycle boundary stays intact)
  if (targetPlan && targetPlan.isSavedPlan) {
    const effectiveMonthly = cleanMonthly ?? targetPlan.monthlyAmount;
    const paidOnPlan = Math.max(
      0,
      Math.round(targetPlan.originalAmount - targetPlan.remainingAmount)
    );
    const paidFullInstallments =
      effectiveMonthly > 0 ? Math.floor(paidOnPlan / effectiveMonthly) : 0;
    const derivedFirstDueDate = cleanDueDate
      ? addMonthsLocalISO(cleanDueDate, -paidFullInstallments)
      : undefined;

    const customerDraft: Customer = {
      ...customer,
      savedPlanMonthly:
        cleanMonthly ?? (cleanDueDate ? targetPlan.monthlyAmount : undefined),
      savedPlanFirstDueDate: derivedFirstDueDate,
      ...(isSinglePlan ? { monthlyInstallment: effectiveMonthly } : {}),
    };
    const recomputed = computeCustomerLedger(customerDraft, entries, todayLocal);

    const updatedCustomer: Customer = {
      ...customerDraft,
      ...(isSinglePlan ? { firstDueDate: recomputed.firstDueDate } : {}),
      nextDueDate: recomputed.computedNextDueDate,
      updatedAt: nowISO,
      deletedAt: customer.deletedAt ?? null,
    };

    return { updatedCustomer };
  }

  // Case 3: Legacy plan or no active plans yet
  const paidOnPlan = targetPlan
    ? Math.max(0, Math.round(targetPlan.originalAmount - targetPlan.remainingAmount))
    : 0;
  const paidFullInstallments =
    cleanMonthly && cleanMonthly > 0
      ? Math.floor(paidOnPlan / cleanMonthly)
      : summary.paidInstallmentsCount;
  const derivedFirstDueDate = cleanDueDate
    ? addMonthsLocalISO(cleanDueDate, -paidFullInstallments)
    : undefined;

  const updatedCustomer: Customer = {
    ...customer,
    monthlyInstallment: cleanMonthly,
    firstDueDate: derivedFirstDueDate,
    nextDueDate: cleanDueDate,
    updatedAt: nowISO,
    deletedAt: customer.deletedAt ?? null,
  };

  return { updatedCustomer };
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
  /** Rs. total of sales in selectedMonth missing a known costPrice (excluded from profit) */
  monthSalesWithoutCostAmount: number;
  /** Total Profit (before expenses) for selectedMonth = sum(amount - costPrice) for sales with costPrice > 0 */
  monthTotalProfit: number;
  /** Total number of sales across all time with costPrice > 0 */
  allTimeSalesWithCostCount: number;
  /** Total sales across all time missing costPrice */
  allTimeSalesWithoutCost: number;
  /** Rs. total of sales across all time missing a known costPrice (excluded from profit) */
  allTimeSalesWithoutCostAmount: number;
  /** Total Profit (before expenses) across all time = sum(amount - costPrice) for sales with costPrice > 0 */
  allTimeTotalProfit: number;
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
 * Returns true if a customer ledger entry represents an opening balance / DigiKhata
 * reconciliation adjustment rather than a real sale or payment.
 * Used only to exclude opening balances from Total Sales and Profit figures
 * (never alters customer ledger balances).
 */
export function isOpeningBalanceLedgerEntry(entry: LedgerEntry): boolean {
  const id = (entry.id || '').toLowerCase();
  if (
    id.startsWith('le_dk_') &&
    (id.includes('_opening_balance') ||
      id.includes('_opening_debit') ||
      id.includes('_opening_credit'))
  ) {
    return true;
  }
  const note = (entry.note || '').trim().toLowerCase();
  return (
    note === 'opening balance' ||
    note === 'digikhata reconciled opening balance' ||
    note === 'digikhata reconciled opening debit' ||
    note === 'digikhata reconciliation debit adjustment' ||
    note === 'digikhata reconciled opening credit' ||
    note === 'digikhata reconciled opening credit balance'
  );
}

/**
 * Computes accurate monthly & all-time financial summary.
 * PROFIT RULES:
 * - Deleted records (`deletedAt != null`) are always excluded.
 * - Opening balances are excluded from Total Sales, Total Profit, and missing-cost totals
 *   (customer ledger balances are untouched).
 * - Only sales with a known `costPrice > 0` count toward profit; missing cost is NEVER
 *   treated as zero or guessed from current stock price.
 * - Total Profit (before expenses) = sum(amount - costPrice) for sales with known cost.
 * - Monthly Collected Profit (`monthlyProfit` / `monthMarkupProfit`, kept for existing reports):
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
  let monthSalesWithoutCostAmount = 0;
  let monthTotalProfit = 0;
  let allTimeSalesWithCostCount = 0;
  let allTimeSalesWithoutCost = 0;
  let allTimeSalesWithoutCostAmount = 0;
  let allTimeTotalProfit = 0;

  let allTimeInstallmentSales = 0;
  let allTimeCashSales = 0;
  let allTimeCollected = 0;

  // Group ledger entries by customer for exact FIFO collected-profit allocation
  const entriesByCustomer = new Map<string, LedgerEntry[]>();
  const activeLedgerEntries: LedgerEntry[] = [];

  for (const rawEntry of params.ledgerEntries) {
    if (rawEntry.deletedAt) continue;
    const entryDate = normalizeLocalDateISO(rawEntry.date, today);
    const e = entryDate === rawEntry.date ? rawEntry : { ...rawEntry, date: entryDate };
    activeLedgerEntries.push(e);
    const list = entriesByCustomer.get(e.customerId);
    if (list) list.push(e);
    else entriesByCustomer.set(e.customerId, [e]);

    const inMonth = e.date.startsWith(params.selectedMonth);
    const hasCost =
      typeof e.costPrice === 'number' && Number.isFinite(e.costPrice) && e.costPrice > 0;
    const isOpening = isOpeningBalanceLedgerEntry(e);

    if (e.type === 'gave_installment') {
      if (isOpening) continue;
      allTimeInstallmentSales += e.amount;
      if (hasCost) {
        allTimeSalesWithCostCount += 1;
        allTimeTotalProfit += e.amount - e.costPrice!;
        if (inMonth) {
          salesWithCostInMonth += 1;
          monthTotalProfit += e.amount - e.costPrice!;
        }
      } else {
        allTimeSalesWithoutCost += 1;
        allTimeSalesWithoutCostAmount += e.amount;
        if (inMonth) {
          salesWithoutCostInMonth += 1;
          monthSalesWithoutCostAmount += e.amount;
        }
      }
      if (inMonth) {
        monthInstallmentSales += e.amount;
      }
    } else if (e.type === 'gave_cash') {
      if (isOpening) continue;
      allTimeCashSales += e.amount;
      if (hasCost) {
        allTimeSalesWithCostCount += 1;
        allTimeTotalProfit += e.amount - e.costPrice!;
        if (inMonth) {
          salesWithCostInMonth += 1;
          monthTotalProfit += e.amount - e.costPrice!;
          // Cash sale is collected immediately
          monthCollectedProfit += e.amount - e.costPrice!;
          hasRecordedMarkupInMonth = true;
        }
      } else {
        allTimeSalesWithoutCost += 1;
        allTimeSalesWithoutCostAmount += e.amount;
        if (inMonth) {
          salesWithoutCostInMonth += 1;
          monthSalesWithoutCostAmount += e.amount;
        }
      }
      if (inMonth) {
        monthCashSales += e.amount;
      }
    } else if (e.type === 'got') {
      if (isOpening) continue;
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
        const hasCost =
          !isOpeningBalanceLedgerEntry(e) &&
          typeof e.costPrice === 'number' &&
          Number.isFinite(e.costPrice) &&
          e.costPrice > 0;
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
  const activeSupplierEntries: SupplierEntry[] = [];

  for (const se of params.supplierEntries) {
    if (se.deletedAt) continue;
    activeSupplierEntries.push(se);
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
    if (c.deletedAt) continue;
    const sum = computeCustomerLedger(c, activeLedgerEntries, today);
    if (sum.receivable > 0) {
      totalReceivable += sum.receivable;
      customersWithBalanceCount += 1;
      expectedMonthlyDue += Math.min(
        sum.receivable,
        sum.effectiveMonthlyInstallment && sum.effectiveMonthlyInstallment > 0
          ? sum.effectiveMonthlyInstallment
          : sum.receivable
      );
      if (sum.isDueToday) {
        dueTodayTotal += sum.dueTodayAmount;
        dueTodayCount += 1;
      }
      if (sum.isOverdue) {
        overdueTotal += sum.overdueAmount;
        overdueCount += 1;
      }
    }
  }

  let totalPayable = 0;
  let suppliersWithPayableCount = 0;
  for (const s of params.suppliers) {
    if (s.deletedAt) continue;
    const sum = computeSupplierLedger(s, activeSupplierEntries);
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
    monthSalesWithoutCostAmount: Math.round(monthSalesWithoutCostAmount),
    monthTotalProfit: Math.round(monthTotalProfit),
    allTimeSalesWithCostCount,
    allTimeSalesWithoutCost,
    allTimeSalesWithoutCostAmount: Math.round(allTimeSalesWithoutCostAmount),
    allTimeTotalProfit: Math.round(allTimeTotalProfit),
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
