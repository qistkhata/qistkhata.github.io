import type {
  Business,
  Customer,
  EntryItem,
  Language,
  LedgerEntry,
} from '../types/models';
import {
  buildCashCustomerRecord,
  getCashCustomerId,
  getCustomerDisplayName,
  isCashCustomerId,
} from './cashCustomer';
import {
  type BillSummaryParams,
  computeCustomerLedger,
  formatReceiptNo,
  generateId,
  normalizeDecimal,
} from './formatters';
import { getLocalTodayISO, isValidAppDateISO } from './localDate';

export type SimpleCashBillErrorKey =
  | 'errAmountRequired'
  | 'invalidDateRange'
  | 'errReceivedNegative'
  | 'errReceivedExceedsBill'
  | 'errCustomerRequiredForCredit';

export type SimpleCashPaymentMode = 'full' | 'partial' | 'unpaid';

export function classifySimpleCashPayment(
  billAmount: number,
  receivedAmount: number
): SimpleCashPaymentMode {
  const bill = Math.max(0, normalizeDecimal(billAmount));
  const received = Math.max(0, normalizeDecimal(receivedAmount));
  if (bill > 0 && received >= bill) return 'full';
  if (received > 0) return 'partial';
  return 'unpaid';
}

export interface BuildSimpleCashBillInput {
  business: Business;
  lang: Language;
  customers: Customer[];
  selectedCustomer: Customer | null;
  ledgerEntries: LedgerEntry[];
  billAmount: number;
  receivedAmount: number;
  costAmount?: number;
  date: string;
  note?: string;
  items?: EntryItem[];
  nextReceiptSeq: number;
  deviceId?: string;
  walletAccountId?: string | null;
  nowMs?: number;
  todayISO?: string;
}

export type BuildSimpleCashBillResult =
  | {
      ok: false;
      errorKey: SimpleCashBillErrorKey;
      focusField?: 'bill' | 'received' | 'date' | 'customer';
    }
  | {
      ok: true;
      paymentMode: SimpleCashPaymentMode;
      entries: LedgerEntry[];
      updatedCustomer: Customer;
      createdCashCustomer: boolean;
      receiptCountDelta: number;
      walletAccountId: string | null;
      billSummary: BillSummaryParams;
      unpaidAmount: number;
      receivedAmount: number;
      billAmount: number;
    };

/**
 * Pure builder for Simple Cash Shop bills.
 * Reuses existing Cash (`gave_cash`), Udhaar (`gave_installment` with `isUdhaar: true`),
 * and linked advance payment (`got` with `isAdvance: true` + `linkedEntryId`) records
 * so Wallet links, profit FIFO, statements, and sync merge work identically to Installment mode.
 */
