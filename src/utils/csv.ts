import {
  WALLET_SYS_CAT_BIZ_COLLECTION,
  WALLET_SYS_CAT_BIZ_PAYMENT,
  filterActiveRecords,
  migrateLegacyV1Data,
} from '../db/indexedDb';
import { getTranslations } from '../i18n/translations';
import { getLocalTodayISO, normalizeLocalDateISO } from './localDate';
import type {
  AppDataSnapshot,
  Business,
  Customer,
  EntryItem,
  InstallmentStatus,
  Language,
  LedgerEntry,
  LedgerEntryType,
  LegacyInstallment,
  LegacyPayment,
  LegacySale,
  PaymentMethod,
  StockItem,
  Supplier,
  SupplierEntry,
  SupplierEntryType,
  WalletAccount,
  WalletAccountType,
  WalletCategory,
  WalletCategoryKind,
  WalletEntry,
  WalletEntryKind,
  WalletEntrySource,
  WalletLinkedType,
} from '../types/models';
import {
  type ShareOrDownloadOutcome,
  canShareFile,
  shareOrDownloadFile,
  triggerBrowserDownload,
} from './shareFile';

const CSV_HEADERS = [
  'record_type',
  'id',
  'business_id',
  'customer_id',
  'linked_entry_id',
  'name_or_note',
  'phone_or_method',
  'address_or_detail',
  'cnic_or_receipt',
  'guarantor_name',
  'guarantor_phone',
  'amount_1',
  'amount_2',
  'amount_3',
  'monthly_plan',
  'date_1',
  'date_2',
  'entry_type_or_flag',
  'created_at',
  'whatsapp_phone',
  'cost_price',
  'markup_amount',
  'items_json',
  'saved_plan_monthly',
  'saved_plan_first_due',
  'saved_plan_set_at',
  'restored_at',
  'shop_type',
] as const;

const RESTORED_AT_COL = 26;
const SHOP_TYPE_COL = 27;

function escapeCsvCell(value: unknown): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function rowToLine(
  cells: Array<string | number | boolean | undefined | null>,
  restoredAt?: string | null
): string {
  if (restoredAt) {
    const padded = [...cells];
    while (padded.length < RESTORED_AT_COL) padded.push('');
    padded[RESTORED_AT_COL] = restoredAt;
    return padded.map(escapeCsvCell).join(',');
  }
  return cells.map(escapeCsvCell).join(',');
}

/**
 * Generates an Excel-ready UTF-8 BOM CSV containing ALL businesses,
 * customers, and ledger entries. Can be opened in Excel AND re-imported cleanly.
 */
