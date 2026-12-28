import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FlaskConical,
  MinusCircle,
  RefreshCw,
  RotateCcw,
  Save,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  type DigiKhataPdfCustomerEligibility,
  type DigiKhataPdfImportUndoRecord,
  type SaveDigiKhataPdfImportResult,
  createFakeDigiKhataTestCustomer,
  getDigiKhataPdfImportUndo,
  getLiveDigiKhataPdfEntryIds,
  saveDigiKhataPdfBatchUndo,
  saveDigiKhataPdfImport,
  undoLastDigiKhataPdfImport,
} from '../db/indexedDb';
import { getLanguageDir } from '../i18n/translations';
import type { Language } from '../types/models';
import {
  type ParsedDigiKhataPdf,
  formatSignedBalance,
  parseDigiKhataStatementPdf,
} from '../utils/digiKhataPdfParser';
import {
  type BatchAutoPlanItem,
  type BatchItemStatus,
  type BatchNeedsCheckReason,
  MATCH_NEEDS_CHECK,
  MATCH_NEW,
  MATCH_NONE,
  MATCH_SKIP,
  computeDefaultBatchPlan,
  findDuplicateCustomersForNew,
  resolveEffectiveBatchStatus,
} from '../utils/digiKhataPdfBatch';
import { BACK_PRIORITY, useBackHandler } from '../utils/backNavigation';

export interface ExistingCustomerOption {
  id: string;
  name: string;
  phone?: string;
  currentBalance: number;
  importMode?: DigiKhataPdfCustomerEligibility;
}

interface DigiKhataPdfPreviewScreenProps {
  lang: Language;
  open: boolean;
  activeBusinessId: string | null;
  activeBusinessName: string | null;
  existingCustomers: ExistingCustomerOption[];
  lockedCustomer?: ExistingCustomerOption | null;
  singleFileOnly?: boolean;
  onDataChanged?: () => Promise<void>;
  onClose: () => void;
}

const LABELS: Record<
  Language,
  {
    title: string;
    subtitle: string;
    pickBtn: string;
    parsing: string;
    emptyHint: string;
    offlineBadge: string;
    editableNameLabel: string;
    matchLabel: string;
    matchNone: string;
    matchNew: string;
    phoneLabel: string;
    importableYes: string;
    importableNo: string;
    saveBtn: string;
    saving: string;
    alreadyImported: string;
    savedSummaryHeading: string;
    undoBtn: string;
    undoing: string;
    undoSuccess: (
      name: string,
      restored: number,
      removed: number,
      removedCustomer: boolean,
      removedCustomersCount: number,
      batchCount: number
    ) => string;
    summaryDetail: (rec: DigiKhataPdfImportUndoRecord) => string;
    targetBusinessLabel: string;
    noBusinessSelected: string;
    confirmTitle: string;
    confirmBody: (
      businessName: string,
      customerName: string,
      fileName: string,
      rowsCount: number,
      finalBalance: string,
      mode: 'new_customer' | 'empty_customer' | 'replace_opening'
    ) => string;
    duplicateWarning: (names: string) => string;
    confirmBtn: string;
    cancelBtn: string;
    errorNoCustomerSelected: string;
    errorInvalidCustomerName: string;
    errorBusinessMismatch: string;
    errorNoOpening: string;
    errorOtherEntries: (count: number) => string;
    errorBlockedHint: string;
    errorBalanceMismatch: (pdfBal: string, liveBal: string) => string;
    errorCustomerNotFound: string;
    errorSaveFailed: string;
    errorSaveFailedDetail: (detail: string) => string;
    refreshWarningSuffix: string;
    emptyTargetHint: string;
    newCustomerHint: string;
    pickSingleBtn: string;
    emptySingleHint: string;
    lockedCustomerLabel: string;
    alreadyImportedHint: string;
    bulkListHeading: (count: number) => string;
    bulkColName: string;
    bulkColPhone: string;
    bulkColEntries: string;
    bulkColBalance: string;
    bulkColStatus: string;
    bulkTargetLabel: string;
    bulkSkipOption: string;
    bulkNeedsCheckOption: string;
    bulkSaveAllBtn: (count: number) => string;
    bulkSavingProgress: (done: number, total: number) => string;
    bulkStatusLabels: Record<BatchItemStatus, string>;
    bulkReasonLabels: Record<BatchNeedsCheckReason, string>;
    bulkSavedBadge: string;
    bulkFailedBadge: string;
    bulkConfirmTitle: string;
    bulkConfirmSummary: (
      newCount: number,
      matchedCount: number,
      skippedCount: number,
      totalBalance: string
    ) => string;
    bulkNeedsCheckNote: (count: number) => string;
    bulkReportHeading: string;
    bulkReportSummary: (
      newSaved: number,
      matchedSaved: number,
      skipped: number,
      failed: number,
      totalBalance: string
    ) => string;
    bulkDetailsBtn: string;
    bulkHideDetailsBtn: string;
    createTestBtn: string;
    creatingTest: string;
    testCreatedMsg: string;
    testUpdatedMsg: string;
    entriesLabel: string;
    totalGaveLabel: string;
    totalGotLabel: string;
    finalBalanceLabel: string;
    openingSummaryLabel: string;
    netSummaryLabel: string;
    debitSummaryLabel: string;
    creditSummaryLabel: string;
    notFound: string;
    notApplicable: string;
    dateRangeLabel: string;
    checksHeading: string;
    showRows: string;
    hideRows: string;
    showRawLines: string;
    hideRawLines: string;
    rawSummaryHeading: string;
    rawAllHeading: string;
    colNo: string;
    colDate: string;
    colDetails: string;
    colGave: string;
    colGot: string;
    colBalance: string;
    noRowsFound: string;
    mismatchHint: string;
    appBalanceCheckLabel: string;
    appBalancePdfPrefix: string;
    appBalanceCurrentPrefix: string;
    checkLabels: Record<string, string>;
    closeAria: string;
  }