export function buildSimpleCashBillTransaction(
  input: BuildSimpleCashBillInput
): BuildSimpleCashBillResult {
  const finalBill = normalizeDecimal(input.billAmount);
  if (!Number.isFinite(finalBill) || finalBill <= 0) {
    return { ok: false, errorKey: 'errAmountRequired', focusField: 'bill' };
  }

  const effectiveDate = (input.date || '').trim();
  if (!isValidAppDateISO(effectiveDate)) {
    return { ok: false, errorKey: 'invalidDateRange', focusField: 'date' };
  }

  const finalReceived = normalizeDecimal(input.receivedAmount);
  if (!Number.isFinite(finalReceived) || finalReceived < 0) {
    return { ok: false, errorKey: 'errReceivedNegative', focusField: 'received' };
  }
  if (finalReceived > finalBill) {
    return {
      ok: false,
      errorKey: 'errReceivedExceedsBill',
      focusField: 'received',
    };
  }

  const unpaid = Math.max(0, normalizeDecimal(finalBill - finalReceived));
  const selectedRealCustomer =
    input.selectedCustomer && !isCashCustomerId(input.selectedCustomer.id)
      ? input.selectedCustomer
      : null;

  if (unpaid > 0 && !selectedRealCustomer) {
    return {
      ok: false,
      errorKey: 'errCustomerRequiredForCredit',
      focusField: 'customer',
    };
  }

  const finalCost =
    input.costAmount && Number.isFinite(input.costAmount) && input.costAmount > 0
      ? normalizeDecimal(input.costAmount)
      : 0;
  const finalMarkup =
    finalCost > 0 ? normalizeDecimal(finalBill - finalCost) : undefined;
  const savedItems =
    input.items && input.items.length > 0 ? input.items : undefined;
  const cleanNote = input.note?.trim() || undefined;
  const nowMs = input.nowMs ?? Date.now();
  const nowISO = new Date(nowMs).toISOString();
  const todayISO = input.todayISO || getLocalTodayISO();

  const cashCustId = getCashCustomerId(input.business.id);
  const existingCashCustomer = input.customers.find(
    (c) => c.id === cashCustId && !c.deletedAt
  );
  const createdCashCustomer =
    !selectedRealCustomer && !existingCashCustomer;

  const targetCustomer: Customer = selectedRealCustomer
    ? {
        ...selectedRealCustomer,
        updatedAt: selectedRealCustomer.updatedAt,
        deletedAt: selectedRealCustomer.deletedAt ?? null,
      }
    : existingCashCustomer
      ? {
          ...existingCashCustomer,
          updatedAt: existingCashCustomer.updatedAt,
          deletedAt: existingCashCustomer.deletedAt ?? null,
        }
      : buildCashCustomerRecord(input.business.id);

  const ledgerSummary = computeCustomerLedger(
    targetCustomer,
    input.ledgerEntries,
    todayISO
  );
  const currentBalance = isCashCustomerId(targetCustomer.id)
    ? 0
    : ledgerSummary.balance;
  const existingSalesCount = ledgerSummary.salesCount;
  const displayCustomerName = getCustomerDisplayName(targetCustomer, input.lang);

  // Case 1: Fully paid -> existing Cash sale (gave_cash)
  if (unpaid === 0) {
    const cashEntry: LedgerEntry = {
      id: generateId('le'),
      businessId: input.business.id,
      customerId: targetCustomer.id,
      type: 'gave_cash',
      amount: finalBill,
      costPrice: finalCost > 0 ? finalCost : undefined,
      markupAmount: finalMarkup,
      date: effectiveDate,
      method: 'cash',
      note: cleanNote,
      items: savedItems,
      previousBalance: currentBalance,
      createdAt: nowISO,
      updatedAt: nowISO,
      deletedAt: null,
    };

    const billSummary: BillSummaryParams = {
      customerName: displayCustomerName,
      customerPhone: targetCustomer.phone,
      itemNote: cleanNote,
      items: savedItems,
      date: effectiveDate,
      isCashSale: true,
      previousBalance: currentBalance,
      thisSale: finalBill,
      paymentReceived: finalBill,
      totalDueNow: currentBalance,
      showPreviousBalanceBreakdown:
        !isCashCustomerId(targetCustomer.id) &&
        (currentBalance !== 0 || existingSalesCount > 0),
      shopName: input.business.name,
      shopPhone: input.business.phone,
      shopAddress: input.business.address,
    };

    return {
      ok: true,
      paymentMode: 'full',
      entries: [cashEntry],
      updatedCustomer: targetCustomer,
      createdCashCustomer,
      receiptCountDelta: 0,
      walletAccountId: input.walletAccountId ?? null,
      billSummary,
      unpaidAmount: 0,
      receivedAmount: finalBill,
      billAmount: finalBill,
    };
  }

  // Case 2: Zero paid -> existing Udhaar sale (gave_installment with isUdhaar: true)
  const saleId = generateId('le');
  const udhaarEntry: LedgerEntry = {
    id: saleId,
    businessId: input.business.id,
    customerId: targetCustomer.id,
    type: 'gave_installment',
    isUdhaar: true,
    amount: finalBill,
    costPrice: finalCost > 0 ? finalCost : undefined,
    markupAmount: finalMarkup,
    date: effectiveDate,
    note: cleanNote,
    items: savedItems,
    previousBalance: currentBalance,
    advanceAmount: finalReceived > 0 ? finalReceived : undefined,
    createdAt: nowISO,
    updatedAt: nowISO,
    deletedAt: null,
  };

  if (finalReceived === 0) {
    const billSummary: BillSummaryParams = {
      customerName: displayCustomerName,
      customerPhone: targetCustomer.phone,
      itemNote: cleanNote,
      items: savedItems,
      date: effectiveDate,
      isSale: true,
      previousBalance: currentBalance,
      thisSale: finalBill,
      totalDueNow: currentBalance + finalBill,
      showPreviousBalanceBreakdown:
        currentBalance !== 0 || existingSalesCount > 0,
      shopName: input.business.name,
      shopPhone: input.business.phone,
      shopAddress: input.business.address,
    };

    return {
      ok: true,
      paymentMode: 'unpaid',
      entries: [udhaarEntry],
      updatedCustomer: targetCustomer,
      createdCashCustomer: false,
      receiptCountDelta: 0,
      walletAccountId: null,
      billSummary,
      unpaidAmount: finalBill,
      receivedAmount: 0,
      billAmount: finalBill,
    };
  }

  // Case 3: Partial payment -> Udhaar sale + linked advance 'got' entry
  const receiptNo = formatReceiptNo(input.nextReceiptSeq, effectiveDate, input.deviceId);
  const advISO = new Date(nowMs + 500).toISOString();
  const advEntry: LedgerEntry = {
    id: generateId('le_adv'),
    businessId: input.business.id,
    customerId: targetCustomer.id,
    type: 'got',
    amount: finalReceived,
    date: effectiveDate,
    method: 'cash',
    isAdvance: true,
    linkedEntryId: saleId,
    receiptNo,
    note: cleanNote,
    createdAt: advISO,
    updatedAt: advISO,
    deletedAt: null,
  };

  const billSummary: BillSummaryParams = {
    customerName: displayCustomerName,
    customerPhone: targetCustomer.phone,
    itemNote: cleanNote,
    items: savedItems,
    date: effectiveDate,
    receiptNo,
    isSale: true,
    previousBalance: currentBalance,
    thisSale: finalBill,
    paymentReceived: finalReceived,
    totalDueNow: currentBalance + unpaid,
    showPreviousBalanceBreakdown:
      currentBalance !== 0 || existingSalesCount > 0,
    shopName: input.business.name,
    shopPhone: input.business.phone,
    shopAddress: input.business.address,
  };

  return {
    ok: true,
    paymentMode: 'partial',
    entries: [udhaarEntry, advEntry],
    updatedCustomer: targetCustomer,
    createdCashCustomer: false,
    receiptCountDelta: 1,
    walletAccountId: input.walletAccountId ?? null,
    billSummary,
    unpaidAmount: unpaid,
    receivedAmount: finalReceived,
    billAmount: finalBill,
  };
}
