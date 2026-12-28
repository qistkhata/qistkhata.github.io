import {
  type DigiKhataPdfCustomerEligibility,
  buildDigiKhataPdfRowEntryId,
} from '../db/indexedDb';
import {
  type ParsedDigiKhataPdf,
  normalizeForCustomerMatch,
} from './digiKhataPdfParser';

export interface BatchCustomerOption {
  id: string;
  name: string;
  phone?: string;
  currentBalance: number;
  importMode?: DigiKhataPdfCustomerEligibility;
}

export const MATCH_NONE = '__none__';
export const MATCH_NEW = '__new__';
export const MATCH_NEEDS_CHECK = '__needs_check__';
export const MATCH_SKIP = '__skip__';

export type BatchItemStatus =
  | 'ready_new'
  | 'ready_match'
  | 'skip_already'
  | 'skip_blocked'
  | 'skip_manual'
  | 'needs_check'
  | 'error';

export type BatchNeedsCheckReason =
  | 'duplicate_in_selection'
  | 'same_name_diff_phone'
  | 'multiple_matches'
  | 'balance_mismatch'
  | 'missing_name'
  | 'choose_target';

export interface BatchAutoPlanItem {
  defaultTarget: string;
  status: BatchItemStatus;
  reason?: BatchNeedsCheckReason;
}

export function normalizePhoneForMatch(phone: string | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length >= 10) return digits.slice(-10);
  return digits.length >= 5 ? digits : '';
}

export function findDuplicateCustomersForNew<T extends BatchCustomerOption>(
  name: string,
  phone: string,
  customers: T[]
): T[] {
  const normName = normalizeForCustomerMatch(name);
  const normPhone = normalizePhoneForMatch(phone);
  if (!normName && !normPhone) return [];
  return customers.filter((c) => {
    const nameMatch =
      Boolean(normName) && normalizeForCustomerMatch(c.name) === normName;
    const cPhone = normalizePhoneForMatch(c.phone);
    const phoneMatch = Boolean(normPhone) && Boolean(cPhone) && cPhone === normPhone;
    return nameMatch || phoneMatch;
  });
}

export function isPdfAlreadyImportedForCustomer(
  res: ParsedDigiKhataPdf,
  customerId: string,
  livePdfEntryIds: Set<string>
): boolean {
  if (res.rows.length === 0 || livePdfEntryIds.size === 0) return false;
  return res.rows.every((row) => {
    const isDebit = row.youGave > 0 || (row.youGot <= 0 && row.byBalance === 'debit');
    const amount = isDebit ? row.youGave || row.amount : row.youGot || row.amount;
    const entryId = buildDigiKhataPdfRowEntryId(customerId, row.rowNumber, row.date, amount);
    return livePdfEntryIds.has(entryId);
  });
}

/**
 * Computes default targets for a batch of parsed DigiKhata PDFs:
 * - Broken / non-importable PDF -> 'error' (never saved)
 * - Two or more valid files sharing the same phone or name -> 'needs_check'
 * - No customer in this business with matching name or phone -> 'ready_new'
 * - Multiple matching customers -> 'needs_check'
 * - Same name but different phone -> 'needs_check'
 * - Already imported for the matched customer -> 'skip_already'
 * - Matched customer already has other entries -> 'skip_blocked'
 * - Opening-only match with balance mismatch -> 'needs_check'
 * - Single clear allowed match -> 'ready_match'
 */