> = {
  ur: {
    title: 'DigiKhata PDF سے درآمد',
    subtitle: 'تمام جانچ اور محفوظ کاری اسی فون پر آف لائن ہوتی ہے — کوئی سرور استعمال نہیں ہوتا۔',
    pickBtn: 'PDF فائلیں منتخب کریں',
    parsing: 'PDF پڑھی جا رہی ہے...',
    emptyHint: 'چیک اور محفوظ کرنے کے لیے ایک یا زیادہ DigiKhata گاہک اسٹیٹمنٹ PDF فائلیں منتخب کریں۔',
    offlineBadge: 'آف لائن مقامی جانچ · یکجائی IndexedDB ٹرانزیکشن',
    editableNameLabel: 'گاہک کا نام (ترمیم کریں)',
    matchLabel: 'موجودہ گاہک سے ملائیں',
    matchNone: 'کوئی میچ نہیں',
    matchNew: 'نیا گاہک بنائیں',
    phoneLabel: 'فون نمبر',
    importableYes: 'درآمد کے قابل: ہاں',
    importableNo: 'درآمد کے قابل: نہیں',
    saveBtn: 'Save import',
    saving: 'محفوظ ہو رہا ہے...',
    alreadyImported: 'Already imported',
    savedSummaryHeading: 'آخری محفوظ شدہ PDF درآمد',
    undoBtn: 'Undo last import',
    undoing: 'واپس ہو رہا ہے...',
    undoSuccess: (name, restored, removed, removedCustomer, removedCustomersCount, batchCount) =>
      batchCount > 1
        ? `بیچ واپس ہو گیا (${batchCount} گاہک): ${removed} درآمد شدہ قطاریں ہٹا دی گئیں${removedCustomersCount > 0 ? `، ${removedCustomersCount} نئے گاہک ہٹائے گئے` : ''}${restored > 0 ? `، اور ${restored} پرانی ابتدائی انٹریاں بحال ہوئیں` : ''}۔`
        : removedCustomer
          ? `${name}: ${removed} درآمد شدہ قطاریں ہٹا دی گئیں اور نیا گاہک بھی ہٹا دیا گیا۔`
          : restored > 0
            ? `${name}: ${removed} درآمد شدہ قطاریں ہٹا دی گئیں اور ${restored} پرانی ابتدائی انٹریاں بحال ہو گئیں۔`
            : `${name}: ${removed} درآمد شدہ قطاریں ہٹا دی گئیں۔`,
    summaryDetail: (rec) =>
      rec.batchItems && rec.batchItems.length > 1
        ? `${rec.batchItems.length} گاہک (بیچ) · ${rec.rowsCount} قطاریں شامل · دیا Rs ${rec.totalDebit.toLocaleString('en-US')} · ملا Rs ${rec.totalCredit.toLocaleString('en-US')} · کل بقایا ${formatSignedBalance(rec.finalBalance)}`
        : rec.mode === 'new_customer'
          ? `${rec.customerName} (نیا گاہک) · ${rec.rowsCount} قطاریں شامل · دیا Rs ${rec.totalDebit.toLocaleString('en-US')} · ملا Rs ${rec.totalCredit.toLocaleString('en-US')} · آخری بقایا ${formatSignedBalance(rec.finalBalance)}`
          : rec.mode === 'empty_customer'
            ? `${rec.customerName} · ${rec.rowsCount} قطاریں شامل · دیا Rs ${rec.totalDebit.toLocaleString('en-US')} · ملا Rs ${rec.totalCredit.toLocaleString('en-US')} · آخری بقایا ${formatSignedBalance(rec.finalBalance)}`
            : `${rec.customerName} · ${rec.rowsCount} قطاریں (${rec.rowsAdded} نئی، ${rec.rowsRevived} بحال) · ${rec.openingCount} ابتدائی انٹریاں تبدیل · دیا Rs ${rec.totalDebit.toLocaleString('en-US')} · ملا Rs ${rec.totalCredit.toLocaleString('en-US')} · آخری بقایا ${formatSignedBalance(rec.finalBalance)}`,
    targetBusinessLabel: 'ہدف کاروبار',
    noBusinessSelected: 'کوئی کاروبار منتخب نہیں ہے',
    confirmTitle: 'PDF درآمد محفوظ کریں؟',
    confirmBody: (businessName, customerName, fileName, rowsCount, finalBalance, mode) =>
      mode === 'new_customer'
        ? `ہدف کاروبار: ${businessName}\nنیا گاہک: ${customerName}\nفائل: ${fileName} (${rowsCount} قطاریں)\nآخری بقایا: ${finalBalance}\n\nاس سے نیا گاہک بن کر تمام PDF قطاریں شامل ہو جائیں گی۔`
        : mode === 'empty_customer'
          ? `ہدف کاروبار: ${businessName}\nگاہک: ${customerName}\nفائل: ${fileName} (${rowsCount} قطاریں)\nآخری بقایا: ${finalBalance}\n\nاس خالی گاہک میں تمام PDF قطاریں شامل ہو جائیں گی۔`
          : `ہدف کاروبار: ${businessName}\nگاہک: ${customerName}\nفائل: ${fileName} (${rowsCount} قطاریں)\nآخری بقایا: ${finalBalance}\n\nاس سے اس گاہک کی پرانی ابتدائی انٹریاں (le_dk_*) تبدیل ہو جائیں گی۔`,
    duplicateWarning: (names) =>
      `انتباہ: اسی نام یا فون نمبر والا گاہک اس کاروبار میں پہلے سے موجود ہے (${names})۔ کیا آپ واقعی نیا گاہک بنانا چاہتے ہیں؟`,
    confirmBtn: 'جی ہاں، محفوظ کریں',
    cancelBtn: 'منسوخ کریں',
    errorNoCustomerSelected:
      'محفوظ نہیں ہوا: براہِ کرم اوپر سے کوئی گاہک منتخب کریں یا "نیا گاہک بنائیں" چنیں۔',
    errorInvalidCustomerName:
      'محفوظ نہیں ہوا: براہِ کرم نئے گاہک کا نام لکھیں۔',
    errorBusinessMismatch:
      'محفوظ نہیں ہوا: منتخب گاہک موجودہ ہدف کاروبار سے تعلق نہیں رکھتا۔',
    errorNoOpening:
      'محفوظ نہیں ہوا: اس گاہک کی کوئی فعال DigiKhata ابتدائی انٹری موجود نہیں۔',
    errorOtherEntries: () =>
      'محفوظ نہیں ہوا: اس گاہک میں پہلے سے دیگر اندراجات موجود ہیں۔ درآمد سے اندراجات دو بار گنے جا سکتے ہیں۔',
    errorBlockedHint:
      'اس گاہک میں پہلے سے اندراجات موجود ہیں۔ دوہری گنتی سے بچنے کے لیے یہاں PDF درآمد نہیں ہو سکتی۔',
    errorBalanceMismatch: (pdfBal, liveBal) =>
      `محفوظ نہیں ہوا: PDF کا آخری بقایا (${pdfBal}) ایپ کے موجودہ بقایا (${liveBal}) کے برابر نہیں۔`,
    errorCustomerNotFound: 'محفوظ نہیں ہوا: منتخب گاہک ڈیٹا بیس میں نہیں ملا۔',
    errorSaveFailed: 'محفوظ کرتے وقت خرابی آئی — کچھ بھی تبدیل نہیں ہوا۔',
    errorSaveFailedDetail: (detail) =>
      `محفوظ کرتے وقت خرابی آئی: ${detail}`,
    refreshWarningSuffix: ' (اسکرین تازہ کرنے میں مسئلہ آیا، براہِ کرم ریفریش کریں۔)',
    emptyTargetHint: 'یہ گاہک خالی ہے۔ PDF کی تمام قطاریں سیدھی شامل ہوں گی۔',
    newCustomerHint: 'PDF کے نام اور فون کے ساتھ نیا گاہک بنایا جائے گا۔',
    pickSingleBtn: 'PDF فائل منتخب کریں',
    emptySingleHint: 'اس گاہک کے لیے ایک DigiKhata اسٹیٹمنٹ PDF فائل منتخب کریں۔',
    lockedCustomerLabel: 'منتخب گاہک',
    alreadyImportedHint:
      'یہ PDF پہلے ہی اس گاہک میں درآمد ہو چکی ہے۔ اندراجات دو بار گنے جا سکتے ہیں۔',
    bulkListHeading: (count) => `منتخب PDF فائلیں (${count})`,
    bulkColName: 'نام',
    bulkColPhone: 'فون',
    bulkColEntries: 'اندراجات',
    bulkColBalance: 'آخری بقایا',
    bulkColStatus: 'حالت',
    bulkTargetLabel: 'ہدف گاہک',
    bulkSkipOption: 'چھوڑ دیں (Skip)',
    bulkNeedsCheckOption: 'جانچ درکار ہے',
    bulkSaveAllBtn: (count) => `تمام تیار محفوظ کریں (${count})`,
    bulkSavingProgress: (done, total) => `محفوظ ہو رہا ہے ${done} / ${total}...`,
    bulkStatusLabels: {
      ready_new: 'تیار (نیا گاہک)',
      ready_match: 'تیار (موجودہ گاہک)',
      skip_already: 'چھوڑ دیا (پہلے سے موجود)',
      skip_blocked: 'چھوڑ دیا (دیگر انٹریاں)',
      skip_manual: 'چھوڑ دیا گیا',
      needs_check: 'جانچ درکار ہے',
      error: 'خراب PDF',
    },
    bulkReasonLabels: {
      duplicate_in_selection: 'ایک ہی گاہک کی دو فائلیں منتخب ہیں',
      same_name_diff_phone: 'نام ایک، فون نمبر مختلف',
      multiple_matches: 'ایک سے زیادہ ملتے جلتے گاہک',
      balance_mismatch: 'PDF اور ایپ بقایا برابر نہیں',
      missing_name: 'گاہک کا نام خالی ہے',
      choose_target: 'ہدف منتخب کریں',
    },
    bulkSavedBadge: 'محفوظ ہو گیا',
    bulkFailedBadge: 'ناکام',
    bulkConfirmTitle: 'تمام تیار PDF فائلیں محفوظ کریں؟',
    bulkConfirmSummary: (newCount, matchedCount, skippedCount, totalBalance) =>
      `نئے گاہک: ${newCount}\nملنے والے گاہک: ${matchedCount}\nچھوڑی گئیں: ${skippedCount}\nکل بقایا: ${totalBalance}`,
    bulkNeedsCheckNote: (count) =>
      `${count} فائل(یں) "جانچ درکار ہے" پر ہیں۔ جب تک آپ ہدف نہیں چنیں گے یہ محفوظ نہیں ہوں گی۔`,
    bulkReportHeading: 'آخری بیچ رپورٹ',
    bulkReportSummary: (newSaved, matchedSaved, skipped, failed, totalBalance) =>
      `نئے گاہک بنے: ${newSaved} · موجودہ گاہک محفوظ: ${matchedSaved} · چھوڑی گئیں: ${skipped} · ناکام: ${failed} · کل بقایا: ${totalBalance}`,
    bulkDetailsBtn: 'تفصیل',
    bulkHideDetailsBtn: 'چھپائیں',
    createTestBtn: 'Create fake test customer',
    creatingTest: 'ٹیسٹ گاہک بن رہا ہے...',
    testCreatedMsg: 'فرضی گاہک بنا دیا گیا (بقایا 0، دو ابتدائی انٹریاں 1,000 دیا اور 1,000 ملا)۔',
    testUpdatedMsg: 'فرضی گاہک دوبارہ بحال کر دیا گیا (بقایا 0، دو ابتدائی انٹریاں 1,000 دیا اور 1,000 ملا)۔',
    entriesLabel: 'اندراجات',
    totalGaveLabel: 'کل دیا (پڑھا گیا)',
    totalGotLabel: 'کل ملا (پڑھا گیا)',
    finalBalanceLabel: 'آخری بقایا (پڑھا گیا)',
    openingSummaryLabel: 'خلاصہ: ابتدائی بقایا',
    debitSummaryLabel: 'خلاصہ: Total Debit (-)',
    creditSummaryLabel: 'خلاصہ: Total Credit (+)',
    netSummaryLabel: 'خلاصہ: Net Balance',
    notFound: 'not found',
    notApplicable: 'لاگو نہیں',
    dateRangeLabel: 'پہلی سے آخری تاریخ',
    checksHeading: 'تصدیقی چیکس',
    showRows: 'قطاریں دکھائیں',
    hideRows: 'قطاریں چھپائیں',
    showRawLines: 'خام لائنیں دکھائیں',
    hideRawLines: 'خام لائنیں چھپائیں',
    rawSummaryHeading: '--- Summary lines ---',
    rawAllHeading: '--- All lines ---',
    colNo: '#',
    colDate: 'تاریخ',
    colDetails: 'تفصیل',
    colGave: 'دیا',
    colGot: 'ملا',
    colBalance: 'بقایا',
    noRowsFound: 'کوئی ڈیٹا قطار نہیں ملی۔',
    mismatchHint: 'کالم اور بیلنس تبدیلی میں فرق',
    appBalanceCheckLabel: 'PDF کا آخری بقایا ایپ کے موجودہ بقایا کے برابر ہے',
    appBalancePdfPrefix: 'PDF',
    appBalanceCurrentPrefix: 'ایپ',
    checkLabels: {
      openingZero: 'ابتدائی بقایا صفر ہے',
      countMatches: 'قطاروں کی تعداد "No. of Entries" کے برابر ہے',
      sequentialNumbers: 'نمبر 1..N بغیر وقفے کے ہیں',
      sumsMatchSummary: 'کل دیا/ملا خلاصے کے برابر ہے',
      finalBalanceMatchesNet: 'آخری بقایا Net Balance کے برابر ہے',
      grandTotalMatches: 'Grand Total مجموعے کے برابر ہے',
      methodsAgree: 'دونوں طریقوں سے درجہ بندی متفق ہے',
    },
    closeAria: 'بند کریں',
  },
  roman: {
    title: 'Import from DigiKhata PDF',
    subtitle: 'Tamam parsing aur saving isi device par offline hoti hai — koi server nahi.',
    pickBtn: 'PDF Files Chunein',
    parsing: 'PDF parhi ja rahi hai...',
    emptyHint: 'Check aur save karne ke liye ek ya zyada DigiKhata customer statement PDF files chunein.',
    offlineBadge: 'Offline local parsing · Single IndexedDB transaction',
    editableNameLabel: 'Customer ka naam (edit karein)',
    matchLabel: 'Match to existing customer',
    matchNone: 'No match',
    matchNew: 'Create new customer',
    phoneLabel: 'Phone Number',
    importableYes: 'Importable: Yes',
    importableNo: 'Importable: No',
    saveBtn: 'Save import',
    saving: 'Save ho raha hai...',
    alreadyImported: 'Already imported',
    savedSummaryHeading: 'Last saved PDF import',
    undoBtn: 'Undo last import',
    undoing: 'Undo ho raha hai...',
    undoSuccess: (name, restored, removed, removedCustomer, removedCustomersCount, batchCount) =>
      batchCount > 1
        ? `Batch undo ho gaya (${batchCount} customers): ${removed} imported rows hata di gayin${removedCustomersCount > 0 ? `, ${removedCustomersCount} naye customers hataye gaye` : ''}${restored > 0 ? `, aur ${restored} opening entries restore ho gayin` : ''}.`
        : removedCustomer
          ? `${name}: ${removed} imported rows hata di gayin aur naya customer bhi hata diya gaya.`
          : restored > 0
            ? `${name}: ${removed} imported rows soft-delete aur ${restored} purani opening entries restore ho gayin.`
            : `${name}: ${removed} imported rows soft-delete ho gayin.`,
    summaryDetail: (rec) =>
      rec.batchItems && rec.batchItems.length > 1
        ? `${rec.batchItems.length} customers (batch) · ${rec.rowsCount} rows add huin · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Total ${formatSignedBalance(rec.finalBalance)}`
        : rec.mode === 'new_customer'
          ? `${rec.customerName} (naya customer) · ${rec.rowsCount} rows add huin · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Final ${formatSignedBalance(rec.finalBalance)}`
          : rec.mode === 'empty_customer'
            ? `${rec.customerName} · ${rec.rowsCount} rows add huin · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Final ${formatSignedBalance(rec.finalBalance)}`
            : `${rec.customerName} · ${rec.rowsCount} rows (${rec.rowsAdded} new, ${rec.rowsRevived} revived) · ${rec.openingCount} opening entries replaced · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Final ${formatSignedBalance(rec.finalBalance)}`,
    targetBusinessLabel: 'Target Business',
    noBusinessSelected: 'Koi business select nahi hai',
    confirmTitle: 'PDF import save karein?',
    confirmBody: (businessName, customerName, fileName, rowsCount, finalBalance, mode) =>
      mode === 'new_customer'
        ? `Target Business: ${businessName}\nNaya Customer: ${customerName}\nFile: ${fileName} (${rowsCount} rows)\nFinal Balance: ${finalBalance}\n\nIs se naya customer ban kar PDF rows add ho jayengi.`
        : mode === 'empty_customer'
          ? `Target Business: ${businessName}\nCustomer: ${customerName}\nFile: ${fileName} (${rowsCount} rows)\nFinal Balance: ${finalBalance}\n\nIs khali customer mein PDF rows add ho jayengi.`
          : `Target Business: ${businessName}\nCustomer: ${customerName}\nFile: ${fileName} (${rowsCount} rows)\nFinal Balance: ${finalBalance}\n\nIs se is customer ki purani reconciled opening entries (le_dk_*) replace hongi.`,
    duplicateWarning: (names) =>
      `Warning: isi naam ya phone wala customer pehle se is business mein maujood hai (${names}). Kya phir bhi naya customer banana hai?`,
    confirmBtn: 'Haan, Save karein',
    cancelBtn: 'Cancel',
    errorNoCustomerSelected:
      'Save nahi hua: upar se koi customer select karein ya "Create new customer" chunein.',
    errorInvalidCustomerName:
      'Save nahi hua: naye customer ka naam zaroor likhein.',
    errorBusinessMismatch:
      'Save nahi hua: selected customer maujooda Target Business se mutalliq nahi hai.',
    errorNoOpening:
      'Save nahi hua: customer ki koi live DigiKhata opening entry nahi mili.',
    errorOtherEntries: () =>
      'Save nahi hua: is customer mein pehle se doosri entries hain. Import karne se entries do baar count ho sakti hain.',
    errorBlockedHint:
      'Is customer mein pehle se entries hain. Do baar count hone se bachne ke liye yahan PDF import nahi ho sakti.',
    errorBalanceMismatch: (pdfBal, liveBal) =>
      `Save nahi hua: PDF final balance (${pdfBal}) current app balance (${liveBal}) ke barabar nahi.`,
    errorCustomerNotFound: 'Save nahi hua: selected customer database mein nahi mila.',
    errorSaveFailed: 'Save karte waqt error aaya — kuch bhi tabdeel nahi hua.',
    errorSaveFailedDetail: (detail) =>
      `Save karte waqt error aaya: ${detail}`,
    refreshWarningSuffix: ' (Screen refresh nahi ho saki — please reload karein.)',
    emptyTargetHint: 'Yeh customer khali hai. PDF rows seedhi add ho jayengi.',
    newCustomerHint: 'PDF ke naam aur phone ke saath naya customer banega.',
    pickSingleBtn: 'PDF File Chunein',
    emptySingleHint: 'Is customer ke liye ek DigiKhata statement PDF file chunein.',
    lockedCustomerLabel: 'Selected Customer',
    alreadyImportedHint:
      'Yeh PDF pehle hi is customer mein import ho chuki hai. Dobara import se entries do baar count ho sakti hain.',
    bulkListHeading: (count) => `Selected PDFs (${count})`,
    bulkColName: 'Name',
    bulkColPhone: 'Phone',
    bulkColEntries: 'Entries',
    bulkColBalance: 'Final balance',
    bulkColStatus: 'Status',
    bulkTargetLabel: 'Target customer',
    bulkSkipOption: 'Skip',
    bulkNeedsCheckOption: 'Needs check',
    bulkSaveAllBtn: (count) => `Save all ready (${count})`,
    bulkSavingProgress: (done, total) => `Save ho raha hai ${done} / ${total}...`,
    bulkStatusLabels: {
      ready_new: 'Ready (New)',
      ready_match: 'Ready (Match)',
      skip_already: 'Skip (Already imported)',
      skip_blocked: 'Skip (Has entries)',
      skip_manual: 'Skipped',
      needs_check: 'Needs check',
      error: 'Broken PDF',
    },
    bulkReasonLabels: {
      duplicate_in_selection: 'Same customer ki 2 files selected hain',
      same_name_diff_phone: 'Naam ek, phone alag',
      multiple_matches: 'Kai matching customers mile',
      balance_mismatch: 'PDF aur app balance alag hain',
      missing_name: 'Customer ka naam khali hai',
      choose_target: 'Target chunein',
    },
    bulkSavedBadge: 'Saved',
    bulkFailedBadge: 'Failed',
    bulkConfirmTitle: 'Save all ready PDFs?',
    bulkConfirmSummary: (newCount, matchedCount, skippedCount, totalBalance) =>
      `New customers: ${newCount}\nMatched: ${matchedCount}\nSkipped: ${skippedCount}\nTotal balance: ${totalBalance}`,
    bulkNeedsCheckNote: (count) =>
      `${count} file(s) "Needs check" hain aur jab tak aap choose na karein save nahi hongi.`,
    bulkReportHeading: 'Batch Report',
    bulkReportSummary: (newSaved, matchedSaved, skipped, failed, totalBalance) =>
      `New saved: ${newSaved} · Matched saved: ${matchedSaved} · Skipped: ${skipped} · Failed: ${failed} · Total balance: ${totalBalance}`,
    bulkDetailsBtn: 'Details',
    bulkHideDetailsBtn: 'Hide',
    createTestBtn: 'Create fake test customer',
    creatingTest: 'Test customer ban raha hai...',
    testCreatedMsg: 'Fake test customer فرضی گاہک bana diya gaya (balance 0, 1,000 gave & 1,000 got).',
    testUpdatedMsg: 'Fake test customer فرضی گاہک restore kar diya gaya (balance 0, 1,000 gave & 1,000 got).',
    entriesLabel: 'Entries',
    totalGaveLabel: 'Total Gave (parsed)',
    totalGotLabel: 'Total Got (parsed)',
    finalBalanceLabel: 'Final Balance (parsed)',
    openingSummaryLabel: 'Summary: Opening Balance',
    debitSummaryLabel: 'Summary: Total Debit (-)',
    creditSummaryLabel: 'Summary: Total Credit (+)',
    netSummaryLabel: 'Summary: Net Balance',
    notFound: 'not found',
    notApplicable: 'Not applicable',
    dateRangeLabel: 'Pehli se Aakhri Tarikh',
    checksHeading: 'Checks',
    showRows: 'Show rows',
    hideRows: 'Hide rows',
    showRawLines: 'Show raw lines',
    hideRawLines: 'Hide raw lines',
    rawSummaryHeading: '--- Summary lines ---',
    rawAllHeading: '--- All lines ---',
    colNo: '#',
    colDate: 'Date',
    colDetails: 'Details',
    colGave: 'You Gave',
    colGot: 'You Got',
    colBalance: 'Balance',
    noRowsFound: 'Koi data rows nahi milin.',
    mismatchHint: 'Balance aur column position mein farq',
    appBalanceCheckLabel: 'PDF final balance equals the current balance in the app',
    appBalancePdfPrefix: 'PDF',
    appBalanceCurrentPrefix: 'App',
    checkLabels: {
      openingZero: 'Opening Balance zero hai',
      countMatches: 'Parsed rows = No. of Entries',
      sequentialNumbers: 'Row numbers 1..N bina gap ke hain',
      sumsMatchSummary: 'Debit/Credit sums summary ke barabar hain',
      finalBalanceMatchesNet: 'Final balance = Net Balance',
      grandTotalMatches: 'Grand Total sums ke barabar hai',
      methodsAgree: 'Dono classification methods match karte hain',
    },
    closeAria: 'Band karein',
  },
  en: {
    title: 'Import from DigiKhata PDF',
    subtitle: 'All parsing and saving happens locally on this device. No server used.',
    pickBtn: 'Select PDF Files',
    parsing: 'Parsing PDF files...',
    emptyHint: 'Pick one or more text-based DigiKhata customer statement PDF files to verify and save.',
    offlineBadge: 'Offline local parsing · Single IndexedDB transaction',
    editableNameLabel: 'Customer name (editable)',
    matchLabel: 'Match to existing customer',
    matchNone: 'No match',
    matchNew: 'Create new customer',
    phoneLabel: 'Phone Number',
    importableYes: 'Importable: Yes',
    importableNo: 'Importable: No',
    saveBtn: 'Save import',
    saving: 'Saving...',
    alreadyImported: 'Already imported',
    savedSummaryHeading: 'Last saved PDF import',
    undoBtn: 'Undo last import',
    undoing: 'Undoing...',
    undoSuccess: (name, restored, removed, removedCustomer, removedCustomersCount, batchCount) =>
      batchCount > 1
        ? `Undid batch (${batchCount} customers): soft-deleted ${removed} imported row(s)${removedCustomersCount > 0 ? `, removed ${removedCustomersCount} new customer(s)` : ''}${restored > 0 ? `, and restored ${restored} opening entry(ies)` : ''}.`
        : removedCustomer
          ? `${name}: soft-deleted ${removed} imported row(s) and removed the newly created customer.`
          : restored > 0
            ? `${name}: soft-deleted ${removed} imported row(s) and restored ${restored} opening entry(ies).`
            : `${name}: soft-deleted ${removed} imported row(s).`,
    summaryDetail: (rec) =>
      rec.batchItems && rec.batchItems.length > 1
        ? `${rec.batchItems.length} customers (batch) · ${rec.rowsCount} rows added · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Total ${formatSignedBalance(rec.finalBalance)}`
        : rec.mode === 'new_customer'
          ? `${rec.customerName} (new customer) · ${rec.rowsCount} rows added · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Final ${formatSignedBalance(rec.finalBalance)}`
          : rec.mode === 'empty_customer'
            ? `${rec.customerName} · ${rec.rowsCount} rows added · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Final ${formatSignedBalance(rec.finalBalance)}`
            : `${rec.customerName} · ${rec.rowsCount} rows (${rec.rowsAdded} new, ${rec.rowsRevived} revived) · ${rec.openingCount} opening entries replaced · Debit Rs ${rec.totalDebit.toLocaleString('en-US')} · Credit Rs ${rec.totalCredit.toLocaleString('en-US')} · Final ${formatSignedBalance(rec.finalBalance)}`,
    targetBusinessLabel: 'Target Business',
    noBusinessSelected: 'No business selected',
    confirmTitle: 'Save PDF import?',
    confirmBody: (businessName, customerName, fileName, rowsCount, finalBalance, mode) =>
      mode === 'new_customer'
        ? `Target Business: ${businessName}\nNew Customer: ${customerName}\nFile: ${fileName} (${rowsCount} rows)\nFinal Balance: ${finalBalance}\n\nThis will create a new customer and add the PDF rows.`
        : mode === 'empty_customer'
          ? `Target Business: ${businessName}\nCustomer: ${customerName}\nFile: ${fileName} (${rowsCount} rows)\nFinal Balance: ${finalBalance}\n\nThis will add the PDF rows to this empty customer.`
          : `Target Business: ${businessName}\nCustomer: ${customerName}\nFile: ${fileName} (${rowsCount} rows)\nFinal Balance: ${finalBalance}\n\nThis will replace the customer's reconciled opening entries (le_dk_*).`,
    duplicateWarning: (names) =>
      `Warning: a customer with the same name or phone already exists in this business (${names}). Create a new customer anyway?`,
    confirmBtn: 'Confirm Save',
    cancelBtn: 'Cancel',
    errorNoCustomerSelected:
      'Not saved: select an existing customer or choose "Create new customer" above.',
    errorInvalidCustomerName:
      'Not saved: enter a name for the new customer.',
    errorBusinessMismatch:
      'Not saved: selected customer does not belong to the active target business.',
    errorNoOpening:
      'Not saved: customer has no live reconciled opening entries.',
    errorOtherEntries: () =>
      'Not saved: this customer already has other entries. Importing could count entries twice.',
    errorBlockedHint:
      'This customer already has other entries. Importing could count entries twice.',
    errorBalanceMismatch: (pdfBal, liveBal) =>
      `Not saved: PDF final balance (${pdfBal}) does not equal current app balance (${liveBal}).`,
    errorCustomerNotFound: 'Not saved: selected customer was not found in the database.',
    errorSaveFailed: 'Save failed — nothing was written.',
    errorSaveFailedDetail: (detail) =>
      `Save failed: ${detail}`,
    refreshWarningSuffix: ' (Saved, but screen refresh failed — please reload.)',
    emptyTargetHint: 'This customer has no entries. PDF rows will be added directly.',
    newCustomerHint: 'A new customer will be created using the name and phone from the PDF.',
    pickSingleBtn: 'Select PDF File',
    emptySingleHint: 'Pick one text-based DigiKhata statement PDF file for this customer.',
    lockedCustomerLabel: 'Selected Customer',
    alreadyImportedHint:
      'Already imported for this customer. Importing again could count entries twice.',
    bulkListHeading: (count) => `Selected PDFs (${count})`,
    bulkColName: 'Name',
    bulkColPhone: 'Phone',
    bulkColEntries: 'Entries',
    bulkColBalance: 'Final balance',
    bulkColStatus: 'Status',
    bulkTargetLabel: 'Target customer',
    bulkSkipOption: 'Skip',
    bulkNeedsCheckOption: 'Needs check',
    bulkSaveAllBtn: (count) => `Save all ready (${count})`,
    bulkSavingProgress: (done, total) => `Saving ${done} / ${total}...`,
    bulkStatusLabels: {
      ready_new: 'Ready (New)',
      ready_match: 'Ready (Match)',
      skip_already: 'Skip (Already imported)',
      skip_blocked: 'Skip (Has entries)',
      skip_manual: 'Skipped',
      needs_check: 'Needs check',
      error: 'Broken PDF',
    },
    bulkReasonLabels: {
      duplicate_in_selection: 'Two selected files for same customer',
      same_name_diff_phone: 'Same name, different phone',
      multiple_matches: 'Multiple matching customers',
      balance_mismatch: 'PDF and app balance do not match',
      missing_name: 'Customer name is empty',
      choose_target: 'Choose a target',
    },
    bulkSavedBadge: 'Saved',
    bulkFailedBadge: 'Failed',
    bulkConfirmTitle: 'Save all ready PDFs?',
    bulkConfirmSummary: (newCount, matchedCount, skippedCount, totalBalance) =>
      `New customers: ${newCount}\nMatched: ${matchedCount}\nSkipped: ${skippedCount}\nTotal balance: ${totalBalance}`,
    bulkNeedsCheckNote: (count) =>
      `${count} file(s) are marked "Needs check" and will not be saved until you choose a target.`,
    bulkReportHeading: 'Batch Report',
    bulkReportSummary: (newSaved, matchedSaved, skipped, failed, totalBalance) =>
      `New created: ${newSaved} · Matched saved: ${matchedSaved} · Skipped: ${skipped} · Failed: ${failed} · Total balance: ${totalBalance}`,
    bulkDetailsBtn: 'Details',
    bulkHideDetailsBtn: 'Hide',
    createTestBtn: 'Create fake test customer',
    creatingTest: 'Creating test customer...',
    testCreatedMsg: 'Created fake test customer فرضی گاہک (balance 0, opening entries 1,000 gave & 1,000 got).',
    testUpdatedMsg: 'Restored fake test customer فرضی گاہک (balance 0, opening entries 1,000 gave & 1,000 got).',
    entriesLabel: 'Entries',
    totalGaveLabel: 'Total Gave (parsed)',
    totalGotLabel: 'Total Got (parsed)',
    finalBalanceLabel: 'Final Balance (parsed)',
    openingSummaryLabel: 'Summary: Opening Balance',
    debitSummaryLabel: 'Summary: Total Debit (-)',
    creditSummaryLabel: 'Summary: Total Credit (+)',
    netSummaryLabel: 'Summary: Net Balance',
    notFound: 'not found',
    notApplicable: 'Not applicable',
    dateRangeLabel: 'First – Last Date',
    checksHeading: 'Verification Checks',
    showRows: 'Show rows',
    hideRows: 'Hide rows',
    showRawLines: 'Show raw lines',
    hideRawLines: 'Hide raw lines',
    rawSummaryHeading: '--- Summary lines ---',
    rawAllHeading: '--- All lines ---',
    colNo: '#',
    colDate: 'Date',
    colDetails: 'Details',
    colGave: 'You Gave',
    colGot: 'You Got',
    colBalance: 'Balance',
    noRowsFound: 'No data rows parsed.',
    mismatchHint: 'Balance change vs column position mismatch',
    appBalanceCheckLabel: 'PDF final balance equals the current balance in the app',
    appBalancePdfPrefix: 'PDF',
    appBalanceCurrentPrefix: 'App',
    checkLabels: {
      openingZero: 'Opening Balance is zero',
      countMatches: 'Parsed rows match No. of Entries',
      sequentialNumbers: 'Row numbers are 1..N without gaps',
      sumsMatchSummary: 'Debit/Credit sums match summary totals',
      finalBalanceMatchesNet: 'Final signed balance matches Net Balance',
      grandTotalMatches: 'Grand Total row matches sums',
      methodsAgree: 'Classification methods agree on every row',
    },
    closeAria: 'Close',
  },
  ps: {
    title: 'د DigiKhata PDF څخه راوړل',
    subtitle: 'ټول لوستل او خوندي کول همدلته پر دې موبایل آفلاین کېږي — هیڅ سرور نه کارېږي.',
    pickBtn: 'PDF فایلونه وټاکئ',
    parsing: 'PDF لوستل کېږي...',
    emptyHint: 'د کتنې او خوندي کولو لپاره یو یا څو د DigiKhata د پیرودونکي بیان PDF فایلونه وټاکئ.',
    offlineBadge: 'آفلاین لوستل · یو IndexedDB ټرانزیکشن',
    editableNameLabel: 'د پیرودونکي نوم (بدلولی شئ)',
    matchLabel: 'له موجود پیرودونکي سره یو شان کړئ',
    matchNone: 'هیڅ ورته والی نشته',
    matchNew: 'نوی پیرودونکی جوړ کړئ',
    phoneLabel: 'د تلیفون شمېره',
    importableYes: 'راوړل کېدای شي: هو',
    importableNo: 'راوړل کېدای شي: نه',
    saveBtn: 'راوړنه خوندي کړئ',
    saving: 'خوندي کېږي...',
    alreadyImported: 'مخکې راوړل شوی',
    savedSummaryHeading: 'وروستۍ خوندي شوې PDF راوړنه',
    undoBtn: 'وروستۍ راوړنه بیرته واخلئ',
    undoing: 'بیرته اخیستل کېږي...',
    undoSuccess: (name, restored, removed, removedCustomer, removedCustomersCount, batchCount) =>
      batchCount > 1
        ? `ټوله ډله بیرته واخیستل شوه (${batchCount} پیرودونکي): ${removed} راوړل شوې لیکې لیرې شوې${removedCustomersCount > 0 ? `، ${removedCustomersCount} نوي پیرودونکي لیرې شول` : ''}${restored > 0 ? `، او ${restored} پخوانۍ پیل شوې لیکې بیرته راغلې` : ''}.`
        : removedCustomer
          ? `${name}: ${removed} راوړل شوي لیکې لیرې شوې او نوی پیرودونکی هم لیرې شو.`
          : restored > 0
            ? `${name}: ${removed} راوړل شوي لیکې لیرې شوې او ${restored} پخوانۍ پیل شوې لیکې بیرته راغلې.`
            : `${name}: ${removed} راوړل شوي لیکې لیرې شوې.`,
    summaryDetail: (rec) =>
      rec.batchItems && rec.batchItems.length > 1
        ? `${rec.batchItems.length} پیرودونکي (ډله) · ${rec.rowsCount} لیکې زیاتې شوې · اخیستل Rs ${rec.totalDebit.toLocaleString('en-US')} · تادیه Rs ${rec.totalCredit.toLocaleString('en-US')} · ټول باقي ${formatSignedBalance(rec.finalBalance)}`
        : rec.mode === 'new_customer'
          ? `${rec.customerName} (نوی پیرودونکی) · ${rec.rowsCount} لیکې زیاتې شوې · اخیستل Rs ${rec.totalDebit.toLocaleString('en-US')} · تادیه Rs ${rec.totalCredit.toLocaleString('en-US')} · وروستی باقي ${formatSignedBalance(rec.finalBalance)}`
          : rec.mode === 'empty_customer'
            ? `${rec.customerName} · ${rec.rowsCount} لیکې زیاتې شوې · اخیستل Rs ${rec.totalDebit.toLocaleString('en-US')} · تادیه Rs ${rec.totalCredit.toLocaleString('en-US')} · وروستی باقي ${formatSignedBalance(rec.finalBalance)}`
            : `${rec.customerName} · ${rec.rowsCount} لیکې (${rec.rowsAdded} نوې، ${rec.rowsRevived} بیرته راغلې) · ${rec.openingCount} پیل لیکې بدلې شوې · اخیستل Rs ${rec.totalDebit.toLocaleString('en-US')} · تادیه Rs ${rec.totalCredit.toLocaleString('en-US')} · وروستی باقي ${formatSignedBalance(rec.finalBalance)}`,
    targetBusinessLabel: 'مطلوب کاروبار',
    noBusinessSelected: 'هیڅ کاروبار نه دی ټاکل شوی',
    confirmTitle: 'د PDF راوړنه خوندي شي؟',
    confirmBody: (businessName, customerName, fileName, rowsCount, finalBalance, mode) =>
      mode === 'new_customer'
        ? `مطلوب کاروبار: ${businessName}\nنوی پیرودونکی: ${customerName}\nفایل: ${fileName} (${rowsCount} لیکې)\nوروستی باقي: ${finalBalance}\n\nپه دې سره به نوی پیرودونکی جوړ او د PDF لیکې ور اضافه شي.`
        : mode === 'empty_customer'
          ? `مطلوب کاروبار: ${businessName}\nپیرودونکی: ${customerName}\nفایل: ${fileName} (${rowsCount} لیکې)\nوروستی باقي: ${finalBalance}\n\nدې تش پیرودونکي ته به د PDF لیکې ور اضافه شي.`
          : `مطلوب کاروبار: ${businessName}\nپیرودونکی: ${customerName}\nفایل: ${fileName} (${rowsCount} لیکې)\nوروستی باقي: ${finalBalance}\n\nپه دې سره به د دې پیرودونکي پخوانۍ پیل لیکې (le_dk_*) بدلې شي.`,
    duplicateWarning: (names) =>
      `خبرتیا: په دې کاروبار کې لا دمخه ورته نوم یا تلیفون شمېره لرونکی پیرودونکی شته (${names}). ایا بیا هم نوی پیرودونکی جوړ کړئ؟`,
    confirmBtn: 'هو، خوندي یې کړئ',
    cancelBtn: 'لغوه کول',
    errorNoCustomerSelected:
      'خوندي نه شو: مهرباني وکړئ پورته یو موجود پیرودونکی یا "نوی پیرودونکی جوړ کړئ" وټاکئ.',
    errorInvalidCustomerName:
      'خوندي نه شو: مهرباني وکړئ د نوي پیرودونکي نوم ولیکئ.',
    errorBusinessMismatch:
      'خوندي نه شو: ټاکل شوی پیرودونکی د اوسني کاروبار نه دی.',
    errorNoOpening:
      'خوندي نه شو: د دې پیرودونکي هیڅ فعاله پیل لیکه ونه موندل شوه.',
    errorOtherEntries: () =>
      'خوندي نه شو: دا پیرودونکی دمخه نورې لیکې لري. د راوړنې له امله کېدای شي لیکې دوه ځله حساب شي.',
    errorBlockedHint:
      'دا پیرودونکی دمخه نورې لیکې لري. د دوه ځله حساب څخه د مخنیوي لپاره دلته PDF نه شي راوړل کېدای.',
    errorBalanceMismatch: (pdfBal, liveBal) =>
      `خوندي نه شو: د PDF وروستی باقي (${pdfBal}) د اپلیکېشن له اوسني باقي (${liveBal}) سره برابر نه دی.`,
    errorCustomerNotFound: 'خوندي نه شو: ټاکل شوی پیرودونکی په ډیټابیس کې ونه موندل شو.',
    errorSaveFailed: 'د خوندي کولو پر مهال تېروتنه وشوه — هیڅ شی نه دی بدل شوی.',
    errorSaveFailedDetail: (detail) =>
      `د خوندي کولو پر مهال تېروتنه: ${detail}`,
    refreshWarningSuffix: ' (خوندي شو، خو صفحه تازه نه شوه — مهرباني وکړئ ریفریش کړئ.)',
    emptyTargetHint: 'دا پیرودونکی تش دی. د PDF لیکې به مستقیم ور اضافه شي.',
    newCustomerHint: 'د PDF د نوم او تلیفون په مرسته به نوی پیرودونکی جوړ شي.',
    pickSingleBtn: 'PDF فایل وټاکئ',
    emptySingleHint: 'د دې پیرودونکي لپاره یو د DigiKhata بیان PDF فایل وټاکئ.',
    lockedCustomerLabel: 'ټاکل شوی پیرودونکی',
    alreadyImportedHint:
      'دا PDF دمخه دې پیرودونکي ته راوړل شوې ده. بیا راوړل به لیکې دوه ځله حساب کړي.',
    bulkListHeading: (count) => `ټاکل شوې PDF فایلونه (${count})`,
    bulkColName: 'نوم',
    bulkColPhone: 'تلیفون',
    bulkColEntries: 'لیکې',
    bulkColBalance: 'وروستی باقي',
    bulkColStatus: 'حالت',
    bulkTargetLabel: 'مطلوب پیرودونکی',
    bulkSkipOption: 'پرېږدئ (Skip)',
    bulkNeedsCheckOption: 'کتنه غواړي',
    bulkSaveAllBtn: (count) => `ټول چمتو خوندي کړئ (${count})`,
    bulkSavingProgress: (done, total) => `خوندي کېږي ${done} / ${total}...`,
    bulkStatusLabels: {
      ready_new: 'چمتو (نوی)',
      ready_match: 'چمتو (موجود)',
      skip_already: 'پرېښودل شوی (مخکې راوړل شوی)',
      skip_blocked: 'پرېښودل شوی (نورې لیکې لري)',
      skip_manual: 'پرېښودل شوی',
      needs_check: 'کتنه غواړي',
      error: 'خرابه PDF',
    },
    bulkReasonLabels: {
      duplicate_in_selection: 'د یو پیرودونکي دوه فایلونه ټاکل شوي',
      same_name_diff_phone: 'نوم یو، تلیفون بېل',
      multiple_matches: 'څو ورته پیرودونکي وموندل شول',
      balance_mismatch: 'د PDF او اپلیکېشن باقي برابر نه دی',
      missing_name: 'د پیرودونکي نوم تش دی',
      choose_target: 'هدف وټاکئ',
    },
    bulkSavedBadge: 'خوندي شو',
    bulkFailedBadge: 'ناکام',
    bulkConfirmTitle: 'ټول چمتو PDF فایلونه خوندي شي؟',
    bulkConfirmSummary: (newCount, matchedCount, skippedCount, totalBalance) =>
      `نوي پیرودونکي: ${newCount}\nورته پیرودونکي: ${matchedCount}\nپرېښودل شوي: ${skippedCount}\nټول باقي: ${totalBalance}`,
    bulkNeedsCheckNote: (count) =>
      `${count} فایل(ونه) "کتنه غواړي" نښه شوي او تر هغې نه خوندي کېږي چې تاسو یې هدف ونه ټاکئ.`,
    bulkReportHeading: 'د ډلې راپور',
    bulkReportSummary: (newSaved, matchedSaved, skipped, failed, totalBalance) =>
      `نوي جوړ شول: ${newSaved} · موجود خوندي شول: ${matchedSaved} · پرېښودل شول: ${skipped} · ناکام: ${failed} · ټول باقي: ${totalBalance}`,
    bulkDetailsBtn: 'تفصیل',
    bulkHideDetailsBtn: 'پټول',
    createTestBtn: 'د ټیسټ فرضي پیرودونکی جوړ کړئ',
    creatingTest: 'ټیسټ پیرودونکی جوړېږي...',
    testCreatedMsg: 'فرضي پیرودونکی جوړ شو (باقي 0، دوه پیل لیکې 1,000 اخیستل او 1,000 تادیه).',
    testUpdatedMsg: 'فرضي پیرودونکی بیرته راوړل شو (باقي 0، دوه پیل لیکې 1,000 اخیستل او 1,000 تادیه).',
    entriesLabel: 'لیکې',
    totalGaveLabel: 'ټول ورکړي (لوستل شوي)',
    totalGotLabel: 'ټول ترلاسه شوي (لوستل شوي)',
    finalBalanceLabel: 'وروستی باقي (لوستل شوی)',
    openingSummaryLabel: 'لنډیز: پیل باقي',
    debitSummaryLabel: 'لنډیز: ټول ډیبټ (-)',
    creditSummaryLabel: 'لنډیز: ټول کریډټ (+)',
    netSummaryLabel: 'لنډیز: خالص باقي',
    notFound: 'ونه موندل شو',
    notApplicable: 'نه پلي کېږي',
    dateRangeLabel: 'له لومړۍ تر وروستۍ نېټې',
    checksHeading: 'د تصدیق کتنې',
    showRows: 'لیکې ښودل',
    hideRows: 'لیکې پټول',
    showRawLines: 'خام لیکې ښودل',
    hideRawLines: 'خام لیکې پټول',
    rawSummaryHeading: '--- Summary lines ---',
    rawAllHeading: '--- All lines ---',
    colNo: '#',
    colDate: 'نېټه',
    colDetails: 'تفصیل',
    colGave: 'ورکړل',
    colGot: 'ترلاسه شول',
    colBalance: 'باقي',
    noRowsFound: 'هیڅ لیکه ونه موندل شوه.',
    mismatchHint: 'د باقي بدلون او ستون ترمنځ توپیر',
    appBalanceCheckLabel: 'د PDF وروستی باقي د اپلیکېشن له اوسني باقي سره برابر دی',
    appBalancePdfPrefix: 'PDF',
    appBalanceCurrentPrefix: 'اپلیکېشن',
    checkLabels: {
      openingZero: 'پیل باقي صفر دی',
      countMatches: 'لوستل شوې لیکې د No. of Entries سره برابرې دي',
      sequentialNumbers: 'شمېرې 1..N پرته له تشې دي',
      sumsMatchSummary: 'ورکړل/ترلاسه شوي مجموعه له لنډیز سره برابره ده',
      finalBalanceMatchesNet: 'وروستی باقي د Net Balance سره برابر دی',
      grandTotalMatches: 'Grand Total له مجموعې سره برابر دی',
      methodsAgree: 'دواړه د پېژندنې طریقې سره موافقې دي',
    },
    closeAria: 'بندول',
  },
};

