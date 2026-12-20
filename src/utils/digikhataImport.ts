import type {
  Business,
  Customer,
  EntryItem,
  LedgerEntry,
  LedgerEntryType,
  PaymentMethod,
  Supplier,
  SupplierEntry,
  SupplierEntryType,
} from '../types/models';
import { getLocalTodayISO, normalizeLocalDateISO, toAsciiDigits } from './formatters';

export const DIGIKHATA_TARGET_BUSINESS_NAME = 'ابو ہشام کلیکشن';
export const DIGIKHATA_PROTECTED_BUSINESS_NAME = 'Hisham test shop';

export const DIGIKHATA_EXPECTED_RECONCILIATION = {
  customersCount: 31,
  customerTotalDebit: 367300,
  customerTotalCredit: 100600,
  customerNetReceivable: 266700,
  settledCustomerNames: ['baseerat', 'نقد'],
  suppliersCount: 5,
  supplierNetPayable: 3300,
  payableSupplierName: 'Bilal MDR',
  settledSuppliersCount: 4,
} as const;

export interface DigiKhataImportCustomerRecord {
  sourceKey: string;
  customer: Customer;
  entries: LedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  netBalance: number;
}

export interface DigiKhataImportSupplierRecord {
  sourceKey: string;
  supplier: Supplier;
  entries: SupplierEntry[];
  totalPurchased: number;
  totalPaid: number;
  netPayable: number;
}

export interface ParsedDigiKhataImport {
  customers: DigiKhataImportCustomerRecord[];
  suppliers: DigiKhataImportSupplierRecord[];
  targetBusinessHint?: string;
  summary: {
    customersCount: number;
    settledCustomersCount: number;
    customerEntriesCount: number;
    customerTotalDebit: number;
    customerTotalCredit: number;
    customerNetReceivable: number;
    suppliersCount: number;
    settledSuppliersCount: number;
    supplierEntriesCount: number;
    supplierTotalPurchased: number;
    supplierTotalPaid: number;
    supplierNetPayable: number;
    hasBaseeratSettled: boolean;
    hasNaqdSettled: boolean;
    bilalMdrPayable: number | null;
    matchesExpectedTotals: boolean;
  };
}

export interface DigiKhataMergeResult {
  targetBusinessId: string;
  targetBusinessName: string;
  customersAdded: number;
  customersMatched: number;
  ledgerEntriesAdded: number;
  ledgerEntriesUpdated: number;
  ledgerEntriesSkipped: number;
  suppliersAdded: number;
  suppliersMatched: number;
  supplierEntriesAdded: number;
  supplierEntriesUpdated: number;
  supplierEntriesSkipped: number;
  verifiedCustomerCount: number;
  verifiedCustomerTotalDebit: number;
  verifiedCustomerTotalCredit: number;
  verifiedCustomerNetReceivable: number;
  verifiedSupplierCount: number;
  verifiedSupplierNetPayable: number;
}

/** Normalize business/party names for reliable Urdu & English matching without losing script characters. */
export function normalizePartyName(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return toAsciiDigits(raw)
    .normalize('NFC')
    .replace(/\u0640/g, '') // strip tatweel
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/\u0643/g, '\u06A9') // Arabic kaf -> Urdu kaf
    .replace(/\u064A/g, '\u06CC') // Arabic yeh -> Urdu yeh
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Deterministic compact hex hash for idempotent IDs across repeated imports. */
function stableHashHex(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asString(val: unknown): string | undefined {
  if (typeof val === 'string') {
    const t = val.trim();
    return t.length > 0 ? t : undefined;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return String(val);
  }
  return undefined;
}

function parseAmount(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val) : 0;
  }
  if (typeof val === 'string') {
    const ascii = toAsciiDigits(val).replace(/[,_\s]/g, '');
    const isNeg = ascii.startsWith('-') || /^\(.*\)$/.test(ascii);
    const cleaned = ascii.replace(/[^0-9.]/g, '');
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return 0;
    return Math.round(isNeg ? -parsed : parsed);
  }
  return 0;
}

function hasNumericField(obj: Record<string, unknown>, keys: string[]): boolean {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return true;
    }
  }
  return false;
}

function pickFirstNumber(obj: Record<string, unknown>, keys: string[]): number | undefined {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return parseAmount(obj[k]);
    }
  }
  return undefined;
}

function pickFirstString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const s = asString(obj[k]);
    if (s) return s;
  }
  return undefined;
}

function normalizeIsoTimestamp(raw: unknown, fallback: string): string {
  const s = asString(raw);
  if (!s) return fallback;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  return fallback;
}

function normalizePaymentMethod(raw: unknown): PaymentMethod | undefined {
  const s = (asString(raw) || '').toLowerCase();
  if (!s) return undefined;
  if (s === 'cash' || s === 'نقد') return 'cash';
  if (s === 'jazzcash' || s === 'jazz') return 'jazzcash';
  if (s === 'easypaisa' || s === 'easy') return 'easypaisa';
  if (s === 'bank' || s === 'online' || s === 'transfer') return 'bank';
  return undefined;
}