export function exportSnapshotToCsv(snapshot: AppDataSnapshot): string {
  const lines: string[] = [CSV_HEADERS.join(',')];

  for (const b of filterActiveRecords(snapshot.businesses)) {
    lines.push(
      rowToLine([
        'BUSINESS',
        b.id,
        b.id,
        '',
        '',
        b.name,
        b.phone,
        b.address || '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        b.createdAt,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        b.restoredAt || '',
        b.shopType || '',
      ])
    );
  }

  for (const c of filterActiveRecords(snapshot.customers)) {
    lines.push(
      rowToLine([
        'CUSTOMER',
        c.id,
        c.businessId,
        c.id,
        '',
        c.name,
        c.phone,
        c.address,
        c.cnic,
        c.guarantorName,
        c.guarantorPhone,
        '',
        '',
        '',
        c.monthlyInstallment || '',
        c.nextDueDate || '',
        '',
        '',
        c.createdAt,
        c.whatsappPhone ?? '',
        '',
        '',
        '',
        c.savedPlanMonthly || '',
        c.savedPlanFirstDueDate || '',
        c.savedPlanSetAt || '',
        c.restoredAt || '',
      ])
    );
  }

  for (const e of filterActiveRecords(snapshot.ledgerEntries)) {
    lines.push(
      rowToLine([
        'LEDGER',
        e.id,
        e.businessId,
        e.customerId,
        e.linkedEntryId || '',
        e.note || '',
        e.method || '',
        '',
        e.receiptNo || '',
        '',
        '',
        e.amount,
        e.previousBalance ?? '',
        e.advanceAmount ?? '',
        e.monthlyInstallmentSnapshot ?? '',
        e.date,
        '',
        e.isAdvance ? `${e.type}:advance` : e.type,
        e.createdAt,
        '',
        e.costPrice ?? '',
        e.markupAmount ?? '',
        e.items && e.items.length > 0 ? JSON.stringify(e.items) : '',
      ], e.restoredAt)
    );
  }

  for (const s of filterActiveRecords(snapshot.suppliers || [])) {
    lines.push(
      rowToLine([
        'SUPPLIER',
        s.id,
        s.businessId,
        s.id,
        '',
        s.name,
        s.phone,
        s.address,
        s.notes || '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        s.createdAt,
        '',
        '',
        '',
      ], s.restoredAt)
    );
  }

  for (const se of filterActiveRecords(snapshot.supplierEntries || [])) {
    lines.push(
      rowToLine([
        'SUPPLIER_ENTRY',
        se.id,
        se.businessId,
        se.supplierId,
        '',
        se.note || '',
        se.method || '',
        '',
        '',
        '',
        '',
        se.amount,
        '',
        '',
        '',
        se.date,
        '',
        se.type,
        se.createdAt,
        '',
        '',
        '',
        se.items && se.items.length > 0 ? JSON.stringify(se.items) : '',
      ], se.restoredAt)
    );
  }

  const stockItems = filterActiveRecords(snapshot.stockItems || []);
  if (stockItems.length > 0) {
    lines.push(rowToLine(['STOCK_SECTION', 'ITEMS']));
    for (const st of stockItems) {
      lines.push(
        rowToLine([
          'STOCK_ITEM',
          st.id,
          st.businessId,
          '',
          '',
          st.name,
          st.company || '',
          st.category || '',
          st.unit || '',
          st.size || '',
          '',
          st.openingQty !== undefined ? st.openingQty : '',
          st.purchasePrice !== undefined ? st.purchasePrice : '',
          st.salePrice !== undefined ? st.salePrice : '',
          st.lowStockLimit !== undefined ? st.lowStockLimit : '',
          '',
          '',
          '',
          st.createdAt,
        ], st.restoredAt)
      );
    }
  }

  const walletAccounts = filterActiveRecords(snapshot.walletAccounts || []);
  const walletCategories = filterActiveRecords(snapshot.walletCategories || []);
  const walletEntries = filterActiveRecords(snapshot.walletEntries || []);

  if (walletAccounts.length > 0) {
    lines.push(rowToLine(['WALLET_SECTION', 'ACCOUNTS']));
    for (const wa of walletAccounts) {
      lines.push(
        rowToLine([
          'WALLET_ACCOUNT',
          wa.id,
          '',
          '',
          '',
          wa.name,
          '',
          '',
          '',
          '',
          '',
          wa.openingBalance,
          '',
          '',
          '',
          '',
          '',
          wa.type,
          wa.createdAt,
          '',
          '',
          '',
          '',
        ], wa.restoredAt)
      );
    }
  }

  if (walletCategories.length > 0) {
    lines.push(rowToLine(['WALLET_SECTION', 'CATEGORIES']));
    for (const wc of walletCategories) {
      lines.push(
        rowToLine([
          'WALLET_CATEGORY',
          wc.id,
          '',
          '',
          '',
          wc.name,
          '',
          wc.isSystem ? 'system' : wc.isDefault ? 'default' : 'custom',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          wc.kind,
          '',
          '',
          '',
          '',
          '',
        ], wc.restoredAt)
      );
    }
  }

  if (walletEntries.length > 0) {
    lines.push(rowToLine(['WALLET_SECTION', 'ENTRIES']));
    for (const we of walletEntries) {
      lines.push(
        rowToLine([
          'WALLET_ENTRY',
          we.id,
          we.accountId,
          we.toAccountId || '',
          we.categoryId || '',
          we.note || '',
          we.linkedType || '',
          we.source || 'manual',
          we.linkedId || '',
          we.businessId || '',
          '',
          we.amount,
          '',
          '',
          '',
          we.date,
          '',
          we.kind,
          we.createdAt,
          '',
          '',
          '',
          '',
        ], we.restoredAt)
      );
    }
  }

  // Prepend UTF-8 BOM so Microsoft Excel renders Urdu script properly
  return '\uFEFF' + lines.join('\r\n');
}