interface CardSaveStatus {
  kind: 'success' | 'already' | 'error';
  message: string;
}

interface BatchReportItem {
  fileName: string;
  customerName: string;
  outcome: 'saved_new' | 'saved_match' | 'skipped' | 'failed';
  detail: string;
}

interface BatchReportSummary {
  newSaved: number;
  matchedSaved: number;
  skipped: number;
  failed: number;
  totalBalance: number;
  items: BatchReportItem[];
}

type PendingImportConfirm =
  | {
      idx: number;
      res: ParsedDigiKhataPdf;
      mode: 'new_customer';
      newCustomerName: string;
      newCustomerPhone: string;
      duplicateMatches: ExistingCustomerOption[];
    }
  | {
      idx: number;
      res: ParsedDigiKhataPdf;
      mode: 'empty_customer' | 'replace_opening';
      customer: ExistingCustomerOption;
    };

export const DigiKhataPdfPreviewScreen: React.FC<DigiKhataPdfPreviewScreenProps> = ({
  lang,
  open,
  activeBusinessId,
  activeBusinessName,
  existingCustomers,
  lockedCustomer = null,
  singleFileOnly = false,
  onDataChanged,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savingRef = useRef(false);
  const [results, setResults] = useState<ParsedDigiKhataPdf[]>([]);
  const [matchedCustomerIds, setMatchedCustomerIds] = useState<Record<number, string>>({});
  const [userOverrodeTarget, setUserOverrodeTarget] = useState<Record<number, boolean>>({});
  const [autoPlan, setAutoPlan] = useState<BatchAutoPlanItem[]>([]);
  const [livePdfEntryIds, setLivePdfEntryIds] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [batchSaving, setBatchSaving] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchConfirmOpen, setBatchConfirmOpen] = useState(false);
  const [batchReport, setBatchReport] = useState<BatchReportSummary | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});
  const [pendingConfirm, setPendingConfirm] = useState<PendingImportConfirm | null>(null);
  const [cardStatus, setCardStatus] = useState<Record<number, CardSaveStatus>>({});
  const [expandedRows, setExpandedRows] = useState<Record<number, boolean>>({});
  const [expandedRaw, setExpandedRaw] = useState<Record<number, boolean>>({});
  const [lastImportUndo, setLastImportUndo] = useState<DigiKhataPdfImportUndoRecord | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [testBusy, setTestBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getDigiKhataPdfImportUndo()
      .then((rec) => {
        if (!cancelled) setLastImportUndo(rec);
      })
      .catch(() => {
        // Ignore read error
      });
    getLiveDigiKhataPdfEntryIds()
      .then((ids) => {
        if (!cancelled) setLivePdfEntryIds(ids);
      })
      .catch(() => {
        // Ignore read error
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    setMatchedCustomerIds({});
    setUserOverrodeTarget({});
    setAutoPlan([]);
    setCardStatus({});
    setPendingConfirm(null);
    setBatchConfirmOpen(false);
    setBatchReport(null);
  }, [activeBusinessId]);

  useEffect(() => {
    if (!open) {
      setResults([]);
      setMatchedCustomerIds({});
      setUserOverrodeTarget({});
      setAutoPlan([]);
      setCardStatus({});
      setPendingConfirm(null);
      setBatchConfirmOpen(false);
      setBatchReport(null);
      setBatchProgress(null);
      setExpandedCards({});
      setExpandedRows({});
      setExpandedRaw({});
      setBannerNotice(null);
    }
  }, [open]);

  useBackHandler(
    open && Boolean(pendingConfirm || batchConfirmOpen),
    BACK_PRIORITY.CONFIRM_DIALOG,
    () => {
      if (savingIdx === null && !batchSaving) {
        setPendingConfirm(null);
        setBatchConfirmOpen(false);
      }
    }
  );

  useBackHandler(open, BACK_PRIORITY.SHEET, () => {
    if (savingIdx === null && !batchSaving) {
      onClose();
    }
  });

  if (!open) return null;

  const ui = LABELS[lang] || LABELS.en;
  const dir = getLanguageDir(lang);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const isDev = Boolean(import.meta.env.DEV);
  const isSingleMode = Boolean(singleFileOnly || lockedCustomer);
  const isBulkView = !isSingleMode && results.length > 1;

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    const files = isSingleMode ? rawFiles.slice(0, 1) : rawFiles;
    e.target.value = '';
    if (files.length === 0) return;

    setBusy(true);
    setBatchReport(null);
    setBannerNotice(null);
    try {
      const parsed: ParsedDigiKhataPdf[] = [];
      for (let i = 0; i < files.length; i++) {
        const item = await parseDigiKhataStatementPdf(files[i]);
        parsed.push(item);
      }

      const freshLiveIds = await getLiveDigiKhataPdfEntryIds().catch(() => new Set<string>());
      setLivePdfEntryIds(freshLiveIds);

      const initialMatches: Record<number, string> = {};
      let computedPlan: BatchAutoPlanItem[] = [];

      if (lockedCustomer) {
        for (let i = 0; i < parsed.length; i++) {
          initialMatches[i] = lockedCustomer.id;
        }
      } else {
        computedPlan = computeDefaultBatchPlan(parsed, existingCustomers, freshLiveIds);
        for (let i = 0; i < parsed.length; i++) {
          initialMatches[i] = computedPlan[i].defaultTarget;
        }
      }

      setResults(parsed);
      setAutoPlan(computedPlan);
      setMatchedCustomerIds(initialMatches);
      setUserOverrodeTarget({});
      setCardStatus({});
      setExpandedCards({});
      setExpandedRows({});
      setExpandedRaw({});
    } finally {
      setBusy(false);
    }
  };

  const handleNameChange = (idx: number, nextName: string) => {
    setResults((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, customerName: nextName } : item))
    );
  };

  const handleMatchChange = (idx: number, nextMatchId: string) => {
    setMatchedCustomerIds((prev) => ({ ...prev, [idx]: nextMatchId }));
    setUserOverrodeTarget((prev) => ({ ...prev, [idx]: true }));
    setCardStatus((prev) => {
      if (!(idx in prev)) return prev;
      const next = { ...prev };
      delete next[idx];
      return next;
    });
  };

  const formatSaveFailureMessage = (
    res: Exclude<SaveDigiKhataPdfImportResult, { ok: true }>
  ): CardSaveStatus => {
    switch (res.code) {
      case 'already_imported':
        return { kind: 'already', message: ui.alreadyImportedHint };
      case 'no_opening_entries':
        return { kind: 'error', message: ui.errorNoOpening };
      case 'has_other_entries':
        return { kind: 'error', message: ui.errorOtherEntries(res.otherEntriesCount ?? 0) };
      case 'balance_mismatch':
        return {
          kind: 'error',
          message: ui.errorBalanceMismatch(
            formatSignedBalance(res.pdfBalance ?? 0),
            formatSignedBalance(res.liveBalance ?? 0)
          ),
        };
      case 'invalid_customer_name':
        return { kind: 'error', message: ui.errorInvalidCustomerName };
      case 'customer_not_found':
        return { kind: 'error', message: ui.errorCustomerNotFound };
      case 'business_mismatch':
        return { kind: 'error', message: ui.errorBusinessMismatch };
    }
  };

  const handleSaveImport = async (confirm: PendingImportConfirm) => {
    const { idx, res } = confirm;
    if (savingRef.current) return;
    if (!activeBusinessId) {
      setCardStatus((prev) => ({
        ...prev,
        [idx]: { kind: 'error', message: ui.noBusinessSelected },
      }));
      return;
    }

    savingRef.current = true;
    setSavingIdx(idx);
    setBannerNotice(null);
    let savedUndo: DigiKhataPdfImportUndoRecord | null = null;
    try {
      const outcome =
        confirm.mode === 'new_customer'
          ? await saveDigiKhataPdfImport({
              businessId: activeBusinessId,
              createNewCustomer: true,
              newCustomerName: confirm.newCustomerName,
              newCustomerPhone: confirm.newCustomerPhone,
              fileName: res.fileName,
              rows: res.rows,
              finalSignedBalance: res.finalSignedBalance,
            })
          : await saveDigiKhataPdfImport({
              businessId: activeBusinessId,
              customerId: confirm.customer.id,
              fileName: res.fileName,
              rows: res.rows,
              finalSignedBalance: res.finalSignedBalance,
            });

      if (!outcome.ok) {
        setCardStatus((prev) => ({
          ...prev,
          [idx]: formatSaveFailureMessage(outcome),
        }));
        return;
      }

      savedUndo = outcome.undoRecord;
      setLastImportUndo(outcome.undoRecord);
      setCardStatus((prev) => ({
        ...prev,
        [idx]: {
          kind: 'success',
          message: ui.summaryDetail(outcome.undoRecord),
        },
      }));
    } catch (err) {
      console.error('[DigiKhata PDF Import] Save failed:', err);
      const detail = err instanceof Error && err.message ? err.message : '';
      setCardStatus((prev) => ({
        ...prev,
        [idx]: {
          kind: 'error',
          message: detail ? ui.errorSaveFailedDetail(detail) : ui.errorSaveFailed,
        },
      }));
      return;
    } finally {
      savingRef.current = false;
      setSavingIdx(null);
      setPendingConfirm(null);
    }

    if (savedUndo) {
      getLiveDigiKhataPdfEntryIds()
        .then((ids) => setLivePdfEntryIds(ids))
        .catch(() => {});
      if (onDataChanged) {
        try {
          await onDataChanged();
        } catch (err) {
          console.error('[DigiKhata PDF Import] Refresh after save failed:', err);
          setCardStatus((prev) => ({
            ...prev,
            [idx]: {
              kind: 'success',
              message: `${ui.summaryDetail(savedUndo!)}${ui.refreshWarningSuffix}`,
            },
          }));
        }
      }
    }
  };

  const batchItemsResolved = isBulkView
    ? results.map((res, idx) => {
        const selectedTarget = matchedCustomerIds[idx] ?? MATCH_NEEDS_CHECK;
        const resolved = resolveEffectiveBatchStatus(
          res,
          selectedTarget,
          autoPlan[idx],
          Boolean(userOverrodeTarget[idx]),
          existingCustomers,
          livePdfEntryIds
        );
        return {
          idx,
          res,
          selectedTarget,
          ...resolved,
        };
      })
    : [];

  const readyBatchItems = batchItemsResolved.filter(
    (item) =>
      (item.status === 'ready_new' || item.status === 'ready_match') &&
      cardStatus[item.idx]?.kind !== 'success'
  );
  const readyNewItems = readyBatchItems.filter((i) => i.status === 'ready_new');
  const readyMatchItems = readyBatchItems.filter((i) => i.status === 'ready_match');
  const needsCheckItems = batchItemsResolved.filter(
    (i) => i.status === 'needs_check' && cardStatus[i.idx]?.kind !== 'success'
  );
  const skippedBatchItems = batchItemsResolved.filter(
    (i) =>
      i.status !== 'ready_new' &&
      i.status !== 'ready_match' &&
      cardStatus[i.idx]?.kind !== 'success'
  );
  const readyTotalBalance = readyBatchItems.reduce(
    (sum, i) => sum + i.res.finalSignedBalance,
    0
  );
  const bulkDuplicateWarnings = readyNewItems.flatMap((item) => {
    const matches = findDuplicateCustomersForNew(
      item.res.customerName.trim(),
      item.res.phone || '',
      existingCustomers
    );
    return matches.length > 0
      ? [{ name: item.res.customerName.trim(), matches }]
      : [];
  });

  const handleSaveAllReady = async () => {
    if (savingRef.current || !activeBusinessId || readyBatchItems.length === 0) return;

    savingRef.current = true;
    setBatchSaving(true);
    setBatchConfirmOpen(false);
    setBannerNotice(null);
    setBatchProgress({ done: 0, total: readyBatchItems.length });

    const succeededRecords: DigiKhataPdfImportUndoRecord[] = [];
    const reportItems: BatchReportItem[] = [];
    let newSaved = 0;
    let matchedSaved = 0;
    let failed = 0;
    let totalBalanceSaved = 0;

    // Record skipped/needs-check/error items up front in final report
    for (const item of skippedBatchItems) {
      const reason =
        item.status === 'needs_check' && item.reason
          ? `${ui.bulkStatusLabels.needs_check} — ${ui.bulkReasonLabels[item.reason]}`
          : ui.bulkStatusLabels[item.status];
      reportItems.push({
        fileName: item.res.fileName,
        customerName: item.res.customerName || item.res.fileName,
        outcome: 'skipped',
        detail: reason,
      });
    }

    try {
      for (let k = 0; k < readyBatchItems.length; k++) {
        const item = readyBatchItems[k];
        const { idx, res } = item;
        setSavingIdx(idx);
        try {
          // Each customer saves in its own transaction so one failure never blocks the others
          const outcome =
            item.status === 'ready_new'
              ? await saveDigiKhataPdfImport({
                  businessId: activeBusinessId,
                  createNewCustomer: true,
                  newCustomerName: res.customerName.trim(),
                  newCustomerPhone: (res.phone || '').trim(),
                  fileName: res.fileName,
                  rows: res.rows,
                  finalSignedBalance: res.finalSignedBalance,
                  skipUndoMeta: true,
                })
              : await saveDigiKhataPdfImport({
                  businessId: activeBusinessId,
                  customerId: item.customer?.id,
                  fileName: res.fileName,
                  rows: res.rows,
                  finalSignedBalance: res.finalSignedBalance,
                  skipUndoMeta: true,
                });

          if (!outcome.ok) {
            const failStatus = formatSaveFailureMessage(outcome);
            setCardStatus((prev) => ({ ...prev, [idx]: failStatus }));
            if (outcome.code === 'already_imported') {
              reportItems.push({
                fileName: res.fileName,
                customerName: res.customerName || res.fileName,
                outcome: 'skipped',
                detail: failStatus.message,
              });
            } else {
              failed += 1;
              reportItems.push({
                fileName: res.fileName,
                customerName: res.customerName || res.fileName,
                outcome: 'failed',
                detail: failStatus.message,
              });
            }
          } else {
            succeededRecords.push(outcome.undoRecord);
            totalBalanceSaved += res.finalSignedBalance;
            if (item.status === 'ready_new') {
              newSaved += 1;
              reportItems.push({
                fileName: res.fileName,
                customerName: outcome.undoRecord.customerName,
                outcome: 'saved_new',
                detail: formatSignedBalance(res.finalSignedBalance),
              });
            } else {
              matchedSaved += 1;
              reportItems.push({
                fileName: res.fileName,
                customerName: outcome.undoRecord.customerName,
                outcome: 'saved_match',
                detail: formatSignedBalance(res.finalSignedBalance),
              });
            }
            setCardStatus((prev) => ({
              ...prev,
              [idx]: {
                kind: 'success',
                message: ui.summaryDetail(outcome.undoRecord),
              },
            }));
          }
        } catch (err) {
          console.error('[DigiKhata PDF Batch] Item failed:', res.fileName, err);
          failed += 1;
          const detail =
            err instanceof Error && err.message
              ? ui.errorSaveFailedDetail(err.message)
              : ui.errorSaveFailed;
          setCardStatus((prev) => ({
            ...prev,
            [idx]: { kind: 'error', message: detail },
          }));
          reportItems.push({
            fileName: res.fileName,
            customerName: res.customerName || res.fileName,
            outcome: 'failed',
            detail,
          });
        } finally {
          setBatchProgress({ done: k + 1, total: readyBatchItems.length });
        }
      }

      if (succeededRecords.length > 0) {
        const batchUndoRec = await saveDigiKhataPdfBatchUndo(succeededRecords);
        if (batchUndoRec) setLastImportUndo(batchUndoRec);
      }

      const skippedTotal = reportItems.filter((r) => r.outcome === 'skipped').length;
      setBatchReport({
        newSaved,
        matchedSaved,
        skipped: skippedTotal,
        failed,
        totalBalance: totalBalanceSaved,
        items: reportItems,
      });
    } finally {
      savingRef.current = false;
      setSavingIdx(null);
      setBatchSaving(false);
      setBatchProgress(null);
    }

    try {
      const freshLiveIds = await getLiveDigiKhataPdfEntryIds();
      setLivePdfEntryIds(freshLiveIds);
    } catch {
      // Ignore refresh error
    }
    if (succeededRecords.length > 0 && onDataChanged) {
      try {
        await onDataChanged();
      } catch (err) {
        console.error('[DigiKhata PDF Batch] Refresh after save failed:', err);
      }
    }
  };

  const handleUndoLastImport = async () => {
    if (!lastImportUndo || undoBusy || batchSaving) return;
    setUndoBusy(true);
    setBannerNotice(null);
    setBatchReport(null);
    try {
      const outcome = await undoLastDigiKhataPdfImport();
      if (outcome.ok) {
        setLastImportUndo(null);
        setCardStatus({});
        setBannerNotice(
          ui.undoSuccess(
            outcome.customerName,
            outcome.restoredOpeningCount,
            outcome.softDeletedRowsCount,
            outcome.removedCustomer,
            outcome.removedCustomersCount,
            outcome.batchCount
          )
        );
        const freshLiveIds = await getLiveDigiKhataPdfEntryIds().catch(() => new Set<string>());
        setLivePdfEntryIds(freshLiveIds);
        if (onDataChanged) {
          await onDataChanged();
        }
      }
    } finally {
      setUndoBusy(false);
    }
  };

  const handleCreateFakeTestCustomer = async () => {
    if (!isDev || !activeBusinessId || testBusy) return;
    setTestBusy(true);
    setBannerNotice(null);
    try {
      const { created } = await createFakeDigiKhataTestCustomer(activeBusinessId);
      if (onDataChanged) {
        await onDataChanged();
      }
      setBannerNotice(created ? ui.testCreatedMsg : ui.testUpdatedMsg);
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-[#F4F7F5] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <header className="bg-white border-b border-[#DDE5E1] px-4 py-3 flex items-center gap-3 shrink-0 shadow-2xs">
        <button
          type="button"
          onClick={onClose}
          aria-label={ui.closeAria}
          className="min-h-[42px] min-w-[42px] rounded-xl border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] flex items-center justify-center text-[#0F1F1A] shrink-0"
        >
          <BackIcon className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-base sm:text-lg font-bold text-[#0F1F1A] truncate">
            {ui.title}
          </h1>
          <p className="text-[11px] text-[#4A5D56] leading-snug">{ui.subtitle}</p>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
        <div className="max-w-3xl mx-auto space-y-4 pb-8">
          {/* Persistent Last-Import Summary & Undo Card */}
          {lastImportUndo && (
            <div className="rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-[var(--theme-primary-text)]">
                    {ui.savedSummaryHeading}
                  </p>
                  <p className="text-xs text-[var(--theme-primary-text)] leading-relaxed" dir="auto">
                    {ui.summaryDetail(lastImportUndo)}
                  </p>
                  <p className="text-[11px] text-[#047857]" dir="ltr">
                    {lastImportUndo.fileName} · {new Date(lastImportUndo.importedAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={undoBusy}
                  onClick={handleUndoLastImport}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#065F46]/30 bg-white text-xs font-bold text-[var(--theme-primary-text)] hover:bg-[#D1FAE5] inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  {undoBusy ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{undoBusy ? ui.undoing : ui.undoBtn}</span>
                </button>
              </div>
            </div>
          )}

          {/* Notice Banner (Undo / Dev test customer) */}
          {bannerNotice && (
            <div
              role="status"
              className="rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F1F1A]"
            >
              {bannerNotice}
            </div>
          )}

          {/* File Picker Card */}
          <div className="rounded-2xl bg-white border border-[#DDE5E1] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#475569]">
                {ui.offlineBadge}
              </span>
              {isDev && activeBusinessId && !lockedCustomer && (
                <button
                  type="button"
                  disabled={testBusy}
                  onClick={handleCreateFakeTestCustomer}
                  className="min-h-[34px] px-3 rounded-lg border border-dashed border-[var(--theme-primary)]/50 bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[11px] font-bold text-[var(--theme-primary-text)] inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                  <span>{testBusy ? ui.creatingTest : ui.createTestBtn}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[48px] rounded-xl bg-[var(--theme-primary)] text-white font-bold text-sm hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busy ? (
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Upload className="w-4 h-4 shrink-0" />
              )}
              <span>{busy ? ui.parsing : isSingleMode ? ui.pickSingleBtn : ui.pickBtn}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple={!isSingleMode}
              onChange={handleFilesSelected}
              className="hidden"
            />
          </div>

          {/* Empty State */}
          {!busy && results.length === 0 && (
            <div className="rounded-2xl bg-white border border-dashed border-[#CBD5E1] p-8 text-center space-y-2">
              <FileText className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-sm text-[#4A5D56]">
                {isSingleMode ? ui.emptySingleHint : ui.emptyHint}
              </p>
            </div>
          )}

          {/* Batch Final Report */}
          {batchReport && (
            <div
              role="status"
              className="rounded-2xl border border-[#CBD5E1] bg-white p-4 space-y-2.5 shadow-2xs"
            >
              <h2 className="text-sm font-bold text-[#0F1F1A]">{ui.bulkReportHeading}</h2>
              <p className="text-xs font-semibold text-[#334155]">
                {ui.bulkReportSummary(
                  batchReport.newSaved,
                  batchReport.matchedSaved,
                  batchReport.skipped,
                  batchReport.failed,
                  formatSignedBalance(batchReport.totalBalance)
                )}
              </p>
              <ul className="divide-y divide-[#EBF0EE] border border-[#E2E8F0] rounded-xl overflow-hidden text-xs">
                {batchReport.items.map((item, i) => (
                  <li
                    key={`${item.fileName}_${i}`}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-white"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#0F1F1A] truncate" dir="auto">
                        {item.customerName}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate" dir="ltr">
                        {item.fileName}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                        item.outcome === 'saved_new' || item.outcome === 'saved_match'
                          ? 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)]'
                          : item.outcome === 'failed'
                            ? 'bg-[#FEF2F2] text-[#991B1B]'
                            : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {item.outcome === 'saved_new' || item.outcome === 'saved_match'
                        ? `${ui.bulkSavedBadge} · ${item.detail}`
                        : item.outcome === 'failed'
                          ? `${ui.bulkFailedBadge} · ${item.detail}`
                          : item.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Compact Bulk List (when multiple PDFs selected) */}
          {isBulkView && (
            <section className="rounded-2xl bg-white border border-[#DDE5E1] p-4 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#0F1F1A]">
                  {ui.bulkListHeading(results.length)}
                </h2>
                <button
                  type="button"
                  disabled={
                    batchSaving ||
                    savingIdx !== null ||
                    !activeBusinessId ||
                    readyBatchItems.length === 0
                  }
                  onClick={() => {
                    if (savingRef.current || readyBatchItems.length === 0) return;
                    setBatchConfirmOpen(true);
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--theme-primary)] text-white text-xs font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {batchSaving ? (
                    <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Save className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {batchSaving && batchProgress
                      ? ui.bulkSavingProgress(batchProgress.done, batchProgress.total)
                      : ui.bulkSaveAllBtn(readyBatchItems.length)}
                  </span>
                </button>
              </div>

              <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                <table className="w-full text-xs border-collapse min-w-[640px]">
                  <thead className="bg-[#F7F9F8] border-b border-[#DDE5E1] text-[#4A5D56]">
                    <tr>
                      <th className="py-2 px-2.5 text-start font-bold">{ui.bulkColName}</th>
                      <th className="py-2 px-2.5 text-start font-bold">{ui.bulkColPhone}</th>
                      <th className="py-2 px-2.5 text-end font-bold">{ui.bulkColEntries}</th>
                      <th className="py-2 px-2.5 text-end font-bold">{ui.bulkColBalance}</th>
                      <th className="py-2 px-2.5 text-start font-bold">{ui.bulkColStatus}</th>
                      <th className="py-2 px-2.5 text-start font-bold">{ui.bulkTargetLabel}</th>
                      <th className="py-2 px-2 text-end font-bold"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF0EE]">
                    {batchItemsResolved.map((item) => {
                      const savedNow = cardStatus[item.idx]?.kind === 'success';
                      const failedNow = cardStatus[item.idx]?.kind === 'error';
                      const isExpanded = Boolean(expandedCards[item.idx]);
                      const badgeText = savedNow
                        ? ui.bulkSavedBadge
                        : failedNow
                          ? ui.bulkFailedBadge
                          : ui.bulkStatusLabels[item.status];
                      const badgeClass = savedNow
                        ? 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)]'
                        : failedNow || item.status === 'error'
                          ? 'bg-[#FEF2F2] text-[#991B1B]'
                          : item.status === 'needs_check'
                            ? 'bg-[#FFFBEB] text-[#92400E] border border-[#FCD34D]'
                            : item.status === 'ready_new' || item.status === 'ready_match'
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#F1F5F9] text-[#475569]';
                      return (
                        <tr
                          key={`bulk_${item.res.fileName}_${item.idx}`}
                          className={
                            item.status === 'needs_check' && !savedNow
                              ? 'bg-[#FFFBEB]/40'
                              : item.status === 'error'
                                ? 'bg-[#FEF2F2]/40'
                                : 'bg-white'
                          }
                        >
                          <td className="py-2 px-2.5 max-w-[160px]">
                            <p className="font-bold text-[#0F1F1A] truncate" dir="auto">
                              {item.res.customerName || '—'}
                            </p>
                            <p className="text-[10px] text-[#64748B] truncate" dir="ltr">
                              {item.res.fileName}
                            </p>
                          </td>
                          <td className="py-2 px-2.5 font-num whitespace-nowrap text-[#334155]" dir="ltr">
                            {item.res.phone || '—'}
                          </td>
                          <td className="py-2 px-2.5 font-num text-end whitespace-nowrap" dir="ltr">
                            {item.res.rows.length}
                          </td>
                          <td className="py-2 px-2.5 font-num font-semibold text-end whitespace-nowrap" dir="ltr">
                            {item.res.importable
                              ? formatSignedBalance(item.res.finalSignedBalance)
                              : '—'}
                          </td>
                          <td className="py-2 px-2.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${badgeClass}`}
                            >
                              {badgeText}
                            </span>
                            {!savedNow && item.status === 'needs_check' && item.reason && (
                              <span className="block text-[10px] font-semibold text-[#92400E] mt-0.5">
                                {ui.bulkReasonLabels[item.reason]}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 min-w-[165px]">
                            <select
                              dir="auto"
                              disabled={item.status === 'error' || batchSaving || savedNow}
                              value={item.selectedTarget}
                              onChange={(e) => handleMatchChange(item.idx, e.target.value)}
                              className="w-full min-h-[34px] rounded-lg border border-[#CBD5E1] bg-white px-2 text-[11px] font-semibold text-[#0F1F1A] disabled:opacity-50"
                            >
                              <option value={MATCH_NEEDS_CHECK}>
                                {ui.bulkNeedsCheckOption}
                              </option>
                              <option value={MATCH_NEW}>{ui.matchNew}</option>
                              <option value={MATCH_SKIP}>{ui.bulkSkipOption}</option>
                              {existingCustomers.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({formatSignedBalance(c.currentBalance)})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-2 text-end">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCards((prev) => ({
                                  ...prev,
                                  [item.idx]: !prev[item.idx],
                                }))
                              }
                              className="min-h-[32px] px-2 rounded-lg border border-[#DDE5E1] bg-white hover:bg-[#F7F9F8] text-[11px] font-semibold text-[#334155] whitespace-nowrap"
                            >
                              {isExpanded ? ui.bulkHideDetailsBtn : ui.bulkDetailsBtn}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* One Detail Card per PDF (always shown in single mode; expandable in bulk mode) */}
          {results.map((res, idx) => {
            if (isBulkView && !expandedCards[idx]) return null;
            const showRows = Boolean(expandedRows[idx]);
            const showRaw = Boolean(expandedRaw[idx]);
            const selectedMatchId = lockedCustomer
              ? lockedCustomer.id
              : (matchedCustomerIds[idx] ?? MATCH_NONE);
            const isNewCustomerSelected = !lockedCustomer && selectedMatchId === MATCH_NEW;
            const matchedCustomer = lockedCustomer
              ? (existingCustomers.find((c) => c.id === lockedCustomer.id) ?? lockedCustomer)
              : selectedMatchId !== MATCH_NONE &&
                  selectedMatchId !== MATCH_NEW &&
                  selectedMatchId !== MATCH_NEEDS_CHECK &&
                  selectedMatchId !== MATCH_SKIP
                ? (existingCustomers.find((c) => c.id === selectedMatchId) ?? null)
                : null;

            const customerImportMode = matchedCustomer?.importMode;
            const isBlockedCustomer =
              matchedCustomer !== null && customerImportMode === 'blocked';
            const isEmptyCustomer =
              matchedCustomer !== null && customerImportMode === 'empty';
            const isOpeningOnlyCustomer =
              matchedCustomer !== null &&
              (customerImportMode === 'opening_only' || customerImportMode === undefined);

            // "PDF final balance equals app balance" applies ONLY to Case 3 (opening_only).
            const appBalanceApplicable = isOpeningOnlyCustomer;
            const appBalancePassed =
              isOpeningOnlyCustomer && matchedCustomer
                ? res.finalSignedBalance === matchedCustomer.currentBalance
                : true;

            const status = cardStatus[idx];
            const showBlockedState = isBlockedCustomer && status?.kind !== 'success';
            const effectiveImportable =
              res.importable && appBalancePassed && !showBlockedState;
            const hasTargetBusiness = Boolean(activeBusinessId);
            const canSave =
              effectiveImportable &&
              hasTargetBusiness &&
              savingIdx === null &&
              !isBlockedCustomer;

            return (
              <section
                key={`${res.fileName}_${idx}`}
                className="rounded-2xl bg-white border border-[#DDE5E1] p-4 sm:p-5 space-y-4 shadow-2xs"
              >
                {/* Header + Importable Badge */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#4A5D56]">
                        {ui.editableNameLabel}
                      </label>
                      <input
                        type="text"
                        dir="auto"
                        value={res.customerName}
                        onChange={(e) => handleNameChange(idx, e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-bold text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#4A5D56]">
                        {lockedCustomer ? ui.lockedCustomerLabel : ui.matchLabel}
                      </label>
                      {lockedCustomer ? (
                        <div
                          dir="auto"
                          className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-[#F7F9F8] px-3 py-2 text-xs font-bold text-[#0F1F1A] flex items-center justify-between gap-2"
                        >
                          <bdi className="bidi-plain truncate">{matchedCustomer?.name ?? lockedCustomer.name}</bdi>
                          <span className="font-num text-[#4A5D56] shrink-0" dir="ltr">
                            {formatSignedBalance(matchedCustomer?.currentBalance ?? lockedCustomer.currentBalance)}
                          </span>
                        </div>
                      ) : (
                        <select
                          dir="auto"
                          value={selectedMatchId}
                          onChange={(e) => handleMatchChange(idx, e.target.value)}
                          className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F1F1A] focus:outline-none focus:border-[var(--theme-primary)]"
                        >
                          <option value={MATCH_NONE}>{ui.matchNone}</option>
                          <option value={MATCH_NEEDS_CHECK}>{ui.bulkNeedsCheckOption}</option>
                          <option value={MATCH_NEW}>{ui.matchNew}</option>
                          <option value={MATCH_SKIP}>{ui.bulkSkipOption}</option>
                          {existingCustomers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({formatSignedBalance(c.currentBalance)})
                            </option>
                          ))}
                        </select>
                      )}
                      {isNewCustomerSelected && (
                        <p className="text-[11px] font-medium text-[var(--theme-primary-text)]">
                          {ui.newCustomerHint}
                        </p>
                      )}
                      {isEmptyCustomer && (
                        <p className="text-[11px] font-medium text-[var(--theme-primary-text)]">
                          {ui.emptyTargetHint}
                        </p>
                      )}
                      {showBlockedState && (
                        <p
                          role="alert"
                          className="text-[11px] font-bold text-[#991B1B]"
                        >
                          {ui.errorBlockedHint}
                        </p>
                      )}
                    </div>

                    <p className="text-[11px] text-[#64748B] truncate" dir="ltr">
                      {res.fileName}
                      {res.pageCount > 0 ? ` · ${res.pageCount}p` : ''}
                    </p>
                    {res.phone && (
                      <p className="text-xs text-[#334155]">
                        <span>{ui.phoneLabel}: </span>
                        <strong className="font-num" dir="ltr">
                          {res.phone}
                        </strong>
                      </p>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold shrink-0 ${
                      effectiveImportable
                        ? 'bg-[var(--theme-primary-soft)] border-[var(--theme-primary-border)] text-[var(--theme-primary-text)]'
                        : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                    }`}
                  >
                    {effectiveImportable ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{effectiveImportable ? ui.importableYes : ui.importableNo}</span>
                  </span>
                </div>

                {/* Parse Error Banner */}
                {res.parseError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#991B1B]"
                  >
                    {res.parseError}
                  </div>
                )}

                {/* Parsed Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.entriesLabel}</p>
                    <p className="text-sm font-bold font-num text-[#0F1F1A] mt-0.5" dir="ltr">
                      {res.rows.length}
                      {res.declaredEntriesCount !== null ? ` / ${res.declaredEntriesCount}` : ''}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.totalGaveLabel}</p>
                    <p className="text-sm font-bold font-num text-[#B91C1C] mt-0.5" dir="ltr">
                      Rs {res.parsedTotalDebit.toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.totalGotLabel}</p>
                    <p className="text-sm font-bold font-num text-[var(--theme-primary)] mt-0.5" dir="ltr">
                      Rs {res.parsedTotalCredit.toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.finalBalanceLabel}</p>
                    <p className="text-sm font-bold font-num text-[#0F1F1A] mt-0.5" dir="ltr">
                      {formatSignedBalance(res.finalSignedBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5 col-span-2">
                    <p className="text-[#64748B]">{ui.dateRangeLabel}</p>
                    <p className="text-sm font-bold font-num text-[#0F1F1A] mt-0.5" dir="ltr">
                      {res.firstDate && res.lastDate
                        ? `${res.firstDate}  →  ${res.lastDate}`
                        : '—'}
                    </p>
                  </div>

                  {/* PDF Summary Box Values */}
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.openingSummaryLabel}</p>
                    <p
                      className={`text-xs font-bold font-num mt-0.5 ${
                        res.openingBalance === null ? 'text-[#B91C1C]' : 'text-[#0F1F1A]'
                      }`}
                      dir="ltr"
                    >
                      {res.openingBalance === null
                        ? ui.notFound
                        : formatSignedBalance(res.openingBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.debitSummaryLabel}</p>
                    <p
                      className={`text-xs font-bold font-num mt-0.5 ${
                        res.totalDebitSummary === null ? 'text-[#B91C1C]' : 'text-[#0F1F1A]'
                      }`}
                      dir="ltr"
                    >
                      {res.totalDebitSummary === null
                        ? ui.notFound
                        : `Rs ${res.totalDebitSummary.toLocaleString('en-US')}`}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5">
                    <p className="text-[#64748B]">{ui.creditSummaryLabel}</p>
                    <p
                      className={`text-xs font-bold font-num mt-0.5 ${
                        res.totalCreditSummary === null ? 'text-[#B91C1C]' : 'text-[#0F1F1A]'
                      }`}
                      dir="ltr"
                    >
                      {res.totalCreditSummary === null
                        ? ui.notFound
                        : `Rs ${res.totalCreditSummary.toLocaleString('en-US')}`}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F9F8] border border-[#E2E8F0] p-2.5 col-span-2 sm:col-span-3">
                    <p className="text-[#64748B]">{ui.netSummaryLabel}</p>
                    <p
                      className={`text-xs font-bold font-num mt-0.5 ${
                        res.netBalanceSummary === null ? 'text-[#B91C1C]' : 'text-[#0F1F1A]'
                      }`}
                      dir="ltr"
                    >
                      {res.netBalanceSummary === null
                        ? ui.notFound
                        : formatSignedBalance(res.netBalanceSummary)}
                    </p>
                  </div>
                </div>

                {/* Checks List */}
                {res.checks.length > 0 && (
                  <div className="space-y-1.5">
                    <h2 className="text-xs font-bold text-[#4A5D56]">{ui.checksHeading}</h2>
                    <ul className="divide-y divide-[#EBF0EE] border border-[#E2E8F0] rounded-xl overflow-hidden">
                      {res.checks.map((chk) => (
                        <li
                          key={chk.id}
                          className={`px-3 py-2 flex items-start gap-2 text-xs ${
                            chk.passed ? 'bg-white' : 'bg-[#FEF2F2]/60'
                          }`}
                        >
                          {chk.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-[var(--theme-primary)] shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-semibold ${
                                chk.passed ? 'text-[#0F1F1A]' : 'text-[#991B1B]'
                              }`}
                            >
                              {ui.checkLabels[chk.id] || chk.id}
                            </p>
                            <p
                              className={`text-[11px] break-words ${
                                chk.passed ? 'text-[#4A5D56]' : 'text-[#B91C1C]'
                              }`}
                              dir="ltr"
                            >
                              {chk.detail}
                            </p>
                          </div>
                        </li>
                      ))}

                      {/* App Balance Check */}
                      <li
                        className={`px-3 py-2 flex items-start gap-2 text-xs ${
                          !appBalanceApplicable
                            ? 'bg-[#F8FAFC]'
                            : appBalancePassed
                              ? 'bg-white'
                              : 'bg-[#FEF2F2]/60'
                        }`}
                      >
                        {!appBalanceApplicable ? (
                          <MinusCircle className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" />
                        ) : appBalancePassed ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--theme-primary)] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-semibold ${
                              !appBalanceApplicable
                                ? 'text-[#64748B]'
                                : appBalancePassed
                                  ? 'text-[#0F1F1A]'
                                  : 'text-[#991B1B]'
                            }`}
                          >
                            {ui.appBalanceCheckLabel}
                          </p>
                          {!appBalanceApplicable ? (
                            <p className="text-[11px] text-[#64748B]">{ui.notApplicable}</p>
                          ) : appBalancePassed ? (
                            <p className="text-[11px] text-[#4A5D56] font-num" dir="ltr">
                              {ui.appBalancePdfPrefix}: {formatSignedBalance(res.finalSignedBalance)} ·{' '}
                              {ui.appBalanceCurrentPrefix}:{' '}
                              {formatSignedBalance(matchedCustomer.currentBalance)}
                            </p>
                          ) : (
                            <p
                              className="text-[11px] font-bold text-[#B91C1C] font-num"
                              dir="ltr"
                            >
                              {ui.appBalancePdfPrefix}: {formatSignedBalance(res.finalSignedBalance)} ≠{' '}
                              {ui.appBalanceCurrentPrefix}:{' '}
                              {formatSignedBalance(matchedCustomer.currentBalance)}
                            </p>
                          )}
                        </div>
                      </li>
                    </ul>
                  </div>
                )}

                {/* Target Business */}
                <p
                  className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                    hasTargetBusiness
                      ? 'bg-[#F7F9F8] border-[#DDE5E1] text-[#0F1F1A]'
                      : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                  }`}
                >
                  {hasTargetBusiness ? (
                    <>
                      {ui.targetBusinessLabel}:{' '}
                      <bdi className="font-bold">{activeBusinessName || activeBusinessId}</bdi>
                    </>
                  ) : (
                    ui.noBusinessSelected
                  )}
                </p>

                {/* Actions: Save Import + Toggles */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canSave}
                    onClick={() => {
                      if (savingRef.current) return;
                      if (!hasTargetBusiness) {
                        setCardStatus((prev) => ({
                          ...prev,
                          [idx]: { kind: 'error', message: ui.noBusinessSelected },
                        }));
                        return;
                      }
                      if (isNewCustomerSelected) {
                        const trimmedName = res.customerName.trim();
                        if (!trimmedName) {
                          setCardStatus((prev) => ({
                            ...prev,
                            [idx]: { kind: 'error', message: ui.errorInvalidCustomerName },
                          }));
                          return;
                        }
                        const duplicateMatches = findDuplicateCustomersForNew(
                          trimmedName,
                          res.phone || '',
                          existingCustomers
                        );
                        setPendingConfirm({
                          idx,
                          res,
                          mode: 'new_customer',
                          newCustomerName: trimmedName,
                          newCustomerPhone: (res.phone || '').trim(),
                          duplicateMatches,
                        });
                        return;
                      }
                      if (!matchedCustomer) {
                        setCardStatus((prev) => ({
                          ...prev,
                          [idx]: {
                            kind: 'error',
                            message: ui.errorNoCustomerSelected,
                          },
                        }));
                        return;
                      }
                      if (isBlockedCustomer) {
                        setCardStatus((prev) => ({
                          ...prev,
                          [idx]: {
                            kind: 'error',
                            message: ui.errorBlockedHint,
                          },
                        }));
                        return;
                      }
                      setPendingConfirm({
                        idx,
                        res,
                        mode: isEmptyCustomer ? 'empty_customer' : 'replace_opening',
                        customer: matchedCustomer,
                      });
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-[var(--theme-primary)] text-white text-xs font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {savingIdx === idx ? (
                      <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Save className="w-4 h-4 shrink-0" />
                    )}
                    <span>{savingIdx === idx ? ui.saving : ui.saveBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRows((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F7F9F8] text-xs font-bold text-[#0F1F1A] inline-flex items-center gap-1.5"
                  >
                    {showRows ? (
                      <ChevronUp className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    )}
                    <span>{showRows ? ui.hideRows : ui.showRows}</span>
                    <span className="font-num text-[#64748B]">({res.rows.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRaw((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="min-h-[36px] px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[11px] font-semibold text-[#475569] inline-flex items-center gap-1"
                  >
                    {showRaw ? (
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{showRaw ? ui.hideRawLines : ui.showRawLines}</span>
                  </button>
                </div>

                {/* Per-Card Save Status Message (directly below Save import button) */}
                {status && (
                  <div
                    role={status.kind === 'error' ? 'alert' : 'status'}
                    aria-live="polite"
                    className={`rounded-xl border p-3 text-xs font-semibold flex items-start gap-2 ${
                      status.kind === 'success'
                        ? 'border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary-text)]'
                        : status.kind === 'already'
                          ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]'
                          : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  >
                    {status.kind === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[var(--theme-primary)]" />
                    ) : status.kind === 'already' ? (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                    )}
                    <span dir="auto">{status.message}</span>
                  </div>
                )}

                {/* Rows Table */}
                {showRows && (
                  <div className="border border-[#DDE5E1] rounded-xl overflow-x-auto">
                    {res.rows.length === 0 ? (
                      <p className="p-4 text-xs text-[#64748B] text-center">
                        {ui.noRowsFound}
                      </p>
                    ) : (
                      <table className="w-full text-xs border-collapse min-w-[540px]">
                        <thead className="bg-[#F7F9F8] border-b border-[#DDE5E1] text-[#4A5D56]">
                          <tr>
                            <th className="py-2 px-2.5 text-start font-bold">{ui.colNo}</th>
                            <th className="py-2 px-2.5 text-start font-bold">{ui.colDate}</th>
                            <th className="py-2 px-2.5 text-start font-bold">{ui.colDetails}</th>
                            <th className="py-2 px-2.5 text-end font-bold">{ui.colGave}</th>
                            <th className="py-2 px-2.5 text-end font-bold">{ui.colGot}</th>
                            <th className="py-2 px-2.5 text-end font-bold">{ui.colBalance}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBF0EE]">
                          {res.rows.map((row) => (
                            <tr
                              key={`${row.rowNumber}_${row.date}`}
                              className={row.methodMismatch ? 'bg-[#FEF2F2]' : 'bg-white'}
                            >
                              <td className="py-2 px-2.5 font-num font-semibold" dir="ltr">
                                {row.rowNumber}
                              </td>
                              <td className="py-2 px-2.5 font-num whitespace-nowrap" dir="ltr">
                                {row.date}
                              </td>
                              <td className="py-2 px-2.5 break-words max-w-[200px]">
                                <bdi className="bidi-plain">{row.details || ''}</bdi>
                                {row.methodMismatch && (
                                  <span className="block text-[10px] font-bold text-[#B91C1C]">
                                    {ui.mismatchHint}
                                  </span>
                                )}
                              </td>
                              <td
                                className="py-2 px-2.5 text-end font-num font-semibold text-[#B91C1C] whitespace-nowrap"
                                dir="ltr"
                              >
                                {row.youGave > 0 ? row.youGave.toLocaleString('en-US') : ''}
                              </td>
                              <td
                                className="py-2 px-2.5 text-end font-num font-semibold text-[var(--theme-primary)] whitespace-nowrap"
                                dir="ltr"
                              >
                                {row.youGot > 0 ? row.youGot.toLocaleString('en-US') : ''}
                              </td>
                              <td
                                className="py-2 px-2.5 text-end font-num whitespace-nowrap text-[#0F1F1A]"
                                dir="ltr"
                              >
                                {row.balanceDisplay}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {/* Raw Lines Debug Box */}
                {showRaw && (
                  <pre
                    dir="ltr"
                    className="max-h-72 overflow-auto rounded-xl border border-[#CBD5E1] bg-[#0F172A] text-[#E2E8F0] p-3 text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-words"
                  >
                    {[
                      ui.rawSummaryHeading,
                      ...(res.rawSummaryLines.length > 0 ? res.rawSummaryLines : ['—']),
                      '',
                      ui.rawAllHeading,
                      ...(res.rawLines.length > 0 ? res.rawLines : ['—']),
                    ].join('\n')}
                  </pre>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* In-App Confirmation Dialog */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            dir={dir}
            className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] p-5 shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-[#0F1F1A]">{ui.confirmTitle}</h3>
            {pendingConfirm.mode === 'new_customer' &&
              pendingConfirm.duplicateMatches.length > 0 && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                  <span dir="auto">
                    {ui.duplicateWarning(
                      pendingConfirm.duplicateMatches
                        .map((c) => (c.phone ? `${c.name} (${c.phone})` : c.name))
                        .join(', ')
                    )}
                  </span>
                </div>
              )}
            <p className="text-xs sm:text-sm text-[#334155] leading-relaxed whitespace-pre-line" dir="auto">
              {ui.confirmBody(
                activeBusinessName || activeBusinessId || '',
                pendingConfirm.mode === 'new_customer'
                  ? pendingConfirm.newCustomerName
                  : pendingConfirm.customer.name,
                pendingConfirm.res.fileName,
                pendingConfirm.res.rows.length,
                formatSignedBalance(pendingConfirm.res.finalSignedBalance),
                pendingConfirm.mode
              )}
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={savingIdx !== null}
                onClick={() => {
                  if (savingRef.current) return;
                  void handleSaveImport(pendingConfirm);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingIdx !== null ? (
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Save className="w-4 h-4 shrink-0" />
                )}
                <span>{savingIdx !== null ? ui.saving : ui.confirmBtn}</span>
              </button>
              <button
                type="button"
                disabled={savingIdx !== null}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-50"
              >
                {ui.cancelBtn}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Batch Confirmation Dialog */}
      {batchConfirmOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            dir={dir}
            className="w-full max-w-md rounded-2xl bg-white border border-[#DDE5E1] p-5 shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-[#0F1F1A]">{ui.bulkConfirmTitle}</h3>
            <p
              className="text-xs sm:text-sm text-[#334155] leading-relaxed whitespace-pre-line font-semibold"
              dir="auto"
            >
              {ui.bulkConfirmSummary(
                readyNewItems.length,
                readyMatchItems.length,
                skippedBatchItems.length,
                formatSignedBalance(readyTotalBalance)
              )}
            </p>
            {needsCheckItems.length > 0 && (
              <div
                role="status"
                className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                <span>{ui.bulkNeedsCheckNote(needsCheckItems.length)}</span>
              </div>
            )}
            {bulkDuplicateWarnings.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                <span dir="auto">
                  {ui.duplicateWarning(
                    bulkDuplicateWarnings
                      .map((w) => w.name)
                      .join(', ')
                  )}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={batchSaving}
                onClick={() => {
                  if (savingRef.current) return;
                  void handleSaveAllReady();
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[var(--theme-primary)] text-white text-sm font-bold hover:bg-[var(--theme-primary-dark)] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>{ui.confirmBtn}</span>
              </button>
              <button
                type="button"
                disabled={batchSaving}
                onClick={() => setBatchConfirmOpen(false)}
                className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-50"
              >
                {ui.cancelBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