function normalizeItems(raw: unknown): EntryItem[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const items: EntryItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const rec = asRecord(raw[i]);
    if (!rec) continue;
    const name = pickFirstString(rec, ['name', 'item', 'title', 'description']) || '';
    const qty = Math.max(1, parseAmount(rec.qty ?? rec.quantity ?? 1) || 1);
    const totalRaw = pickFirstNumber(rec, ['total', 'amount', 'price']);
    const unitRaw = pickFirstNumber(rec, ['unitPrice', 'rate', 'unit_price']);
    const total = totalRaw !== undefined ? Math.max(0, totalRaw) : Math.max(0, (unitRaw || 0) * qty);
    const unitPrice = unitRaw !== undefined ? Math.max(0, unitRaw) : Math.round(total / qty);
    if (!name && total <= 0) continue;
    items.push({
      id: pickFirstString(rec, ['id']) || `it_dk_${stableHashHex(`${i}:${name}:${total}`)}`,
      name,
      qty,
      unitPrice,
      total,
    });
  }
  return items.length > 0 ? items : undefined;
}

function normalizeCustomerEntryType(rawType: unknown, fallbackSignAmount: number): LedgerEntryType {
  const s = (asString(rawType) || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (
    s === 'gave_cash' ||
    s === 'cash_sale' ||
    s === 'cash'
  ) {
    return 'gave_cash';
  }
  if (
    s === 'got' ||
    s === 'credit' ||
    s === 'cr' ||
    s === 'you_got' ||
    s === 'i_got' ||
    s === 'received' ||
    s === 'payment' ||
    s === 'paid' ||
    s === 'collection' ||
    s === 'in' ||
    s === 'advance' ||
    s === 'jama'
  ) {
    return 'got';
  }
  if (
    s === 'gave_installment' ||
    s === 'gave' ||
    s === 'debit' ||
    s === 'dr' ||
    s === 'you_gave' ||
    s === 'i_gave' ||
    s === 'sale' ||
    s === 'installment' ||
    s === 'bill' ||
    s === 'udhaar' ||
    s === 'opening' ||
    s === 'opening_debit' ||
    s === 'out' ||
    s === 'banam'
  ) {
    return 'gave_installment';
  }
  return fallbackSignAmount < 0 ? 'got' : 'gave_installment';
}

function normalizeSupplierEntryType(rawType: unknown, fallbackSignAmount: number): SupplierEntryType {
  const s = (asString(rawType) || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (
    s === 'payment' ||
    s === 'paid' ||
    s === 'pay' ||
    s === 'gave' ||
    s === 'you_gave' ||
    s === 'got' ||
    s === 'credit' ||
    s === 'cr' ||
    s === 'out'
  ) {
    return 'payment';
  }
  if (
    s === 'purchase' ||
    s === 'purchased' ||
    s === 'bill' ||
    s === 'bought' ||
    s === 'invoice' ||
    s === 'debit' ||
    s === 'dr' ||
    s === 'opening' ||
    s === 'opening_payable' ||
    s === 'in'
  ) {
    return 'purchase';
  }
  return fallbackSignAmount < 0 ? 'payment' : 'purchase';
}

function buildDeterministicCustomerEntryId(
  sourceKey: string,
  indexOrExternalId: string
): string {
  return `le_dk_${stableHashHex(`cust:${sourceKey}:${indexOrExternalId}`)}`;
}

function buildDeterministicSupplierEntryId(
  sourceKey: string,
  indexOrExternalId: string
): string {
  return `se_dk_${stableHashHex(`sup:${sourceKey}:${indexOrExternalId}`)}`;
}

/**
 * Resolves the target existing business for DigiKhata import.
 * Always prefers "ابو ہشام کلیکشن" if present; refuses to target "Hisham test shop".
 */
export function resolveDigiKhataTargetBusiness(
  businesses: Business[],
  activeBusinessId?: string | null,
  hintName?: string
): Business | null {
  const active = businesses.filter((b) => !b.deletedAt);
  if (active.length === 0) return null;

  const targetNorm = normalizePartyName(DIGIKHATA_TARGET_BUSINESS_NAME);
  const protectedNorm = normalizePartyName(DIGIKHATA_PROTECTED_BUSINESS_NAME);

  const exactPreferred = active.find((b) => normalizePartyName(b.name) === targetNorm);
  if (exactPreferred) return exactPreferred;

  if (hintName) {
    const hintNorm = normalizePartyName(hintName);
    if (hintNorm && hintNorm !== protectedNorm) {
      const matchedHint = active.find((b) => normalizePartyName(b.name) === hintNorm);
      if (matchedHint) return matchedHint;
    }
  }

  if (activeBusinessId) {
    const activeBiz = active.find((b) => b.id === activeBusinessId);
    if (activeBiz && normalizePartyName(activeBiz.name) !== protectedNorm) {
      return activeBiz;
    }
  }

  return active.find((b) => normalizePartyName(b.name) !== protectedNorm) || null;
}

/**
 * Parses a reconciled DigiKhata JSON document into normalized, idempotent
 * customer/supplier records and ledger/supplier entries without mutating IndexedDB.
 */
export function parseReconciledDigiKhataJson(rawText: string): ParsedDigiKhataImport {
  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Please check the file contents.');
  }

  const root = asRecord(parsedUnknown);
  if (!root) {
    throw new Error('Expected a JSON object containing customers and suppliers.');
  }

  const nestedData = asRecord(root.data) || asRecord(root.payload) || null;
  const container = nestedData || root;

  const targetBusinessHint =
    pickFirstString(root, ['targetBusiness', 'businessName', 'shopName', 'business']) ||
    (nestedData
      ? pickFirstString(nestedData, ['targetBusiness', 'businessName', 'shopName', 'business'])
      : undefined);

  const nowISO = new Date().toISOString();
  const todayISO = getLocalTodayISO();
  const defaultEntryDate = normalizeLocalDateISO(
    pickFirstString(root, ['asOfDate', 'reconciledDate', 'date', 'exportedAt']) ||
      (nestedData
        ? pickFirstString(nestedData, ['asOfDate', 'reconciledDate', 'date', 'exportedAt'])
        : undefined),
    todayISO
  );

  // Collect raw customers & suppliers arrays (supports separate arrays or combined `parties`)
  const rawCustomers: Record<string, unknown>[] = [];
  const rawSuppliers: Record<string, unknown>[] = [];

  const custArr = container.customers ?? root.customers;
  if (Array.isArray(custArr)) {
    for (const item of custArr) {
      const rec = asRecord(item);
      if (rec) rawCustomers.push(rec);
    }
  }

  const supArr = container.suppliers ?? container.vendors ?? root.suppliers ?? root.vendors;
  if (Array.isArray(supArr)) {
    for (const item of supArr) {
      const rec = asRecord(item);
      if (rec) rawSuppliers.push(rec);
    }
  }

  const partiesArr = container.parties ?? root.parties;
  if (Array.isArray(partiesArr)) {
    for (const item of partiesArr) {
      const rec = asRecord(item);
      if (!rec) continue;
      const role = (pickFirstString(rec, ['role', 'kind', 'type', 'partyType']) || '').toLowerCase();
      if (role.includes('sup') || role.includes('vendor')) {
        rawSuppliers.push(rec);
      } else {
        rawCustomers.push(rec);
      }
    }
  }

  if (rawCustomers.length === 0 && rawSuppliers.length === 0) {
    throw new Error('No customers or suppliers found in this JSON file.');
  }

  // Optional top-level ledger & supplier entry arrays
  const topLedgerEntriesRaw = Array.isArray(container.ledgerEntries)
    ? container.ledgerEntries
    : Array.isArray(container.customerEntries)
      ? container.customerEntries
      : Array.isArray(container.entries)
        ? container.entries
        : Array.isArray(container.transactions)
          ? container.transactions
          : Array.isArray(root.ledgerEntries)
            ? root.ledgerEntries
            : Array.isArray(root.customerEntries)
              ? root.customerEntries
              : [];

  const topSupplierEntriesRaw = Array.isArray(container.supplierEntries)
    ? container.supplierEntries
    : Array.isArray(container.vendorEntries)
      ? container.vendorEntries
      : Array.isArray(root.supplierEntries)
        ? root.supplierEntries
        : Array.isArray(root.vendorEntries)
          ? root.vendorEntries
          : [];

  const placeholderBizId = '__target_biz__';

  // Index top-level customer ledger entries by source id and normalized customer name
  const topCustEntriesById = new Map<string, Record<string, unknown>[]>();
  const topCustEntriesByName = new Map<string, Record<string, unknown>[]>();
  for (const item of topLedgerEntriesRaw) {
    const rec = asRecord(item);
    if (!rec) continue;
    const role = (pickFirstString(rec, ['partyType', 'entityType']) || '').toLowerCase();
    if (role === 'supplier' || role === 'vendor') continue;

    const cid = pickFirstString(rec, ['customerId', 'partyId', 'customer_id']);
    const cname = pickFirstString(rec, ['customerName', 'partyName', 'customer']);
    if (cid) {
      const list = topCustEntriesById.get(cid) || [];
      list.push(rec);
      topCustEntriesById.set(cid, list);
    } else if (cname) {
      const norm = normalizePartyName(cname);
      const list = topCustEntriesByName.get(norm) || [];
      list.push(rec);
      topCustEntriesByName.set(norm, list);
    }
  }

  const topSupEntriesById = new Map<string, Record<string, unknown>[]>();
  const topSupEntriesByName = new Map<string, Record<string, unknown>[]>();
  for (const item of topSupplierEntriesRaw) {
    const rec = asRecord(item);
    if (!rec) continue;
    const sid = pickFirstString(rec, ['supplierId', 'vendorId', 'partyId', 'supplier_id']);
    const sname = pickFirstString(rec, ['supplierName', 'vendorName', 'partyName', 'supplier']);
    if (sid) {
      const list = topSupEntriesById.get(sid) || [];
      list.push(rec);
      topSupEntriesById.set(sid, list);
    } else if (sname) {
      const norm = normalizePartyName(sname);
      const list = topSupEntriesByName.get(norm) || [];
      list.push(rec);
      topSupEntriesByName.set(norm, list);
    }
  }

  // Build normalized customer records
  const customers: DigiKhataImportCustomerRecord[] = [];
  const seenCustSourceKeys = new Set<string>();

  for (let i = 0; i < rawCustomers.length; i++) {
    const rec = rawCustomers[i];
    const name = pickFirstString(rec, ['name', 'customerName', 'partyName', 'title', 'fullName']);
    if (!name) continue;
    const normName = normalizePartyName(name);
    const rawId = pickFirstString(rec, ['id', 'customerId', 'externalId', 'digiKhataId']);
    let sourceKey = rawId || normName || `idx_${i}`;
    if (seenCustSourceKeys.has(sourceKey)) {
      sourceKey = `${sourceKey}_${i}`;
    }
    seenCustSourceKeys.add(sourceKey);

    const customerId =
      rawId && rawId.trim().length > 0
        ? rawId.trim()
        : `cust_dk_${stableHashHex(sourceKey)}`;
    const createdAt = normalizeIsoTimestamp(rec.createdAt, nowISO);
    const updatedAt = normalizeIsoTimestamp(rec.updatedAt, createdAt);
    const monthlyInstallmentRaw = pickFirstNumber(rec, [
      'monthlyInstallment',
      'monthlyAmount',
      'installmentAmount',
    ]);

    const customer: Customer = {
      id: customerId,
      businessId: placeholderBizId,
      name: name.trim(),
      phone: pickFirstString(rec, ['phone', 'mobile', 'phoneNumber', 'contact']) || '',
      whatsappPhone: pickFirstString(rec, ['whatsappPhone', 'whatsapp']),
      address: pickFirstString(rec, ['address', 'area', 'location', 'city']) || '',
      cnic: pickFirstString(rec, ['cnic', 'nic', 'idCard']) || '',
      guarantorName: pickFirstString(rec, ['guarantorName', 'guarantor']) || '',
      guarantorPhone: pickFirstString(rec, ['guarantorPhone']) || '',
      ...(monthlyInstallmentRaw && monthlyInstallmentRaw > 0
        ? { monthlyInstallment: monthlyInstallmentRaw }
        : {}),
      firstDueDate: pickFirstString(rec, ['firstDueDate']),
      nextDueDate: pickFirstString(rec, ['nextDueDate', 'dueDate']),
      createdAt,
      updatedAt,
      deletedAt: null,
    };

    // Gather explicit entries (embedded or referenced from top-level array)
    const embeddedRaw = Array.isArray(rec.entries)
      ? rec.entries
      : Array.isArray(rec.transactions)
        ? rec.transactions
        : Array.isArray(rec.ledgerEntries)
          ? rec.ledgerEntries
          : [];
    const referencedRaw = [
      ...(rawId ? topCustEntriesById.get(rawId) || [] : []),
      ...(topCustEntriesByName.get(normName) || []),
    ];

    const combinedRawEntries: Record<string, unknown>[] = [];
    for (const e of embeddedRaw) {
      const er = asRecord(e);
      if (er) combinedRawEntries.push(er);
    }
    for (const e of referencedRaw) {
      combinedRawEntries.push(e);
    }

    const entries: LedgerEntry[] = [];
    const usedEntryIds = new Set<string>();
    let sumDebit = 0;
    let sumCredit = 0;

    for (let j = 0; j < combinedRawEntries.length; j++) {
      const er = combinedRawEntries[j];
      const rawDebit = pickFirstNumber(er, ['debit', 'dr', 'gave', 'youGave', 'sale']);
      const rawCredit = pickFirstNumber(er, ['credit', 'cr', 'got', 'youGot', 'payment', 'paid']);
      const rawAmount = pickFirstNumber(er, ['amount', 'value', 'total']);

      let type: LedgerEntryType;
      let amount: number;
      if (rawAmount !== undefined && rawAmount !== 0) {
        type = normalizeCustomerEntryType(er.type ?? er.kind ?? er.entryType, rawAmount);
        amount = Math.abs(rawAmount);
      } else if (rawDebit && rawDebit > 0 && (!rawCredit || rawCredit === 0)) {
        type = 'gave_installment';
        amount = Math.abs(rawDebit);
      } else if (rawCredit && rawCredit > 0 && (!rawDebit || rawDebit === 0)) {
        type = 'got';
        amount = Math.abs(rawCredit);
      } else if (rawDebit && rawCredit) {
        // Dual debit+credit row: emit both deterministically
        const dId = buildDeterministicCustomerEntryId(sourceKey, `${j}:dr`);
        const cId = buildDeterministicCustomerEntryId(sourceKey, `${j}:cr`);
        const entryDate = normalizeLocalDateISO(
          pickFirstString(er, ['date', 'entryDate', 'txnDate']),
          defaultEntryDate
        );
        const eCreated = normalizeIsoTimestamp(er.createdAt, createdAt);
        const eUpdated = normalizeIsoTimestamp(er.updatedAt, eCreated);
        const note = pickFirstString(er, ['note', 'notes', 'description', 'details', 'memo']);
        entries.push({
          id: dId,
          businessId: placeholderBizId,
          customerId,
          type: 'gave_installment',
          amount: Math.abs(rawDebit),
          date: entryDate,
          note: note || 'DigiKhata debit entry',
          method: normalizePaymentMethod(er.method),
          createdAt: eCreated,
          updatedAt: eUpdated,
          deletedAt: null,
        });
        entries.push({
          id: cId,
          businessId: placeholderBizId,
          customerId,
          type: 'got',
          amount: Math.abs(rawCredit),
          date: entryDate,
          note: note || 'DigiKhata credit entry',
          method: normalizePaymentMethod(er.method),
          createdAt: eCreated,
          updatedAt: eUpdated,
          deletedAt: null,
        });
        sumDebit += Math.abs(rawDebit);
        sumCredit += Math.abs(rawCredit);
        continue;
      } else {
        continue;
      }

      const rawEntryId = pickFirstString(er, ['id', 'entryId', 'txnId']);
      let entryId =
        rawEntryId && rawEntryId.trim().length > 0
          ? rawEntryId.trim()
          : buildDeterministicCustomerEntryId(sourceKey, `${j}:${type}:${amount}`);
      if (usedEntryIds.has(entryId)) {
        entryId = buildDeterministicCustomerEntryId(sourceKey, `${entryId}_${j}`);
      }
      usedEntryIds.add(entryId);

      const entryDate = normalizeLocalDateISO(
        pickFirstString(er, ['date', 'entryDate', 'txnDate']),
        defaultEntryDate
      );
      const eCreated = normalizeIsoTimestamp(er.createdAt, createdAt);
      const eUpdated = normalizeIsoTimestamp(er.updatedAt, eCreated);
      const costPrice = pickFirstNumber(er, ['costPrice', 'cost']);
      const markupAmount = pickFirstNumber(er, ['markupAmount', 'markup']);
      const installmentMonths = pickFirstNumber(er, ['installmentMonths', 'months']);

      entries.push({
        id: entryId,
        businessId: placeholderBizId,
        customerId,
        type,
        amount,
        date: entryDate,
        note: pickFirstString(er, ['note', 'notes', 'description', 'details', 'memo']),
        items: normalizeItems(er.items),
        method: normalizePaymentMethod(er.method ?? er.paymentMethod),
        isAdvance: Boolean(er.isAdvance),
        receiptNo: pickFirstString(er, ['receiptNo', 'receipt']),
        ...(costPrice && costPrice > 0 ? { costPrice } : {}),
        ...(markupAmount && markupAmount > 0 ? { markupAmount } : {}),
        ...(installmentMonths && installmentMonths > 0 ? { installmentMonths } : {}),
        createdAt: eCreated,
        updatedAt: eUpdated,
        deletedAt: null,
      });

      if (type === 'gave_installment') sumDebit += amount;
      else if (type === 'got') sumCredit += amount;
    }

    // Read summary totals if supplied on the customer record
    const declaredDebit = pickFirstNumber(rec, [
      'total_debit',
      'totalDebit',
      'debit',
      'total_gave',
      'totalGave',
      'gave',
      'total_sale',
      'totalSale',
      'total_sales',
      'totalSales',
      'sales',
      'debit_total',
      'debitTotal',
    ]);
    const declaredCredit = pickFirstNumber(rec, [
      'total_credit',
      'totalCredit',
      'credit',
      'total_got',
      'totalGot',
      'got',
      'total_paid',
      'totalPaid',
      'total_received',
      'totalReceived',
      'received',
      'paid',
      'credit_total',
      'creditTotal',
    ]);
    const declaredBalanceKeys = [
      'net_balance',
      'netBalance',
      'balance',
      'net_receivable',
      'netReceivable',
      'receivable',
      'opening_balance',
      'openingBalance',
      'due',
    ];
    const declaredBalance = pickFirstNumber(rec, declaredBalanceKeys);

    const openingDate = normalizeLocalDateISO(
      pickFirstString(rec, ['opening_date', 'openingDate', 'last_date', 'lastDate', 'date']),
      defaultEntryDate
    );

    const hasNonZeroDebitOrCredit =
      (declaredDebit !== undefined && declaredDebit > 0) ||
      (declaredCredit !== undefined && declaredCredit > 0);
    const hasNonZeroDeclaredBalance =
      hasNumericField(rec, declaredBalanceKeys) &&
      declaredBalance !== undefined &&
      declaredBalance !== 0;

    if ((declaredDebit !== undefined || declaredCredit !== undefined) && (hasNonZeroDebitOrCredit || !hasNonZeroDeclaredBalance)) {
      const targetDebit = Math.max(0, declaredDebit ?? 0);
      const targetCredit = Math.max(0, declaredCredit ?? 0);

      if (targetDebit > sumDebit) {
        const diffDebit = targetDebit - sumDebit;
        entries.unshift({
          id: buildDeterministicCustomerEntryId(sourceKey, 'opening_debit'),
          businessId: placeholderBizId,
          customerId,
          type: 'gave_installment',
          amount: diffDebit,
          date: openingDate,
          note:
            entries.length === 0
              ? 'DigiKhata reconciled opening debit'
              : 'DigiKhata reconciliation debit adjustment',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumDebit += diffDebit;
      }

      if (targetCredit > sumCredit) {
        const diffCredit = targetCredit - sumCredit;
        entries.push({
          id: buildDeterministicCustomerEntryId(sourceKey, 'opening_credit'),
          businessId: placeholderBizId,
          customerId,
          type: 'got',
          amount: diffCredit,
          date: openingDate,
          note:
            entries.filter((e) => e.type === 'got').length === 0
              ? 'DigiKhata reconciled opening credit'
              : 'DigiKhata reconciliation credit adjustment',
          method: 'cash',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumCredit += diffCredit;
      }
    } else if (entries.length === 0 && hasNonZeroDeclaredBalance && declaredBalance !== undefined) {
      if (declaredBalance > 0) {
        entries.push({
          id: buildDeterministicCustomerEntryId(sourceKey, 'opening_balance_dr'),
          businessId: placeholderBizId,
          customerId,
          type: 'gave_installment',
          amount: declaredBalance,
          date: openingDate,
          note: 'DigiKhata reconciled opening balance',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumDebit += declaredBalance;
      } else {
        const absBal = Math.abs(declaredBalance);
        entries.push({
          id: buildDeterministicCustomerEntryId(sourceKey, 'opening_balance_cr'),
          businessId: placeholderBizId,
          customerId,
          type: 'got',
          amount: absBal,
          date: openingDate,
          note: 'DigiKhata reconciled opening credit balance',
          method: 'cash',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumCredit += absBal;
      }
    }

    customers.push({
      sourceKey,
      customer,
      entries,
      totalDebit: sumDebit,
      totalCredit: sumCredit,
      netBalance: sumDebit - sumCredit,
    });
  }

  // Build normalized supplier records
  const suppliers: DigiKhataImportSupplierRecord[] = [];
  const seenSupSourceKeys = new Set<string>();

  for (let i = 0; i < rawSuppliers.length; i++) {
    const rec = rawSuppliers[i];
    const name = pickFirstString(rec, ['name', 'supplierName', 'vendorName', 'partyName', 'title']);
    if (!name) continue;
    const normName = normalizePartyName(name);
    const rawId = pickFirstString(rec, ['id', 'supplierId', 'vendorId', 'externalId', 'digiKhataId']);
    let sourceKey = rawId || normName || `idx_${i}`;
    if (seenSupSourceKeys.has(sourceKey)) {
      sourceKey = `${sourceKey}_${i}`;
    }
    seenSupSourceKeys.add(sourceKey);

    const supplierId =
      rawId && rawId.trim().length > 0
        ? rawId.trim()
        : `sup_dk_${stableHashHex(sourceKey)}`;
    const createdAt = normalizeIsoTimestamp(rec.createdAt, nowISO);
    const updatedAt = normalizeIsoTimestamp(rec.updatedAt, createdAt);

    const supplier: Supplier = {
      id: supplierId,
      businessId: placeholderBizId,
      name: name.trim(),
      phone: pickFirstString(rec, ['phone', 'mobile', 'phoneNumber', 'contact']) || '',
      address: pickFirstString(rec, ['address', 'area', 'location', 'city']) || '',
      notes: pickFirstString(rec, ['notes', 'note', 'memo']),
      createdAt,
      updatedAt,
      deletedAt: null,
    };

    const embeddedRaw = Array.isArray(rec.entries)
      ? rec.entries
      : Array.isArray(rec.transactions)
        ? rec.transactions
        : Array.isArray(rec.supplierEntries)
          ? rec.supplierEntries
          : [];
    const referencedRaw = [
      ...(rawId ? topSupEntriesById.get(rawId) || [] : []),
      ...(topSupEntriesByName.get(normName) || []),
    ];

    const combinedRawEntries: Record<string, unknown>[] = [];
    for (const e of embeddedRaw) {
      const er = asRecord(e);
      if (er) combinedRawEntries.push(er);
    }
    for (const e of referencedRaw) {
      combinedRawEntries.push(e);
    }

    const entries: SupplierEntry[] = [];
    const usedEntryIds = new Set<string>();
    let sumPurchased = 0;
    let sumPaid = 0;

    for (let j = 0; j < combinedRawEntries.length; j++) {
      const er = combinedRawEntries[j];
      const rawPurchase = pickFirstNumber(er, ['purchase', 'bill', 'debit', 'dr', 'bought']);
      const rawPayment = pickFirstNumber(er, ['payment', 'paid', 'credit', 'cr']);
      const rawAmount = pickFirstNumber(er, ['amount', 'value', 'total']);

      let type: SupplierEntryType;
      let amount: number;
      if (rawAmount !== undefined && rawAmount !== 0) {
        type = normalizeSupplierEntryType(er.type ?? er.kind ?? er.entryType, rawAmount);
        amount = Math.abs(rawAmount);
      } else if (rawPurchase && rawPurchase > 0 && (!rawPayment || rawPayment === 0)) {
        type = 'purchase';
        amount = Math.abs(rawPurchase);
      } else if (rawPayment && rawPayment > 0 && (!rawPurchase || rawPurchase === 0)) {
        type = 'payment';
        amount = Math.abs(rawPayment);
      } else if (rawPurchase && rawPayment) {
        const entryDate = normalizeLocalDateISO(
          pickFirstString(er, ['date', 'entryDate', 'txnDate']),
          defaultEntryDate
        );
        const eCreated = normalizeIsoTimestamp(er.createdAt, createdAt);
        const eUpdated = normalizeIsoTimestamp(er.updatedAt, eCreated);
        const note = pickFirstString(er, ['note', 'notes', 'description', 'details', 'memo']);
        entries.push({
          id: buildDeterministicSupplierEntryId(sourceKey, `${j}:purchase`),
          businessId: placeholderBizId,
          supplierId,
          type: 'purchase',
          amount: Math.abs(rawPurchase),
          date: entryDate,
          note: note || 'DigiKhata purchase entry',
          method: normalizePaymentMethod(er.method),
          createdAt: eCreated,
          updatedAt: eUpdated,
          deletedAt: null,
        });
        entries.push({
          id: buildDeterministicSupplierEntryId(sourceKey, `${j}:payment`),
          businessId: placeholderBizId,
          supplierId,
          type: 'payment',
          amount: Math.abs(rawPayment),
          date: entryDate,
          note: note || 'DigiKhata payment entry',
          method: normalizePaymentMethod(er.method),
          createdAt: eCreated,
          updatedAt: eUpdated,
          deletedAt: null,
        });
        sumPurchased += Math.abs(rawPurchase);
        sumPaid += Math.abs(rawPayment);
        continue;
      } else {
        continue;
      }

      const rawEntryId = pickFirstString(er, ['id', 'entryId', 'txnId']);
      let entryId =
        rawEntryId && rawEntryId.trim().length > 0
          ? rawEntryId.trim()
          : buildDeterministicSupplierEntryId(sourceKey, `${j}:${type}:${amount}`);
      if (usedEntryIds.has(entryId)) {
        entryId = buildDeterministicSupplierEntryId(sourceKey, `${entryId}_${j}`);
      }
      usedEntryIds.add(entryId);

      const entryDate = normalizeLocalDateISO(
        pickFirstString(er, ['date', 'entryDate', 'txnDate']),
        defaultEntryDate
      );
      const eCreated = normalizeIsoTimestamp(er.createdAt, createdAt);
      const eUpdated = normalizeIsoTimestamp(er.updatedAt, eCreated);

      entries.push({
        id: entryId,
        businessId: placeholderBizId,
        supplierId,
        type,
        amount,
        date: entryDate,
        note: pickFirstString(er, ['note', 'notes', 'description', 'details', 'memo']),
        items: normalizeItems(er.items),
        method: normalizePaymentMethod(er.method ?? er.paymentMethod),
        createdAt: eCreated,
        updatedAt: eUpdated,
        deletedAt: null,
      });

      if (type === 'purchase') sumPurchased += amount;
      else sumPaid += amount;
    }

    const declaredPurchased = pickFirstNumber(rec, [
      'total_purchased',
      'totalPurchased',
      'total_purchase',
      'totalPurchase',
      'total_purchases',
      'totalPurchases',
      'purchases',
      'purchase',
      'total_bill',
      'totalBill',
      'total_debit',
      'totalDebit',
      'debit',
    ]);
    const declaredPaid = pickFirstNumber(rec, [
      'total_paid',
      'totalPaid',
      'total_payment',
      'totalPayment',
      'total_payments',
      'totalPayments',
      'payments',
      'payment',
      'paid',
      'total_credit',
      'totalCredit',
      'credit',
    ]);
    const declaredPayableKeys = [
      'net_balance',
      'netBalance',
      'balance',
      'net_payable',
      'netPayable',
      'payable',
      'opening_balance',
      'openingBalance',
      'due',
    ];
    const declaredPayable = pickFirstNumber(rec, declaredPayableKeys);

    const openingDate = normalizeLocalDateISO(
      pickFirstString(rec, ['opening_date', 'openingDate', 'last_date', 'lastDate', 'date']),
      defaultEntryDate
    );

    const hasNonZeroPurchasedOrPaid =
      (declaredPurchased !== undefined && declaredPurchased > 0) ||
      (declaredPaid !== undefined && declaredPaid > 0);
    const hasNonZeroDeclaredPayable =
      hasNumericField(rec, declaredPayableKeys) &&
      declaredPayable !== undefined &&
      declaredPayable !== 0;

    if ((declaredPurchased !== undefined || declaredPaid !== undefined) && (hasNonZeroPurchasedOrPaid || !hasNonZeroDeclaredPayable)) {
      const targetPurchased = Math.max(0, declaredPurchased ?? 0);
      const targetPaid = Math.max(0, declaredPaid ?? 0);

      if (targetPurchased > sumPurchased) {
        const diff = targetPurchased - sumPurchased;
        entries.unshift({
          id: buildDeterministicSupplierEntryId(sourceKey, 'opening_purchase'),
          businessId: placeholderBizId,
          supplierId,
          type: 'purchase',
          amount: diff,
          date: openingDate,
          note:
            entries.length === 0
              ? 'DigiKhata reconciled opening payable'
              : 'DigiKhata reconciliation purchase adjustment',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumPurchased += diff;
      }

      if (targetPaid > sumPaid) {
        const diff = targetPaid - sumPaid;
        entries.push({
          id: buildDeterministicSupplierEntryId(sourceKey, 'opening_payment'),
          businessId: placeholderBizId,
          supplierId,
          type: 'payment',
          amount: diff,
          date: openingDate,
          note:
            entries.filter((e) => e.type === 'payment').length === 0
              ? 'DigiKhata reconciled opening payment'
              : 'DigiKhata reconciliation payment adjustment',
          method: 'cash',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumPaid += diff;
      }
    } else if (entries.length === 0 && hasNonZeroDeclaredPayable && declaredPayable !== undefined) {
      if (declaredPayable > 0) {
        entries.push({
          id: buildDeterministicSupplierEntryId(sourceKey, 'opening_payable'),
          businessId: placeholderBizId,
          supplierId,
          type: 'purchase',
          amount: declaredPayable,
          date: openingDate,
          note: 'DigiKhata reconciled opening payable',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumPurchased += declaredPayable;
      } else {
        const absVal = Math.abs(declaredPayable);
        entries.push({
          id: buildDeterministicSupplierEntryId(sourceKey, 'opening_advance'),
          businessId: placeholderBizId,
          supplierId,
          type: 'payment',
          amount: absVal,
          date: openingDate,
          note: 'DigiKhata reconciled opening advance',
          method: 'cash',
          createdAt,
          updatedAt,
          deletedAt: null,
        });
        sumPaid += absVal;
      }
    }

    suppliers.push({
      sourceKey,
      supplier,
      entries,
      totalPurchased: sumPurchased,
      totalPaid: sumPaid,
      netPayable: sumPurchased - sumPaid,
    });
  }

  // Compute summary metrics across all parsed records
  let customerTotalDebit = 0;
  let customerTotalCredit = 0;
  let customerNetReceivable = 0;
  let settledCustomersCount = 0;
  let customerEntriesCount = 0;
  let hasBaseeratSettled = false;
  let hasNaqdSettled = false;

  for (const c of customers) {
    customerTotalDebit += c.totalDebit;
    customerTotalCredit += c.totalCredit;
    if (c.netBalance > 0) customerNetReceivable += c.netBalance;
    if (c.netBalance === 0) settledCustomersCount += 1;
    customerEntriesCount += c.entries.length;
    const norm = normalizePartyName(c.customer.name);
    if (norm === 'baseerat' && c.netBalance === 0) hasBaseeratSettled = true;
    if (norm === normalizePartyName('نقد') && c.netBalance === 0) hasNaqdSettled = true;
  }

  let supplierTotalPurchased = 0;
  let supplierTotalPaid = 0;
  let supplierNetPayable = 0;
  let settledSuppliersCount = 0;
  let supplierEntriesCount = 0;
  let bilalMdrPayable: number | null = null;

  for (const s of suppliers) {
    supplierTotalPurchased += s.totalPurchased;
    supplierTotalPaid += s.totalPaid;
    if (s.netPayable > 0) supplierNetPayable += s.netPayable;
    if (s.netPayable === 0) settledSuppliersCount += 1;
    supplierEntriesCount += s.entries.length;
    if (normalizePartyName(s.supplier.name) === normalizePartyName('Bilal MDR')) {
      bilalMdrPayable = s.netPayable;
    }
  }

  const exp = DIGIKHATA_EXPECTED_RECONCILIATION;
  const matchesExpectedTotals =
    customers.length === exp.customersCount &&
    customerTotalDebit === exp.customerTotalDebit &&
    customerTotalCredit === exp.customerTotalCredit &&
    customerNetReceivable === exp.customerNetReceivable &&
    suppliers.length === exp.suppliersCount &&
    supplierNetPayable === exp.supplierNetPayable &&
    settledSuppliersCount === exp.settledSuppliersCount;

  return {
    customers,
    suppliers,
    targetBusinessHint,
    summary: {
      customersCount: customers.length,
      settledCustomersCount,
      customerEntriesCount,
      customerTotalDebit,
      customerTotalCredit,
      customerNetReceivable,
      suppliersCount: suppliers.length,
      settledSuppliersCount,
      supplierEntriesCount,
      supplierTotalPurchased,
      supplierTotalPaid,
      supplierNetPayable,
      hasBaseeratSettled,
      hasNaqdSettled,
      bilalMdrPayable,
      matchesExpectedTotals,
    },
  };
}