export function downloadCsvFile(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBrowserDownload(blob, filename);
}

/**
 * Returns true ONLY on touch devices (pointer: coarse) where Web Share API
 * supports sharing a CSV File — never on desktop browsers.
 */
export function canShareCsvOnTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  if (!window.matchMedia('(pointer: coarse)').matches) {
    return false;
  }
  if (typeof File !== 'function') return false;
  try {
    const probe = new File(['\uFEFFa,b'], 'probe.csv', { type: 'text/csv' });
    return canShareFile(probe);
  } catch {
    return false;
  }
}

export async function shareCsvFile(
  csvContent: string,
  filename: string,
  title?: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof File !== 'function') return 'unsupported';
  try {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const file = new File([blob], filename, { type: 'text/csv' });
    if (!canShareFile(file)) return 'unsupported';
    await navigator.share({
      title: title || filename,
      files: [file],
    });
    return 'shared';
  } catch (err) {
    const domErr = err as DOMException | undefined;
    if (domErr?.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export async function shareOrDownloadCsvFile(
  csvContent: string,
  filename: string,
  title?: string
): Promise<ShareOrDownloadOutcome> {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  return shareOrDownloadFile({
    blob,
    filename,
    mimeType: 'text/csv',
    title: title || filename,
  });
}

function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export interface ParsedCsvBackup {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems?: StockItem[];
  hasStockItems?: boolean;
  walletAccounts: WalletAccount[];
  walletCategories: WalletCategory[];
  walletEntries: WalletEntry[];
}

/**
 * Parses both v2 (BUSINESS / CUSTOMER / LEDGER) and legacy v1
 * (CUSTOMER / SALE / INSTALLMENT / PAYMENT) CSV backups seamlessly.
 */
export function parseCsvBackup(
  csvText: string,
  lang: Language = 'ur',
  fallbackShopName?: string
): ParsedCsvBackup {
  const errText = getTranslations(lang).csvErrors;
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error(errText.emptyFile);
  }

  const header = rows[0].map((h) => h.trim());
  if (header[0] !== 'record_type' || header[1] !== 'id') {
    throw new Error(errText.invalidFile);
  }

  const isV2 = header[2] === 'business_id';
  const nowISO = new Date().toISOString();
  const todayLocal = getLocalTodayISO();

  if (isV2) {
    const businesses: Business[] = [];
    const customers: Customer[] = [];
    const ledgerEntries: LedgerEntry[] = [];
    const suppliers: Supplier[] = [];
    const supplierEntries: SupplierEntry[] = [];
    const stockItems: StockItem[] = [];
    let hasStockItems = false;
    const walletAccounts: WalletAccount[] = [];
    const walletCategories: WalletCategory[] = [];
    const walletEntries: WalletEntry[] = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const type = (r[0] || '').trim().toUpperCase();
      if (type === 'WALLET_SECTION') continue;
      if (type === 'STOCK_SECTION') {
        hasStockItems = true;
        continue;
      }
      const id = (r[1] || '').trim();
      if (!id) continue;
      const restoredAt = (r[RESTORED_AT_COL] || '').trim() || undefined;

      if (type === 'BUSINESS') {
        const rawShopType = (r[SHOP_TYPE_COL] || '').trim();
        const shopType =
          rawShopType === 'cash_simple' || rawShopType === 'installment'
            ? rawShopType
            : undefined;
        businesses.push({
          id,
          name: r[5] || fallbackShopName || 'قسط کھاتہ',
          phone: r[6] || '',
          address: r[7] || '',
          ...(shopType ? { shopType } : {}),
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      } else if (type === 'CUSTOMER') {
        const monthly = Number(r[14] || 0);
        const savedPlanMonthly = Number(r[23] || 0);
        const savedPlanFirstDueDate = r[24]
          ? normalizeLocalDateISO(r[24], '') || undefined
          : undefined;
        const savedPlanSetAt = (r[25] || '').trim() || undefined;
        customers.push({
          id,
          businessId: r[2] || '',
          name: r[5] || '',
          phone: r[6] || '',
          address: r[7] || '',
          cnic: r[8] || '',
          guarantorName: r[9] || '',
          guarantorPhone: r[10] || '',
          monthlyInstallment: monthly > 0 ? Math.round(monthly) : undefined,
          nextDueDate: r[15] ? normalizeLocalDateISO(r[15], '') || undefined : undefined,
          savedPlanMonthly:
            savedPlanMonthly > 0 ? Math.round(savedPlanMonthly) : undefined,
          savedPlanFirstDueDate,
          savedPlanSetAt,
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
          whatsappPhone: r[19] || undefined,
        });
      } else if (type === 'LEDGER') {
        const rawFlag = (r[17] || '').trim();
        const isAdvance = rawFlag.endsWith(':advance');
        const baseType = rawFlag.replace(':advance', '') as LedgerEntryType;
        const entryType: LedgerEntryType =
          baseType === 'gave_cash' || baseType === 'got' || baseType === 'gave_installment'
            ? baseType
            : 'got';
        const m = r[6];
        const method: PaymentMethod | undefined =
          m === 'cash' || m === 'jazzcash' || m === 'easypaisa' || m === 'bank'
            ? m
            : undefined;
        let parsedItems: EntryItem[] | undefined;
        if (r[22] && r[22].trim()) {
          try {
            const arr = JSON.parse(r[22]);
            if (Array.isArray(arr) && arr.length > 0) parsedItems = arr;
          } catch {
            // Ignore malformed legacy column
          }
        }
        ledgerEntries.push({
          id,
          businessId: r[2] || '',
          customerId: r[3] || '',
          linkedEntryId: r[4] || undefined,
          note: r[5] || undefined,
          items: parsedItems,
          method,
          receiptNo: r[8] || undefined,
          amount: Math.max(0, Math.round(Number(r[11] || 0))),
          previousBalance: r[12] !== '' && r[12] !== undefined ? Number(r[12]) : undefined,
          advanceAmount: r[13] !== '' && r[13] !== undefined ? Number(r[13]) : undefined,
          monthlyInstallmentSnapshot:
            r[14] !== '' && r[14] !== undefined ? Number(r[14]) : undefined,
          date: normalizeLocalDateISO(r[15], todayLocal),
          type: entryType,
          isAdvance: isAdvance || undefined,
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
          costPrice: r[20] !== '' && r[20] !== undefined ? Number(r[20]) : undefined,
          markupAmount: r[21] !== '' && r[21] !== undefined ? Number(r[21]) : undefined,
        });
      } else if (type === 'SUPPLIER') {
        suppliers.push({
          id,
          businessId: r[2] || '',
          name: r[5] || '',
          phone: r[6] || '',
          address: r[7] || '',
          notes: r[8] || undefined,
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      } else if (type === 'SUPPLIER_ENTRY') {
        const rawType = (r[17] || '').trim();
        const entryType: SupplierEntryType = rawType === 'payment' ? 'payment' : 'purchase';
        const m = r[6];
        const method: PaymentMethod | undefined =
          m === 'cash' || m === 'jazzcash' || m === 'easypaisa' || m === 'bank'
            ? m
            : undefined;
        let parsedItems: EntryItem[] | undefined;
        if (r[22] && r[22].trim()) {
          try {
            const arr = JSON.parse(r[22]);
            if (Array.isArray(arr) && arr.length > 0) parsedItems = arr;
          } catch {
            // Ignore malformed legacy column
          }
        }
        supplierEntries.push({
          id,
          businessId: r[2] || '',
          supplierId: r[3] || '',
          type: entryType,
          amount: Math.max(0, Math.round(Number(r[11] || 0))),
          date: normalizeLocalDateISO(r[15], todayLocal),
          note: r[5] || undefined,
          items: parsedItems,
          method,
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      } else if (type === 'WALLET_ACCOUNT') {
        const rawAccType = (r[17] || '').trim();
        const accType: WalletAccountType =
          rawAccType === 'cash' ||
          rawAccType === 'bank' ||
          rawAccType === 'mobile' ||
          rawAccType === 'other'
            ? rawAccType
            : 'other';
        walletAccounts.push({
          id,
          name: r[5] || 'Cash in hand',
          type: accType,
          openingBalance: Number.isFinite(Number(r[11])) ? Math.round(Number(r[11])) : 0,
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      } else if (type === 'WALLET_CATEGORY') {
        const rawKind = (r[17] || '').trim();
        const kind: WalletCategoryKind = rawKind === 'in' ? 'in' : 'out';
        const flag = (r[7] || '').trim().toLowerCase();
        const isSystem =
          flag === 'system' ||
          id === WALLET_SYS_CAT_BIZ_COLLECTION ||
          id === WALLET_SYS_CAT_BIZ_PAYMENT;
        walletCategories.push({
          id,
          kind,
          name: r[5] || 'Other',
          isDefault: isSystem || flag === 'default',
          isSystem: isSystem || undefined,
          updatedAt: nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      } else if (type === 'WALLET_ENTRY') {
        const rawKind = (r[17] || '').trim();
        const kind: WalletEntryKind =
          rawKind === 'in' || rawKind === 'out' || rawKind === 'transfer' ? rawKind : 'out';
        const rawSource = (r[7] || '').trim().toLowerCase();
        const source: WalletEntrySource = rawSource === 'business' ? 'business' : 'manual';
        const rawLinkedType = (r[6] || '').trim();
        const linkedType: WalletLinkedType | undefined =
          rawLinkedType === 'ledgerEntry' ||
          rawLinkedType === 'purchase' ||
          rawLinkedType === 'supplierPayment'
            ? rawLinkedType
            : undefined;
        walletEntries.push({
          id,
          kind,
          accountId: r[2] || '',
          toAccountId: r[3] || undefined,
          categoryId: r[4] || undefined,
          note: r[5] || undefined,
          source,
          linkedType,
          linkedId: r[8] ? r[8].trim() : undefined,
          businessId: r[9] ? r[9].trim() : undefined,
          amount: Math.max(0, Math.round(Number(r[11] || 0))),
          date: normalizeLocalDateISO(r[15], todayLocal),
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      } else if (type === 'STOCK_ITEM') {
        hasStockItems = true;
        const openingQty =
          r[11] !== '' && r[11] !== undefined && !Number.isNaN(Number(r[11]))
            ? Number(r[11])
            : undefined;
        const purchasePrice =
          r[12] !== '' && r[12] !== undefined && !Number.isNaN(Number(r[12]))
            ? Number(r[12])
            : undefined;
        const salePrice =
          r[13] !== '' && r[13] !== undefined && !Number.isNaN(Number(r[13]))
            ? Number(r[13])
            : undefined;
        const lowStockLimit =
          r[14] !== '' && r[14] !== undefined && !Number.isNaN(Number(r[14]))
            ? Number(r[14])
            : 5;

        stockItems.push({
          id,
          businessId: r[2] || '',
          name: r[5] || '',
          company: r[6] || undefined,
          category: r[7] || undefined,
          unit: r[8] || undefined,
          size: r[9] || undefined,
          openingQty,
          purchasePrice,
          salePrice,
          lowStockLimit,
          createdAt: r[18] || nowISO,
          updatedAt: r[18] || nowISO,
          deletedAt: null,
          ...(restoredAt ? { restoredAt } : {}),
        });
      }
    }

    // Ensure at least one business exists if CSV had only customers/entries
    if (businesses.length === 0) {
      businesses.push({
        id: 'biz_csv_1',
        name: fallbackShopName || getTranslations(lang).appDefaultName,
        phone: '',
        createdAt: nowISO,
        updatedAt: nowISO,
        deletedAt: null,
      });
    }
    const defaultBizId = businesses[0].id;
    const normalizedCustomers = customers.map((c) => ({
      ...c,
      businessId: c.businessId || defaultBizId,
    }));
    const normalizedEntries = ledgerEntries.map((e) => ({
      ...e,
      businessId: e.businessId || defaultBizId,
    }));
    const normalizedSuppliers = suppliers.map((s) => ({
      ...s,
      businessId: s.businessId || defaultBizId,
    }));
    const normalizedSupplierEntries = supplierEntries.map((se) => ({
      ...se,
      businessId: se.businessId || defaultBizId,
    }));
    const normalizedStockItems = stockItems.map((st) => ({
      ...st,
      businessId: st.businessId || defaultBizId,
    }));

    return {
      businesses,
      customers: normalizedCustomers,
      ledgerEntries: normalizedEntries,
      suppliers: normalizedSuppliers,
      supplierEntries: normalizedSupplierEntries,
      stockItems: normalizedStockItems,
      hasStockItems,
      walletAccounts,
      walletCategories,
      walletEntries,
    };
  }

  // Legacy v1 CSV format -> automatically migrate to v2 multi-business ledger
  const rawCustomers: Array<Omit<Customer, 'businessId'>> = [];
  const sales: LegacySale[] = [];
  const installments: LegacyInstallment[] = [];
  const payments: LegacyPayment[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const type = (r[0] || '').trim().toUpperCase();
    const id = (r[1] || '').trim();
    if (!id) continue;

    if (type === 'CUSTOMER') {
      const phone = r[6] || '';
      const hasWhatsappCol = r.length > 19;
      rawCustomers.push({
        id,
        name: r[5] || '',
        phone,
        whatsappPhone: hasWhatsappCol ? r[19] || '' : phone,
        address: r[7] || '',
        cnic: r[8] || '',
        guarantorName: r[9] || '',
        guarantorPhone: r[10] || '',
        createdAt: r[18] || nowISO,
        updatedAt: r[18] || nowISO,
        deletedAt: null,
      });
    } else if (type === 'SALE') {
      const cashPrice = Number(r[11] || 0);
      const installmentPrice = Number(r[12] || 0);
      const advanceAmount = Number(r[13] || 0);
      const months = Math.max(1, Number(r[14] || 1));
      sales.push({
        id,
        customerId: r[2] || '',
        itemName: r[5] || '',
        notes: r[7] || '',
        cashPrice,
        installmentPrice,
        advanceAmount,
        months,
        monthlyAmount: Math.floor(Math.max(0, installmentPrice - advanceAmount) / months),
        startDate: r[15] || '',
        firstDueDate: r[16] || '',
        status: r[17] === 'completed' ? 'completed' : 'active',
        createdAt: r[18] || nowISO,
      });
    } else if (type === 'INSTALLMENT') {
      const statusRaw = r[17];
      const status: InstallmentStatus =
        statusRaw === 'paid' || statusRaw === 'partial' ? statusRaw : 'pending';
      installments.push({
        id,
        customerId: r[2] || '',
        saleId: r[3] || '',
        amountDue: Number(r[11] || 0),
        amountPaid: Number(r[12] || 0),
        installmentNo: Number(r[14] || 1),
        dueDate: r[15] || '',
        paidAt: r[16] || undefined,
        status,
      });
    } else if (type === 'PAYMENT') {
      const m = r[6];
      const method: PaymentMethod =
        m === 'jazzcash' || m === 'easypaisa' || m === 'bank' ? m : 'cash';
      payments.push({
        id,
        customerId: r[2] || '',
        saleId: r[3] || '',
        installmentId: r[4] || undefined,
        method,
        note: r[7] || '',
        receiptNo: r[8] || '',
        amount: Number(r[11] || 0),
        date: r[15] || '',
        isAdvance: r[17] === 'advance',
        createdAt: r[18] || nowISO,
      });
    }
  }

  const migrated = migrateLegacyV1Data({
    rawCustomers,
    sales,
    installments,
    payments,
    shopName: fallbackShopName || getTranslations(lang).appDefaultName,
  });

  return {
    businesses: migrated.businesses,
    customers: migrated.customers,
    ledgerEntries: migrated.ledgerEntries,
    suppliers: [],
    supplierEntries: [],
    stockItems: [],
    hasStockItems: false,
    walletAccounts: [],
    walletCategories: [],
    walletEntries: [],
  };
}