export function computeDefaultBatchPlan<T extends BatchCustomerOption>(
  results: ParsedDigiKhataPdf[],
  existingCustomers: T[],
  livePdfEntryIds: Set<string>
): BatchAutoPlanItem[] {
  const nameCounts = new Map<string, number>();
  const phoneCounts = new Map<string, number>();

  for (const res of results) {
    if (!res.importable) continue;
    const n = normalizeForCustomerMatch(res.customerName);
    const p = normalizePhoneForMatch(res.phone ?? undefined);
    if (n) nameCounts.set(n, (nameCounts.get(n) ?? 0) + 1);
    if (p) phoneCounts.set(p, (phoneCounts.get(p) ?? 0) + 1);
  }

  return results.map((res) => {
    if (!res.importable) {
      return { defaultTarget: MATCH_SKIP, status: 'error' };
    }

    const normName = normalizeForCustomerMatch(res.customerName);
    const normPhone = normalizePhoneForMatch(res.phone ?? undefined);

    const hasSelectionCollision =
      (Boolean(normName) && (nameCounts.get(normName) ?? 0) > 1) ||
      (Boolean(normPhone) && (phoneCounts.get(normPhone) ?? 0) > 1);

    if (hasSelectionCollision) {
      return {
        defaultTarget: MATCH_NEEDS_CHECK,
        status: 'needs_check',
        reason: 'duplicate_in_selection',
      };
    }

    const matchedIds = new Set<string>();
    const allMatches: T[] = [];
    for (const c of existingCustomers) {
      const cName = normalizeForCustomerMatch(c.name);
      const cPhone = normalizePhoneForMatch(c.phone);
      const nameHit = Boolean(normName) && Boolean(cName) && cName === normName;
      const phoneHit = Boolean(normPhone) && Boolean(cPhone) && cPhone === normPhone;
      if ((nameHit || phoneHit) && !matchedIds.has(c.id)) {
        matchedIds.add(c.id);
        allMatches.push(c);
      }
    }

    if (allMatches.length === 0) {
      if (!res.customerName.trim()) {
        return {
          defaultTarget: MATCH_NEEDS_CHECK,
          status: 'needs_check',
          reason: 'missing_name',
        };
      }
      return { defaultTarget: MATCH_NEW, status: 'ready_new' };
    }

    if (allMatches.length > 1) {
      return {
        defaultTarget: MATCH_NEEDS_CHECK,
        status: 'needs_check',
        reason: 'multiple_matches',
      };
    }

    const match = allMatches[0];
    const matchNormName = normalizeForCustomerMatch(match.name);
    const matchNormPhone = normalizePhoneForMatch(match.phone);

    // Same name, both have phone numbers, and they differ -> Needs check
    if (
      normName &&
      matchNormName === normName &&
      normPhone &&
      matchNormPhone &&
      normPhone !== matchNormPhone
    ) {
      return {
        defaultTarget: MATCH_NEEDS_CHECK,
        status: 'needs_check',
        reason: 'same_name_diff_phone',
      };
    }

    if (isPdfAlreadyImportedForCustomer(res, match.id, livePdfEntryIds)) {
      return { defaultTarget: match.id, status: 'skip_already' };
    }

    if (match.importMode === 'blocked') {
      return { defaultTarget: match.id, status: 'skip_blocked' };
    }

    const isOpeningOnly =
      match.importMode === 'opening_only' || match.importMode === undefined;
    if (isOpeningOnly && res.finalSignedBalance !== match.currentBalance) {
      return {
        defaultTarget: match.id,
        status: 'needs_check',
        reason: 'balance_mismatch',
      };
    }

    return { defaultTarget: match.id, status: 'ready_match' };
  });
}

export function resolveEffectiveBatchStatus<T extends BatchCustomerOption>(
  res: ParsedDigiKhataPdf,
  selectedTarget: string,
  autoItem: BatchAutoPlanItem | undefined,
  userOverrode: boolean,
  existingCustomers: T[],
  livePdfEntryIds: Set<string>
): { status: BatchItemStatus; reason?: BatchNeedsCheckReason; customer?: T } {
  if (!res.importable) {
    return { status: 'error' };
  }
  if (selectedTarget === MATCH_SKIP) {
    return { status: 'skip_manual' };
  }
  if (selectedTarget === MATCH_NEEDS_CHECK || selectedTarget === MATCH_NONE) {
    return {
      status: 'needs_check',
      reason: userOverrode ? 'choose_target' : (autoItem?.reason ?? 'choose_target'),
    };
  }
  if (selectedTarget === MATCH_NEW) {
    if (!res.customerName.trim()) {
      return { status: 'needs_check', reason: 'missing_name' };
    }
    return { status: 'ready_new' };
  }
  const customer = existingCustomers.find((c) => c.id === selectedTarget);
  if (!customer) {
    return { status: 'needs_check', reason: 'choose_target' };
  }
  if (isPdfAlreadyImportedForCustomer(res, customer.id, livePdfEntryIds)) {
    return { status: 'skip_already', customer };
  }
  if (customer.importMode === 'blocked') {
    return { status: 'skip_blocked', customer };
  }
  const isOpeningOnly =
    customer.importMode === 'opening_only' || customer.importMode === undefined;
  if (isOpeningOnly && res.finalSignedBalance !== customer.currentBalance) {
    return { status: 'needs_check', reason: 'balance_mismatch', customer };
  }
  return { status: 'ready_match', customer };
}
