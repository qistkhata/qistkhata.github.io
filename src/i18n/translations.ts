import type { Language, PaymentMethod } from '../types/models';

/**
 * ============================================================================
 * ROMAN URDU SPELLING GLOSSARY (used consistently across the entire app)
 * ============================================================================
 * - Home               -> Home
 * - Customers          -> Customers / Customer
 * - I Gave             -> Maine Diya
 * - I Got              -> Mujhe Mila
 * - Cash               -> Cash (Naqd)
 * - Installment        -> Qist / Iqsat
 * - Remaining Balance  -> Baqaya Raqam
 * - Previous Balance   -> Pichla Baqaya
 * - Total Due Now      -> Ab Kul Baqaya
 * - Overdue            -> Zaaid-ul-Mead (Late)
 * - Due Today          -> Aaj Ki Qist
 * - Advance            -> Advance
 * - Customer Ledger    -> Customer Khata
 * - Receipt            -> Raseed
 * - Reports            -> Reports
 * - Settings           -> Settings
 * - Business           -> Karobar
 * - Guarantor          -> Zamin
 * - CNIC               -> CNIC / Shanakhti Card
 * - Backup             -> Backup
 * - Restore            -> Bahal Karein
 */

export const LANGUAGE_OPTIONS: Array<{
  code: Language;
  shortLabel: string;
  fullLabel: string;
  dir: 'rtl' | 'ltr';
}> = [
  { code: 'ur', shortLabel: 'اردو', fullLabel: 'اردو (Urdu)', dir: 'rtl' },
  { code: 'roman', shortLabel: 'Roman', fullLabel: 'Roman Urdu', dir: 'ltr' },
  { code: 'en', shortLabel: 'EN', fullLabel: 'English', dir: 'ltr' },
  { code: 'ps', shortLabel: 'پښتو', fullLabel: 'پښتو', dir: 'rtl' },
];

export function getLanguageDir(lang: Language): 'rtl' | 'ltr' {
  return lang === 'ur' || lang === 'ps' ? 'rtl' : 'ltr';
}

export interface TranslationStrings {
  appDefaultName: string;
  logoAriaLabel: string;
  loadingApp: string;
  offlineBanner: string;
  close: string;
  cancel: string;
  save: string;
  saving: string;
  pleaseWait: string;
  back: string;
  edit: string;
  delete: string;
  understood: string;
  noneDash: string;
  neverBackedUp: string;

  backNav: {
    pressAgainToExit: string;
    discardTitle: string;
    discardMessage: string;
    discardConfirmBtn: string;
    keepEditingBtn: string;
    invalidDateRange: (minYear: number, maxYear: number) => string;
  };

  simpleCash: {
    shopTypeLabel: string;
    shopTypeHelp: string;
    shopTypeActiveBusiness: (name: string) => string;
    shopTypeInstallment: string;
    shopTypeInstallmentDesc: string;
    shopTypeCashSimple: string;
    shopTypeCashSimpleDesc: string;
    shopTypeSavedToast: string;
    newBillBtn: string;
    title: string;
    billAmountLabel: string;
    addItemsBtn: string;
    editItemsBtn: string;
    itemsCountBadge: (n: number) => string;
    receivedAmountLabel: string;
    receivedFullHint: string;
    receivedPartialHint: (unpaid: string) => string;
    receivedUnpaidHint: (unpaid: string) => string;
    autoFilledHint: string;
    customerLabel: string;
    customerOptionalHint: string;
    customerRequiredHint: string;
    noCustomerCashLabel: string;
    chooseCustomerBtn: string;
    createCustomerBtn: string;
    changeCustomerBtn: string;
    clearCustomerBtn: string;
    optionalCostLabel: string;
    profitPreview: (profit: string) => string;
    lossPreview: (loss: string) => string;
    noteLabel: string;
    notePlaceholder: string;
    dateLabel: string;
    saveBillBtn: string;
    savingBtn: string;
    paidFullBadge: string;
    paidPartialBadge: string;
    unpaidBadge: string;
    unpaidLabel: string;
    cashCustomerName: string;
    cashCustomerBadge: string;
    cashCustomerLockedHint: string;
    errAmountRequired: string;
    errReceivedNegative: string;
    errReceivedExceedsBill: string;
    errCustomerRequiredForCredit: string;
    pickCustomerTitle: string;
    searchCustomerPlaceholder: string;
    noCustomersFound: string;
  };

  shortcuts: {
    title: string;
    subtitle: string;
    note: string;
    tabLabel: string;
    arrowsLabel: string;
    enterLabel: string;
    escLabel: string;
    searchLabel: string;
    newBillLabel: string;
    newCustomerLabel: string;
    gaveGotLabel: string;
    helpLabel: string;
    sectionsHeading: string;
    numpadSlashHint: string;
    gaveFormHeading: string;
  };

  license: {
    title: string;
    subtitle: string;
    deviceCodeLabel: string;
    copyBtn: string;
    copiedBtn: string;
    copyFailed: string;
    activationCodeLabel: string;
    activationCodePlaceholder: string;
    activateBtn: string;
    checkingBtn: string;
    errEmpty: string;
    errInvalid: string;
    safeDataNote: string;
    downloadBackupBtn: string;
    backupDownloaded: string;
    backupFailed: string;
  };

  months: [
    string, string, string, string, string, string,
    string, string, string, string, string, string
  ];
  paymentMethods: Record<PaymentMethod, string>;

  nav: {
    dashboard: string;
    customers: string;
    suppliers: string;
    stock: string;
    wallet: string;
    calculator: string;
    reports: string;
    settings: string;
  };

  business: {
    firstLaunchTitle: string;
    firstLaunchSubtitle: string;
    businessNameLabel: string;
    businessNamePlaceholder: string;
    startBtn: string;
    errNameRequired: string;
    switcherTitle: string;
    addNewBusinessBtn: string;
    addBusinessModalTitle: string;
    editBusinessModalTitle: string;
    phoneLabel: string;
    phonePlaceholder: string;
    addressLabel: string;
    addressPlaceholder: string;
    activeDetailsHeading: string;
    saveDetailsBtn: string;
    customersCount: (n: number) => string;
    activeBadge: string;
    allBusinessesToggle: string;
    allBusinessesTitle: string;
    allBusinessesReceivable: string;
    allBusinessesMonthCollection: string;
    allBusinessesCount: (n: number) => string;
    manageTitle: string;
    manageDesc: string;
    renameBtn: string;
    deleteBtn: string;
    deleteTitle: string;
    deleteMessage: (name: string, customersCount: number) => string;
    deleteConfirmBtn: string;
    cannotDeleteLast: string;
  };

  pwa: {
    installShort: string;
    installFull: string;
    alreadyInstalled: string;
    guideTitle: string;
    iosSteps: [string, string, string];
    androidSteps: [string, string, string];
    iosBannerTitle: string;
    iosBannerBody: string;
    iosBannerGuideBtn: string;
    iosBannerDismissLabel: string;
    iosOpenInSafariNote: string;
    iosGuideHeading: string;
    androidGuideHeading: string;
    iosStep1Title: string;
    iosStep1Desc: string;
    iosStep2Title: string;
    iosStep2Desc: string;
    iosStep3Title: string;
    iosStep3Desc: string;
    shareIconLabel: string;
    addToHomeLabel: string;
    addConfirmLabel: string;
    showGuideBtn: string;
    hideGuideBtn: string;
    updateReadyText: string;
    refreshBtn: string;
    updateScreenTitle: string;
    updateScreenMessage: string;
    updateNowBtn: string;
    updateLaterBtn: string;
    updatingBtn: string;
    updateFailedTitle: string;
    updateFailedMessage: string;
    tryAgainBtn: string;
    continueBtn: string;
    inAppBrowserHeading: string;
    inAppBrowserNote: string;
    inAppSteps: [string, string, string];
    androidFallbackNote: string;
  };

  pin: {
    enterSubtitle: string;
    wrongPin: string;
    backspaceLabel: string;
  };

  dashboard: {
    restoreFromGoogleBtn: string;
    checkingDrive: string;
    lastBackupLabel: string;
    connectedAsLabel: string;
    backupNow: string;
    backupRunning: string;
    savingBackup: string;
    syncStatusOffline: string;
    syncStatusSynced: string;
    noBackupYetTitle: string;
    daysSinceBackupTitle: (days: number) => string;
    backupWarningBody: string;
    entriesReminderTitle: (count: number) => string;
    entriesReminderBody: string;
    searchCustomersLabel: string;
    addNewCustomer: string;
    viewCustomersBtn: string;
    kpiOutstanding: string;
    customersWithBalance: (count: number) => string;
    kpiMonthCollection: string;
    paymentsCount: (count: number) => string;
    kpiDueToday: string;
    dueTodayCount: (count: number) => string;
    kpiOverdue: string;
    overdueCount: (count: number) => string;
    emptyTitle: string;
    emptyBody: string;
    emptyAddCustomerBtn: string;
    todayDueHeading: (count: number) => string;
    noDueToday: string;
    monthlyPlanLine: (monthly: string, total: string) => string;
    gotBtn: string;
    reminderBtn: string;
    overdueHeading: (count: number) => string;
    noOverdue: string;
    daysLateLine: (days: number, dateStr: string) => string;
    overdueMissedLine: (days: number, missed: number, dateStr: string) => string;
    billCalculatorBtn: string;
    suppliersBtn: string;
    financialOverviewHeading: string;
    selectedMonthLabel: string;
    kpiMonthlyProfit: string;
    kpiProfitExplain: string;
    kpiSalesExplain: string;
    salesWithoutCostNote: (count: number) => string;
    costNotEnteredForSales: (count: number) => string;
    noCostSalesYet: string;
    kpiMarkupProfitSub: (markup: string) => string;
    kpiNetMarginSub: string;
    kpiMonthSales: string;
    kpiAllTimeSalesSub: (amt: string) => string;
    kpiMonthPurchases: string;
    kpiAllTimePurchasesSub: (amt: string) => string;
    kpiTotalPayables: string;
    suppliersWithBalance: (count: number) => string;
    kpiMonthlyDue: string;
    periodThisMonth: string;
    periodAllTime: string;
    totalProfitBeforeExpensesLabel: string;
    totalSalesPeriodLabel: string;
    totalPurchasesPeriodLabel: string;
    salesWithoutCostAmountLine: (amount: string) => string;
    noCostSalesPeriod: string;
    expectedProfitCardSub: string;
  };

  customers: {
    title: string;
    totalReceivableLabel: string;
    exportListPdfBtn: string;
    exportingPdf: string;
    addNewBtn: string;
    searchPlaceholder: string;
    clearSearchLabel: string;
    foundCount: (shown: number, total: number) => string;
    filterAll: string;
    filterOwing: string;
    filterOverdue: string;
    sortLabel: string;
    sortRecent: string;
    sortName: string;
    sortHighest: string;
    emptyNone: string;
    emptyNoMatch: string;
    addFromSearchBtn: (query: string) => string;
    settledLabel: string;
    creditLabel: string;
    lastActivityPrefix: string;
    noActivityYet: string;
    overdueTag: (days: number) => string;
    overdueMissedTag: (days: number, missed: number) => string;
    dueTodayTag: string;
    monthlyShort: (amt: string) => string;
    nextDueShort: (date: string) => string;
    calculatorShortcutBtn: string;
    modalAddTitle: string;
    modalEditTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    cnicLabel: string;
    cnicPlaceholder: string;
    addressLabel: string;
    addressPlaceholder: string;
    guarantorNameLabel: string;
    guarantorNamePlaceholder: string;
    guarantorPhoneLabel: string;
    guarantorPhonePlaceholder: string;
    errNameRequired: string;
    pickFromContactsBtn: string;
    pdfListTitle: string;
    pdfColCustomer: string;
    pdfColPhone: string;
    pdfColNextDue: string;
    pdfColBalance: string;
    duplicateWarningMessage: (name: string) => string;
    duplicateOpenBtn: string;
    duplicateAddAnywayBtn: string;
  };

  ledger: {
    totalBalanceLabel: string;
    advanceBalanceLabel: string;
    creditBalanceLabel: string;
    settledBadge: string;
    creditBadge: string;
    advanceBadge: string;
    youWillGet: string;
    youWillGive: string;
    advanceNoReminderNeeded: string;
    settledNoReminderNeeded: string;
    reportPdfBtn: string;
    importPdfBtn: string;
    shareImageBtn: string;
    preparingImage: string;
    reminderBtn: string;
    callBtn: string;
    smsBtn: string;
    changeDueDateBtn: string;
    editBillBtn: string;
    editPlanLink: string;
    setDueDateBtn: string;
    monthlyPlanLabel: string;
    nextDueDateLabel: string;
    udhaarDueDateLabel: string;
    noPlanSet: string;
    combinedPlanEven: (total: string, months: number, monthly: string) => string;
    combinedPlanWithLast: (
      total: string,
      months: number,
      monthly: string,
      last: string
    ) => string;
    combinedPlanSingle: (total: string, amount: string) => string;
    activePlansHeading: (count: number) => string;
    savedPlanLabel: string;
    planRemainingLabel: string;
    planMonthsLeft: (months: number) => string;
    unplannedDebtLabel: string;
    planModalTitle: string;
    udhaarDueDateModalTitle: string;
    planSelectLabel: string;
    planMonthlyInputLabel: string;
    planDueDateInputLabel: string;
    udhaarDueDateInputLabel: string;
    planClearDueDate: string;
    overdueSinceLine: (amount: string, date: string) => string;
    dueTodayAmountLine: (amount: string) => string;
    entriesHeading: (count: number) => string;
    noEntries: string;
    entryGaveInstallment: string;
    entryGaveCash: string;
    entryGaveUdhaar: string;
    udhaarLabel: string;
    udhaarSingleLabel: string;
    udhaarDueLabel: string;
    entryGot: string;
    entryAdvance: string;
    runningBalanceLabel: string;
    iGaveBtn: string;
    iGotBtn: string;
    colDate: string;
    colDetail: string;
    colGave: string;
    colGot: string;
    colBalance: string;
    totalDueNowLabel: string;
    phonePrefix: string;
    cnicPrefix: string;
    addressPrefix: string;
    guarantorPrefix: string;
    deleteCustomerLabel: string;
    deleteTitle: string;
    deleteMessage: (name: string) => string;
    deleteConfirmBtn: string;
    deleteEntryTitle: string;
    deleteEntryMessage: string;
    editEntryTitle: string;
    editEntryAmountLabel: string;
    editEntryNoteLabel: string;
    editEntryDateLabel: string;
    editEntryConfirmTitle: string;
    editEntryConfirmMessage: (amount: string, date: string) => string;
    editEntryConfirmBtn: string;
    editEntryErrAmount: string;
    noPhoneForCall: string;
    receiptAction: string;
    feedbackShared: string;
    feedbackDownloaded: string;
    printSubtitle: string;
    datePrefix: string;
    costNotEnteredBadge: string;
    importedBadge: string;
    installmentsTag: string;
    khataSettledLine: string;
    totalGaveLabel: string;
    totalGotLabel: string;
    cashSalesNote: (amount: string) => string;
    noDueDateSet: string;
    overdueDetail: (days: number, missed: number) => string;
  };

  gaveSheet: {
    title: string;
    amountLabel: string;
    amountPlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    entryDatePrefix: string;
    modeCash: string;
    modeCashDesc: string;
    modeUdhaar: string;
    modeUdhaarDesc: string;
    modeInstallments: string;
    modeInstallmentsDesc: string;
    udhaarPromiseDateLabel: string;
    udhaarNoPromiseDate: string;
    udhaarSetDateLink: string;
    udhaarClearDateLink: string;
    udhaarSummaryWithDate: (amount: string, date: string) => string;
    udhaarSummaryNoDate: (amount: string) => string;
    advanceLabel: string;
    advancePlaceholder: string;
    monthlyLabel: string;
    monthlyPlaceholder: string;
    liveSummaryEven: (remaining: string, months: number, regAmt: string) => string;
    liveSummaryMulti: (
      remaining: string,
      months: number,
      regCount: number,
      regAmt: string,
      lastAmt: string
    ) => string;
    liveSummarySingle: (remaining: string, amount: string) => string;
    liveSummaryPaidFull: string;
    longPlanWarning: (months: number, years: number, remMonths: number) => string;
    previousBalanceNotice: (prev: string, added: string, total: string) => string;
    firstDueDatePrefix: string;
    changeDateLink: string;
    hideDateLink: string;
    saveCashBtn: string;
    saveUdhaarBtn: string;
    saveInstallmentBtn: string;
    editHeaderTitle: (amount: string, name: string) => string;
    saveChangesBtn: string;
    saleTypeLockedHint: string;
    errAmountRequired: string;
    errAdvanceTooHigh: string;
    errMonthlyRequired: string;
    costPriceLabel: string;
    costPricePlaceholder: string;
    profitPreview: (profit: string) => string;
    headerLiveTitle: (amount: string, name: string) => string;
    addNotePrompt: string;
    clearAmountAria: string;
    moreDetailsLabel: string;
    noteRowLabel: string;
    dateRowLabel: string;
  };

  gotSheet: {
    title: string;
    currentBalanceLabel: string;
    amountLabel: string;
    amountPlaceholder: string;
    quickMonthlyBtn: (amt: string) => string;
    quickFullBtn: (amt: string) => string;
    noteLabel: string;
    notePlaceholder: string;
    methodLabel: string;
    dateLabel: string;
    changeDateLink: string;
    nextDueAdvanceHint: (newDate: string) => string;
    balanceAfterLabel: string;
    creditAfterLabel: string;
    overpayTitle: string;
    overpayMessage: (creditAmt: string) => string;
    overpayConfirmBtn: string;
    saveBtn: string;
    errAmountRequired: string;
    headerLiveTitle: (amount: string, name: string) => string;
    addNotePrompt: string;
  };

  billModal: {
    titleSale: string;
    titlePayment: string;
    savedSuccess: string;
    doneBtn: string;
    itemsLabel: string;
    itemNoteLabel: string;
    previousBalance: string;
    thisSale: string;
    paymentReceived: string;
    totalDueNow: string;
    customerCredit: string;
    monthlyInstallmentLabel: string;
    remainingMonthsLabel: string;
    remainingMonthsCount: (months: number) => string;
    remainingMonthsBreakdown: (
      regularCount: number,
      monthly: string,
      totalMonths: number,
      lastDifferent?: string
    ) => string;
    remainingMonthsValue: (
      months: number,
      monthly: string,
      lastDifferent?: string
    ) => string;
    nextDueDateLabel: string;
    cashSaleNoBalanceChange: string;
    receiptLangLabel: string;
    shareImageBtn: string;
    shareImageShort: string;
    sharePdfShort: string;
    downloadImageBtn: string;
    sendWhatsAppBtn: string;
    sendWhatsAppShort: string;
    preparingReceipt: string;
    feedbackShared: string;
    feedbackDownloaded: string;
    paperSizeLabel: string;
    paperA4: string;
    paper80mm: string;
    paper58mm: string;
    printPdfBtn: string;
    printPdfShort: string;
    invoiceBadgeSale: string;
    invoiceBadgePayment: string;
    colItem: string;
    colQtyRate: string;
    colTotal: string;
    thermalPrinterTitle: string;
    connectBluetoothBtn: string;
    connectUsbBtn: string;
    disconnectPrinterBtn: string;
    printThermalBtn: string;
    printingThermalBtn: string;
    printerConnectedStatus: (name: string) => string;
    printerUnsupportedFallback: string;
    printerNoWritableService: string;
    printerConnectFailed: string;
    printerPrintSuccess: string;
    printerPrintFailed: string;
    printFallbackToImage: string;
  };

  itemsSheet: {
    rowLabel: string;
    rowEmptyHint: string;
    rowSummary: (count: number, total: string) => string;
    moreItemsSuffix: (extra: number) => string;
    title: string;
    itemNameLabel: string;
    itemNamePlaceholder: string;
    qtyLabel: string;
    unitPriceLabel: string;
    lineTotalLabel: string;
    addAnotherBtn: string;
    useTotalBtn: (total: string) => string;
    saveItemsBtn: string;
    grandTotalLabel: string;
    removeItemAria: string;
    errEmptyItems: string;
    mismatchTitle: string;
    mismatchInline: (entered: string, itemsTotal: string) => string;
    mismatchBody: (entered: string, itemsTotal: string) => string;
    useItemsTotalBtn: (itemsTotal: string) => string;
    saveAnywayBtn: string;
    pickFromStockBtn: string;
    stockPickerTitle: string;
    stockSearchPlaceholder: string;
    noStockMatches: string;
    availableLabel: (qty: string, unit?: string) => string;
    overStockWarning: (available: string, shortBy: string, unit?: string) => string;
    unlinkStockAria: string;
    updatePurchasePriceLabel: string;
    newItemBtn: string;
    newItemTitle: string;
    newItemNameRequired: string;
    newItemSizeOptional: string;
    newItemSalePriceOptional: string;
    newItemDuplicatePrompt: (name: string, size?: string) => string;
    useExistingItemBtn: string;
    notAddedToStock: string;
    salePricePerUnitLabel: string;
    salePriceBelowPurchaseWarning: string;
  };

  entryDetails: {
    title: string;
    typeLabel: string;
    dateTimeLabel: string;
    amountLabel: string;
    advanceLabel: string;
    monthlyLabel: string;
    itemsLabel: string;
    noteLabel: string;
    costPriceLabel: string;
    methodLabel: string;
    receiptNoLabel: string;
    balanceAfterLabel: string;
    receiptBtn: string;
    editBtn: string;
    editBillBtn: string;
    deleteBtn: string;
    typeCashSale: string;
    typeUdhaarSale: string;
    typeInstallmentSale: string;
    typePayment: string;
    typeAdvance: string;
    typePurchase: string;
    typeSupplierPayment: string;
  };

  privacy: {
    cardTitle: string;
    cardDesc: string;
    openBtn: string;
    pageTitle: string;
    intro: string;
    points: Array<{ title: string; body: string }>;
  };

  reports: {
    title: string;
    subtitle: string;
    monthLabel: string;
    yearLabel: string;
    monthlyCollectionTitle: (monthLabel: string) => string;
    collectedLabel: string;
    expectedMonthLabel: string;
    collectionRateLabel: string;
    methodsHeading: string;
    businessSummaryTitle: string;
    totalGaveInstallmentsLabel: string;
    totalGaveCashLabel: string;
    totalCollectedAllTimeLabel: string;
    totalReceivableLabel: string;
    sixMonthsTitle: string;
    defaultersHeading: (count: number) => string;
    noDefaulters: string;
    defaulterMeta: (daysLate: number, dueDate: string) => string;
    defaulterMissedMeta: (daysLate: number, missed: number, dueDate: string) => string;
    monthlyPrefix: string;
    exportPdfBtn: string;
    shareImageBtn: string;
    shareWhatsAppBtn: string;
    monthlyProfitTitle: string;
    monthlyProfitLabel: string;
    kpiProfitExplain: string;
    kpiSalesExplain: string;
    salesWithoutCostExcluded: (count: number) => string;
    costNotEnteredForSales: (count: number) => string;
    noCostSalesYet: string;
    saleMarkupProfitLabel: string;
    netSalesMinusPurchasesLabel: string;
    monthSalesLabel: string;
    monthPurchasesLabel: string;
    monthSupplierPaidLabel: string;
    totalSalesAllTimeLabel: string;
    totalPurchasesAllTimeLabel: string;
    totalPayableLabel: string;
    monthlyDueOverdueLabel: string;
    suppliersPayableHeading: (count: number) => string;
    noSuppliersPayable: string;
    printMonthlyTitle: (monthLabel: string) => string;
    profitNoteMarkup: string;
    profitNoteFallback: string;
    feedbackShared: string;
    feedbackDownloaded: string;
    periodThisMonth: string;
    periodAllTime: string;
    totalProfitBeforeExpensesLabel: string;
    totalSalesPeriodLabel: string;
    totalPurchasesPeriodLabel: string;
    salesWithoutCostAmountLine: (amount: string) => string;
    noCostSalesPeriod: string;
  };

  stock: {
    title: string;
    totalItems: (n: number) => string;
    totalStockValue: string;
    tabAll: string;
    tabLowStock: string;
    tabLowStockCount: (n: number) => string;
    searchPlaceholder: string;
    addItemBtn: string;
    editItemTitle: string;
    addItemTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    errNameRequired: string;
    moreDetails: string;
    lessDetails: string;
    companyLabel: string;
    companyPlaceholder: string;
    categoryLabel: string;
    categoryPlaceholder: string;
    unitLabel: string;
    customUnitLabel: string;
    customUnitPlaceholder: string;
    sizeLabel: string;
    sizePlaceholder: string;
    openingQtyLabel: string;
    purchasePriceLabel: string;
    salePriceLabel: string;
    lowStockLimitLabel: string;
    lowStockLimitHint: string;
    soldQtyHint: (sold: string) => string;
    purchasedQtyHint: (purchased: string) => string;
    duplicateWarning: string;
    deleteItemConfirmTitle: string;
    deleteItemConfirmMessage: (name: string) => string;
    itemSavedToast: string;
    itemDeletedToast: string;
    emptyStockTitle: string;
    emptyStockBody: string;
    emptyLowStockTitle: string;
    emptyLowStockBody: string;
    noSearchResults: (q: string) => string;
    itemsCount: (n: number) => string;
    statusNormal: string;
    statusLow: string;
    statusOut: string;
    expectedProfitBoxTitle: string;
    expectedProfitLabel: string;
    expectedLossLabel: string;
    stockValueAtSalePriceLabel: string;
    expectedProfitSeparateNote: string;
    skippedMissingPriceNote: (count: number) => string;
    lossBadgeLabel: string;
    lossPerItemNote: (amount: string) => string;
    lossItemsCountNote: (count: number) => string;
    noExpectedProfitItems: string;
    units: Record<string, string>;
  };

  suppliers: {
    title: string;
    totalPayableLabel: string;
    totalPurchasesAllTimeLabel: string;
    totalPurchasesMonthLabel: string;
    exportListPdfBtn: string;
    addNewBtn: string;
    searchPlaceholder: string;
    filterAll: string;
    filterPayable: string;
    emptyNone: string;
    emptyNoMatch: string;
    addFromSearchBtn: (query: string) => string;
    settledLabel: string;
    advanceLabel: string;
    youWillPay: string;
    supplierAdvanceBadge: string;
    modalAddTitle: string;
    modalEditTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    addressLabel: string;
    addressPlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    errNameRequired: string;
    totalPayableHeaderLabel: string;
    totalPurchasedLabel: string;
    totalPaidLabel: string;
    recordPurchaseBtn: string;
    paySupplierBtn: string;
    purchaseSheetTitle: string;
    paymentSheetTitle: string;
    amountLabel: string;
    amountPlaceholder: string;
    notePurchaseLabel: string;
    notePurchasePlaceholder: string;
    notePaymentLabel: string;
    notePaymentPlaceholder: string;
    methodLabel: string;
    dateLabel: string;
    savePurchaseBtn: string;
    savePaymentBtn: string;
    errAmountRequired: string;
    entryPurchase: string;
    entryPayment: string;
    colDate: string;
    colDetail: string;
    colPurchase: string;
    colPaid: string;
    colBalance: string;
    entriesHeading: (count: number) => string;
    noEntries: string;
    deleteSupplierLabel: string;
    deleteTitle: string;
    deleteMessage: (name: string) => string;
    deleteConfirmBtn: string;
    deleteEntryTitle: string;
    deleteEntryMessage: string;
    editEntryTitle: string;
    whatsappSummaryBtn: string;
    printSubtitle: string;
    pdfListTitle: string;
    pdfColSupplier: string;
    pdfColPhone: string;
    pdfColPurchased: string;
    pdfColPayable: string;
    totalPayableNowLabel: string;
    purchaseHeaderLiveTitle: (amount: string, name: string) => string;
    paymentHeaderLiveTitle: (amount: string, name: string) => string;
    addNotePrompt: string;
  };

  calculator: {
    title: string;
    subtitle: string;
    customerLabel: string;
    noCustomerOption: string;
    itemNoteLabel: string;
    itemNotePlaceholder: string;
    itemAmountLabel: string;
    itemAmountPlaceholder: string;
    downPaymentLabel: string;
    downPaymentPlaceholder: string;
    markupModeLabel: string;
    modeFixedPkr: string;
    modePercent: string;
    modeTotalFinanced: string;
    markupPkrLabel: string;
    markupPercentLabel: string;
    totalFinancedLabel: string;
    monthsLabel: string;
    monthsPlaceholder: string;
    firstDueDateLabel: string;
    saleDateLabel: string;
    monthlyInstallmentKpi: string;
    totalPayableKpi: string;
    totalMarkupKpi: string;
    financedPrincipalKpi: string;
    remainingAfterAdvanceLabel: string;
    scheduleHeading: (months: number) => string;
    colNo: string;
    colDueDate: string;
    colAmount: string;
    colRemaining: string;
    emptyScheduleHint: string;
    saveToCustomerBtn: string;
    selectCustomerToSaveHint: string;
    printPdfBtn: string;
    shareImageBtn: string;
    shareWhatsAppBtn: string;
    resetBtn: string;
    errSelectCustomer: string;
    errInvalidAmounts: string;
    errAdvanceTooHigh: string;
    errMonthsRequired: string;
    printSubtitle: string;
    feedbackShared: string;
    feedbackDownloaded: string;
    lastInstallmentNote: (lastAmt: string) => string;
    customerBarLabel: string;
    customerNone: string;
    selectCustomerBtn: string;
    changeCustomerBtn: string;
    clearCustomerBtn: string;
    selectCustomerModalTitle: string;
    searchCustomerPlaceholder: string;
    monthlyInstallmentBig: string;
    totalBillShort: string;
    remainingShort: string;
    monthsShort: string;
    myProfitShort: string;
    costPriceRow: string;
    profitRow: string;
    finalPriceRow: string;
    advanceRow: string;
    monthlyRow: string;
    monthsRow: string;
    switchRs: string;
    switchPercent: string;
    switchFinalPrice: string;
    calcByMonthsLink: string;
    calcByMonthlyLink: string;
    breakdownEven: (months: number, monthly: string) => string;
    breakdownWithLast: (regularCount: number, monthly: string, last: string) => string;
    paidInFullLabel: string;
    noteCollapsedBtn: string;
    noteModalTitle: string;
    notePlaceholder: string;
    sendQuoteWhatsAppBtn: string;
    saveToLedgerBtn: string;
    keyNext: string;
    keyClear: string;
    errCostOrTotal: string;
    errMonthlyOrMonths: string;
    rsPrefix: string;
    formulaTotalBill: string;
    formulaRemaining: string;
    formulaMonths: string;
    formulaMonthly: string;
    formulaMyProfit: string;
    hideKeypadBtn: string;
    showKeypadBtn: string;
  };

  settings: {
    title: string;
    subtitle: string;
    sectionBackup: string;
    sectionSecurity: string;
    sectionApp: string;
    sectionDangerZone: string;
    languageTitle: string;
    languageDesc: string;
    urduFontTitle: string;
    urduFontDesc: string;
    urduFontNastaliq: string;
    urduFontSimple: string;
    colorThemeTitle: string;
    colorThemeDesc: string;
    themeMulticolor: string;
    themeCalmBlue: string;
    themeSoftGreen: string;
    themeLocalOnlyNote: string;
    thermalOptionTitle: string;
    thermalOptionDesc: string;
    thermalOptionOn: string;
    thermalOptionOff: string;
    driveTitle: string;
    signOutBtn: string;
    switchAccountBtn: string;
    connectedAccountLabel: string;
    notConnectedAccount: string;
    driveDesc: string;
    clientIdMissingNote: string;
    lastBackupLabel: string;
    entriesSinceLabel: string;
    persistentStorageLabel: string;
    storageGranted: string;
    storageStandard: string;
    storageUnsupported: string;
    iosStorageWarningTitle: string;
    iosStorageWarningBody: string;
    iosStandaloneDriveNote: string;
    exportCsvShareHint: string;
    backupNowBtn: string;
    restoreDriveBtn: string;
    syncStatusLabel: string;
    syncStatusReady: string;
    remind20Label: string;
    autoSyncLabel: string;
    autoSyncDesc: string;
    encryptionTitle: string;
    encryptionWarning: string;
    encryptionActive: string;
    removePasswordBtn: string;
    newPasswordPlaceholder: string;
    confirmPasswordPlaceholder: string;
    savePasswordBtn: string;
    csvTitle: string;
    csvDesc: string;
    exportCsvBtn: string;
    shareCsvBtn: string;
    importCsvBtn: string;
    pinTitle: string;
    pinDesc: string;
    pinActiveText: string;
    disablePinBtn: string;
    pinPlaceholder: string;
    pinConfirmPlaceholder: string;
    enablePinBtn: string;
    pwaTitle: string;
    pwaDesc: string;
    resetTitle: string;
    resetDesc: string;
    resetBtn: string;
    resetStep1Title: string;
    resetStep1Body: (businesses: number, customers: number, suppliers: number) => string;
    resetStep1ContinueBtn: string;
    resetStep2Title: string;
    resetStep2Body: string;
    resetStep2TypePrompt: string;
    resetStep2Placeholder: string;
    resetStep2ConfirmBtn: string;
    csvConfirmTitle: string;
    csvConfirmBody: (businesses: number, custs: number, entries: number) => string;
    csvConfirmBtn: string;
    digiKhataTitle: string;
    digiKhataDesc: string;
    digiKhataPickFileBtn: string;
    digiKhataPasteBtn: string;
    digiKhataPasteTitle: string;
    digiKhataPastePlaceholder: string;
    digiKhataParseBtn: string;
    digiKhataConfirmTitle: string;
    digiKhataTargetLabel: string;
    digiKhataCustomersLabel: string;
    digiKhataDebitLabel: string;
    digiKhataCreditLabel: string;
    digiKhataReceivableLabel: string;
    digiKhataSuppliersLabel: string;
    digiKhataPayableLabel: string;
    digiKhataSettledNote: (custSettled: number, supSettled: number) => string;
    digiKhataMatchDiff: string;
    digiKhataSafeNote: string;
    digiKhataNoTargetError: string;
    digiKhataConfirmBtn: string;
  };

  whatsappModal: {
    title: string;
    messageLangLabel: string;
    messagePreviewLabel: string;
    recipientLabel: string;
    noPhonePickInWhatsApp: string;
    openWhatsAppBtn: string;
  };

  whatsappTemplates: {
    reminder: (p: {
      customerName: string;
      overdueAmount?: string;
      overdueSinceDate?: string;
      dueTodayAmount?: string;
      totalBalance: string;
      planLines?: string[];
      nextPaymentLine?: string;
      shopName: string;
      shopPhone?: string;
      isOverdue?: boolean;
    }) => string;
    bill: (p: {
      customerName: string;
      itemLines?: string[];
      itemNote?: string;
      date: string;
      receiptNo?: string;
      previousBalance?: string;
      thisSale?: string;
      paymentReceived?: string;
      totalDueNow: string;
      isCredit?: boolean;
      isCashSale?: boolean;
      planLines?: string[];
      nextPaymentLine?: string;
      shopName: string;
      shopPhone?: string;
      shopAddress?: string;
    }) => string;
    supplierSummary: (p: {
      supplierName: string;
      date: string;
      totalPurchased: string;
      totalPaid: string;
      payableNow: string;
      isAdvance?: boolean;
      lastEntryLine?: string;
      itemLines?: string[];
      shopName: string;
      shopPhone?: string;
    }) => string;
    schedule: (p: {
      customerName?: string;
      itemNote?: string;
      itemPrice: string;
      advance: string;
      markup: string;
      totalPayable: string;
      months: number;
      monthlyInstallment: string;
      lastInstallment?: string;
      firstDueDate: string;
      shopName: string;
      shopPhone?: string;
    }) => string;
    monthlyReport: (p: {
      monthLabel: string;
      monthlyProfit: string;
      monthSales: string;
      monthPurchases: string;
      monthCollection: string;
      totalReceivable: string;
      totalPayable: string;
      overdueTotal: string;
      shopName: string;
      shopPhone?: string;
    }) => string;
    calculatorQuote: (p: {
      customerName?: string;
      itemNote?: string;
      totalBill: string;
      advance: string;
      monthlyInstallment: string;
      monthsText: string;
      shopName: string;
      shopPhone?: string;
    }) => string;
  };

  canvasReceipt: {
    subtitlePayment: (phone?: string) => string;
    subtitleBill: (phone?: string) => string;
    receiptNo: (no: string) => string;
    date: (d: string) => string;
    paidHeading: string;
    saleHeading: string;
    cashSaleHeading: string;
    customerName: string;
    phone: string;
    items: string;
    itemNote: string;
    method: string;
    previousBalance: string;
    thisSale: string;
    paymentReceived: string;
    totalDueNow: string;
    customerCredit: string;
    monthlyInstallment: string;
    remainingMonths: string;
    installmentPlan: string;
    nextDueDate: string;
    footer: string;
  };

  canvasLedger: {
    subtitle: string;
    date: (d: string) => string;
    phone: (p: string) => string;
    monthlyPlan: (amt: string, due?: string) => string;
    colDate: string;
    colDetail: string;
    colGave: string;
    colGot: string;
    colBalance: string;
    entryPurchaseCash: string;
    entryPurchaseInstallment: string;
    entryPurchaseUdhaar: string;
    entryPayment: string;
    totalDueNow: string;
    noEntries: string;
    moreEntriesNote: (count: number) => string;
  };

  modals: {
    restoreTitle: string;
    latestFound: string;
    dateLabel: string;
    sizeLabel: string;
    availableBackups: (count: number) => string;
    overwriteWarning: string;
    confirmRestoreBtn: string;
    restoringBtn: string;
    decryptTitle: string;
    decryptBody: string;
    decryptPlaceholder: string;
    decryptSubmitBtn: string;
    decryptingBtn: string;
    pruneTitle: string;
    pruneBody: (count: number) => string;
    pruneConfirmBtn: string;
    pruneKeepBtn: string;
    driveFallbackTitle: string;
    driveFallbackSuggestion: string;
    driveFallbackCsvBtn: string;
    driveFallbackOpenSettingsBtn: string;
    driveFallbackTryAgainBtn: string;
    driveFallbackIosHint: string;
  };

  toasts: {
    dbLoadError: string;
    businessCreated: string;
    businessUpdated: string;
    businessDeleted: string;
    businessSwitched: (name: string) => string;
    customerAdded: string;
    customerUpdated: string;
    customerDeleted: string;
    entrySaved: string;
    entryUpdated: string;
    entryDeleted: string;
    planUpdated: string;
    allDataReset: string;
    driveAccountConnected: (account: string) => string;
    backupEncryptedSuccess: string;
    backupSuccess: string;
    backupError: string;
    syncSkippedUnreadableDuplicates: (count: number) => string;
    prunedSuccess: (count: number) => string;
    pruneError: string;
    noBackupFound: string;
    driveConnectError: string;
    restoreSuccess: string;
    restoreError: string;
    wrongDecryptPassword: string;
    csvRestored: string;
    csvExported: string;
    csvShared: string;
    csvReadError: string;
    digiKhataImported: (
      bizName: string,
      custCount: number,
      receivable: string,
      supCount: number,
      payable: string
    ) => string;
    digiKhataError: string;
    pinMustBe4: string;
    pinMismatch: string;
    pinEnabled: string;
    pinDisabled: string;
    passMin4: string;
    passMismatch: string;
    passSaved: string;
    passRemoved: string;
    driveSignedOut: string;
    languageSaved: string;
    driveRedirectResume: string;
    supplierAdded: string;
    supplierUpdated: string;
    supplierDeleted: string;
    supplierEntrySaved: string;
    supplierEntryUpdated: string;
    supplierEntryDeleted: string;
  };

  driveErrors: {
    offline: string;
    clientIdMissing: string;
    gisNotLoaded: string;
    signInFailed: string;
    popupClosed: string;
    popupBlocked: string;
    signInError: string;
    redirectError: string;
    sessionExpired: string;
    listFailed: (status: number) => string;
    uploadFailed: (status: number) => string;
    downloadFailed: (status: number) => string;
    invalidFormat: string;
    wrongPassword: string;
    syncConflict: string;
    syncUnreadablePasswordRequired: string;
    firstSyncBusinessConflict: (localName: string, remoteName: string) => string;
    clockSkewWarning: (diffMinutes: number) => string;
    serverTimeUnavailable: string;
  };

  csvErrors: {
    emptyFile: string;
    invalidFile: string;
  };

  wallet: {
    title: string;
    subtitle: string;
    totalMoney: string;
    accountsTitle: string;
    addAccountBtn: string;
    editAccountTitle: string;
    addAccountTitle: string;
    accountNameLabel: string;
    accountNamePlaceholder: string;
    accountTypeLabel: string;
    openingBalanceLabel: string;
    accountTypes: {
      cash: string;
      bank: string;
      mobile: string;
      other: string;
    };
    defaultCashAccount: string;
    renameAccount: string;
    deleteAccount: string;
    deleteAccountTitle: string;
    deleteAccountBody: (name: string) => string;
    cannotDeleteAccountHasEntries: string;
    cannotDeleteLastAccount: string;
    accountNameRequired: string;
    accountSaved: string;
    accountDeleted: string;
    moneyInBtn: string;
    moneyOutBtn: string;
    transferBtn: string;
    incomeLabel: string;
    expenseLabel: string;
    savedLabel: string;
    overspentLabel: string;
    incomeBySource: string;
    expenseByCategory: string;
    noIncomeThisMonth: string;
    noExpenseThisMonth: string;
    manageCategoriesBtn: string;
    manageCategoriesTitle: string;
    inCategoriesTab: string;
    outCategoriesTab: string;
    newCategoryPlaceholder: string;
    addCategoryBtn: string;
    defaultBadge: string;
    categoryNameRequired: string;
    categorySaved: string;
    categoryDeleted: string;
    cannotDeleteCategoryHasEntries: string;
    deleteCategoryTitle: string;
    deleteCategoryBody: (name: string) => string;
    entriesTitle: string;
    filterAll: string;
    filterIn: string;
    filterOut: string;
    noEntriesThisMonth: string;
    transferTag: string;
    transferArrow: (from: string, to: string) => string;
    entryTitleIn: (amountStr: string) => string;
    entryTitleOut: (amountStr: string) => string;
    entryTitleTransfer: (amountStr: string) => string;
    editEntryTitleIn: string;
    editEntryTitleOut: string;
    editEntryTitleTransfer: string;
    amountLabel: string;
    categoryLabel: string;
    accountLabel: string;
    fromAccountLabel: string;
    toAccountLabel: string;
    dateLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    saveEntryBtn: string;
    updateEntryBtn: string;
    deleteEntryBtn: string;
    deleteEntryTitle: string;
    deleteEntryBody: string;
    amountRequired: string;
    categoryRequired: string;
    accountRequired: string;
    accountsMustDiffer: string;
    needTwoAccountsForTransfer: string;
    entrySaved: string;
    entryUpdated: string;
    entryDeleted: string;
    prevMonthAria: string;
    nextMonthAria: string;
    saveFailed: string;
    systemBadge: string;
    businessBadge: string;
    linkedEditHint: string;
    sourceFilterAll: string;
    sourceFilterPersonal: string;
    sourceFilterBusiness: string;
    businessLinkTitle: string;
    linkBusinessToggle: string;
    linkBusinessOffNote: string;
    defaultBusinessAccountLabel: string;
    addShopAccountBtn: string;
    shopCashPlaceholder: string;
    walletAccountRowLabel: string;
    doNotAddToWallet: string;
    defaultCategories: Record<string, string>;
  };
}

export const TRANSLATIONS: Record<Language, TranslationStrings> = {
  // =========================================================================
  // 1. URDU (RTL)
  // =========================================================================
  ur: {
    appDefaultName: 'قسط کھاتہ',
    logoAriaLabel: 'قسط کھاتہ',
    loadingApp: 'قسط کھاتہ لوڈ ہو رہا ہے...',
    offlineBanner: 'آف لائن موڈ — آپ کا ڈیٹا فون میں محفوظ ہو رہا ہے',
    close: 'بند کریں',
    cancel: 'منسوخ',
    save: 'محفوظ کریں',
    saving: 'محفوظ ہو رہا ہے...',
    pleaseWait: 'براہِ کرم انتظار کریں...',
    back: 'واپس',
    edit: 'ترمیم',
    delete: 'حذف کریں',
    understood: 'سمجھ گیا',
    noneDash: '—',
    neverBackedUp: 'ابھی تک سنک نہیں ہوا',

    backNav: {
      pressAgainToExit: 'باہر نکلنے کے لیے دوبارہ بیک دبائیں',
      discardTitle: 'تبدیلیاں ختم کریں؟',
      discardMessage: 'آپ نے کچھ معلومات لکھی ہیں جو محفوظ نہیں ہوئیں۔ محفوظ کیے بغیر واپس جائیں؟',
      discardConfirmBtn: 'ختم کریں',
      keepEditingBtn: 'منسوخ',
      invalidDateRange: (minYear, maxYear) =>
        `براہِ کرم ${minYear} سے ${maxYear} کے درمیان درست تاریخ منتخب کریں۔`,
    },

    simpleCash: {
      shopTypeLabel: 'دکان کی قسم',
      shopTypeHelp: 'یہ انتخاب ہر کاروبار کے لیے الگ محفوظ ہوتا ہے اور تبدیل کرنے سے پرانا ریکارڈ حذف یا تبدیل نہیں ہوتا۔',
      shopTypeActiveBusiness: (name) => `فعال کاروبار: ${name}`,
      shopTypeInstallment: 'قسطوں کی دکان',
      shopTypeInstallmentDesc: 'نقد، ادھار اور ماہانہ قسطوں کے ساتھ مکمل کھاتہ',
      shopTypeCashSimple: 'سادہ نقد دکان',
      shopTypeCashSimpleDesc: 'ایک آسان نیا بل بٹن — پورا نقد یا جزوی ادھار',
      shopTypeSavedToast: 'دکان کی قسم محفوظ ہو گئی',
      newBillBtn: 'نیا بل',
      title: 'نیا بل',
      billAmountLabel: 'بل کی رقم',
      addItemsBtn: 'اشیاء شامل کریں',
      editItemsBtn: 'اشیاء میں ترمیم کریں',
      itemsCountBadge: (n) => `${n} اشیاء`,
      receivedAmountLabel: 'وصول شدہ رقم',
      receivedFullHint: 'پوری رقم موصول — نقد فروخت کے طور پر محفوظ ہوگا',
      receivedPartialHint: (unpaid) => `باقی ${unpaid} گاہک کے کھاتے میں ادھار لکھا جائے گا`,
      receivedUnpaidHint: (unpaid) => `پورا ${unpaid} گاہک کے کھاتے میں ادھار لکھا جائے گا`,
      autoFilledHint: 'بل کی پوری رقم خود بھر دی گئی ہے',
      customerLabel: 'گاہک',
      customerOptionalHint: 'پوری ادائیگی کے لیے گاہک لازمی نہیں',
      customerRequiredHint: 'ادھار یا کم ادائیگی کے لیے گاہک منتخب کریں',
      noCustomerCashLabel: 'نقد گاہک (بغیر نام)',
      chooseCustomerBtn: 'گاہک چنیں',
      createCustomerBtn: 'نیا گاہک',
      changeCustomerBtn: 'تبدیل کریں',
      clearCustomerBtn: 'ہٹائیں',
      optionalCostLabel: 'لاگت / خرید قیمت (اختیاری)',
      profitPreview: (profit) => `منافع: ${profit}`,
      lossPreview: (loss) => `نقصان: ${loss}`,
      noteLabel: 'نوٹ (اختیاری)',
      notePlaceholder: 'مثلاً تفصیل یا بل نمبر',
      dateLabel: 'تاریخ',
      saveBillBtn: 'بل محفوظ کریں',
      savingBtn: 'محفوظ ہو رہا ہے...',
      paidFullBadge: 'مکمل نقد',
      paidPartialBadge: 'جزوی ادائیگی',
      unpaidBadge: 'ادھار',
      unpaidLabel: 'باقی ادھار',
      cashCustomerName: 'نقد گاہک',
      cashCustomerBadge: 'نقد بل',
      cashCustomerLockedHint: 'یہ مستقل نقد گاہک ہے — اس میں ترمیم یا حذف نہیں کیا جا سکتا اور اس پر کوئی ادھار نہیں ہوتا۔',
      errAmountRequired: 'براہِ کرم بل کی درست رقم درج کریں۔',
      errReceivedNegative: 'وصول شدہ رقم صفر سے کم نہیں ہو سکتی۔',
      errReceivedExceedsBill: 'وصول شدہ رقم بل سے زیادہ نہیں ہو سکتی۔',
      errCustomerRequiredForCredit: 'ادھار یا کم ادائیگی کے لیے گاہک منتخب کریں یا نیا گاہک بنائیں۔',
      pickCustomerTitle: 'گاہک منتخب کریں',
      searchCustomerPlaceholder: 'نام یا فون سے تلاش کریں',
      noCustomersFound: 'کوئی گاہک نہیں ملا',
    },

    shortcuts: {
      title: 'کی بورڈ شارٹ کٹس',
      subtitle: 'کمپیوٹر پر تیز استعمال کے لیے',
      note: 'حروف والے شارٹ کٹس صرف اس وقت کام کرتے ہیں جب آپ کسی خانے میں لکھ نہیں رہے ہوں اور کوئی ونڈو کھلی نہ ہو۔ اردو کی بورڈ کے ساتھ بھی کام کرتے ہیں۔',
      tabLabel: 'اگلے یا پچھلے خانے اور بٹن پر جائیں',
      arrowsLabel: 'گاہک، سپلائر اور تلاش کی فہرست میں اوپر نیچے جائیں',
      enterLabel: 'چنا ہوا ریکارڈ کھولیں یا فارم محفوظ کریں / رسید بند کریں',
      escLabel: 'کھلا ہوا کی پیڈ یا ونڈو بند کریں / ایک قدم پیچھے جائیں',
      searchLabel: 'تلاش کے خانے پر جائیں',
      newBillLabel: 'نیا بل کھولیں',
      newCustomerLabel: 'نیا گاہک شامل کریں',
      gaveGotLabel: 'گاہک کے کھاتے میں: میں نے دیے (G) / مجھے ملے (R)',
      helpLabel: 'یہ شارٹ کٹس ونڈو کھولیں',
      sectionsHeading: 'حصے کھولیں',
      numpadSlashHint: 'یا کی پیڈ /',
      gaveFormHeading: 'میں نے دیے فارم میں',
    },

    license: {
      title: 'ڈیوائس ایکٹیویشن درکار ہے',
      subtitle: 'اس ڈیوائس پر قسط کھاتہ استعمال کرنے کے لیے اپنا ڈیوائس کوڈ بھیجیں اور حاصل کردہ ایکٹیویشن کوڈ درج کریں۔',
      deviceCodeLabel: 'ڈیوائس کوڈ',
      copyBtn: 'کاپی کریں',
      copiedBtn: 'کاپی ہو گیا',
      copyFailed: 'کاپی نہیں ہو سکا — کوڈ خود منتخب کر کے کاپی کریں۔',
      activationCodeLabel: 'ایکٹیویشن کوڈ',
      activationCodePlaceholder: 'یہاں ایکٹیویشن کوڈ پیسٹ کریں (سپیس یا نئی لائن کا مسئلہ نہیں)',
      activateBtn: 'ایکٹیویٹ کریں',
      checkingBtn: 'جانچ ہو رہی ہے...',
      errEmpty: 'براہِ کرم ایکٹیویشن کوڈ درج کریں۔',
      errInvalid: 'یہ ایکٹیویشن کوڈ اس ڈیوائس کے لیے درست نہیں ہے۔ دوبارہ چیک کریں۔',
      safeDataNote: 'آپ کا سارا ڈیٹا اس ڈیوائس پر محفوظ ہے اور کچھ بھی حذف نہیں ہوگا۔',
      downloadBackupBtn: 'بیک اپ ڈاؤن لوڈ کریں',
      backupDownloaded: 'بیک اپ فائل ڈاؤن لوڈ ہو گئی۔',
      backupFailed: 'بیک اپ ڈاؤن لوڈ نہیں ہو سکا۔',
    },

    months: [
      'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
      'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
    ],
    paymentMethods: {
      cash: 'نقد',
      jazzcash: 'جاز کیش',
      easypaisa: 'ایزی پیسہ',
      bank: 'بینک',
    },

    nav: {
      dashboard: 'ہوم',
      customers: 'گاہک',
      suppliers: 'سپلائرز',
      stock: 'سٹاک',
      wallet: 'والٹ',
      calculator: 'کیلکولیٹر',
      reports: 'رپورٹس',
      settings: 'ترتیبات',
    },

    business: {
      firstLaunchTitle: 'اپنے کاروبار کا نام درج کریں',
      firstLaunchSubtitle:
        'آپ کا تمام کھاتہ صرف آپ کے فون میں محفوظ رہتا ہے اور بغیر انٹرنیٹ کے کام کرتا ہے۔',
      businessNameLabel: 'کاروبار / دکان کا نام',
      businessNamePlaceholder: 'مثلاً: مدینہ کلاتھ اینڈ اقساط',
      startBtn: 'کھاتہ شروع کریں',
      errNameRequired: 'براہِ کرم کاروبار کا نام درج کریں۔',
      switcherTitle: 'کاروبار منتخب کریں',
      addNewBusinessBtn: 'نیا کاروبار شامل کریں',
      addBusinessModalTitle: 'نیا کاروبار شامل کریں',
      editBusinessModalTitle: 'کاروبار کی تفصیلات میں ترمیم',
      phoneLabel: 'دکان کا فون نمبر (رسیدوں کے لیے، اختیاری)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'دکان کا پتہ (رسیدوں کے لیے، اختیاری)',
      addressPlaceholder: 'مثلاً: مین بازار، فیصل آباد',
      activeDetailsHeading: 'موجودہ دکان کی تفصیلات (بل اور رسید پر ظاہر ہوں گی)',
      saveDetailsBtn: 'دکان کی تفصیلات محفوظ کریں',
      customersCount: (n) => `${n} گاہک`,
      activeBadge: 'فعال',
      allBusinessesToggle: 'تمام کاروبار کا مجموعہ دیکھیں',
      allBusinessesTitle: 'تمام کاروبار (مجموعی حساب)',
      allBusinessesReceivable: 'کل لینا ہے (سب کاروبار)',
      allBusinessesMonthCollection: 'اس ماہ کل وصولی',
      allBusinessesCount: (n) => `${n} کاروبار`,
      manageTitle: 'کاروبار کا انتظام',
      manageDesc:
        'ہر کاروبار کا الگ کھاتہ، گاہک اور رسید کا نام و فون ہوتا ہے۔ تمام کاروبار گوگل ڈرائیو اور CSV بیک اپ میں محفوظ ہوتے ہیں۔',
      renameBtn: 'ترمیم',
      deleteBtn: 'حذف',
      deleteTitle: 'کاروبار حذف کریں؟',
      deleteMessage: (name, count) =>
        `کیا آپ واقعی "${name}" اور اس کے ${count} گاہکوں کا مکمل کھاتہ حذف کرنا چاہتے ہیں؟ یہ عمل واپس نہیں ہو سکے گا۔`,
      deleteConfirmBtn: 'ہاں، حذف کریں',
      cannotDeleteLast: 'کم از کم ایک کاروبار موجود رہنا ضروری ہے۔',
    },

    pwa: {
      installShort: 'انسٹال',
      installFull: 'فون پر انسٹال کریں (Add to Home Screen)',
      alreadyInstalled: 'یہ ایپ آپ کے فون کی ہوم اسکرین پر انسٹال ہو چکی ہے۔',
      guideTitle: 'ہوم اسکرین پر انسٹال کریں',
      iosSteps: [
        'سفاری براؤزر کے نیچے Share بٹن پر کلک کریں۔',
        'نیچے اسکرول کر کے Add to Home Screen منتخب کریں۔',
        'اوپر دائیں جانب Add دبائیں۔',
      ],
      androidSteps: [
        'کروم براؤزر کے اوپر کونے میں تین نقطوں (⋮) پر کلک کریں۔',
        'Install app یا Add to Home screen منتخب کریں۔',
        'تصدیق کے بعد ایپ بغیر انٹرنیٹ کے بھی فون سے کھل سکے گی۔',
      ],
      iosBannerTitle: 'آئی فون ہوم اسکرین پر شامل کریں',
      iosBannerBody:
        'سفاری براؤزر میں کھلی رہنے پر چند دن بعد آئی فون مقامی ڈیٹا خود بخود مٹا سکتا ہے۔ ایپ کو ہوم اسکرین پر شامل کریں اور باقاعدگی سے بیک اپ لیں۔',
      iosBannerGuideBtn: 'طریقہ دیکھیں',
      iosBannerDismissLabel: 'بند کریں',
      iosOpenInSafariNote:
        'آئی فون پر ہوم اسکرین میں شامل کرنے کے لیے براہِ کرم یہ لنک Safari براؤزر میں کھولیں۔',
      iosGuideHeading: 'آئی فون / آئی پیڈ (Safari)',
      androidGuideHeading: 'اینڈرائیڈ (Chrome)',
      iosStep1Title: '1. Share بٹن دبائیں',
      iosStep1Desc: 'سفاری کے نیچے درمیان میں تیر والے مربع آئیکن (Share) پر ٹیپ کریں۔',
      iosStep2Title: '2. Add to Home Screen چنیں',
      iosStep2Desc: 'مینو کو اوپر اسکرول کریں اور "Add to Home Screen" پر ٹیپ کریں۔',
      iosStep3Title: '3. اوپر Add دبائیں',
      iosStep3Desc: 'تصدیق کے بعد ایپ آئیکن آپ کی ہوم اسکرین پر آ جائے گا۔',
      shareIconLabel: 'Share',
      addToHomeLabel: 'Add to Home Screen',
      addConfirmLabel: 'Add',
      showGuideBtn: 'انسٹال کرنے کا طریقہ دیکھیں',
      hideGuideBtn: 'طریقہ چھپائیں',
      updateReadyText: 'نیا ورژن تیار ہے',
      refreshBtn: 'ریفریش کریں',
      updateScreenTitle: 'نیا ورژن تیار ہے',
      updateScreenMessage: 'بہتر کارکردگی کے لیے ابھی اپڈیٹ کریں۔ آپ کا کھاتہ اور تمام ڈیٹا محفوظ رہے گا۔',
      updateNowBtn: 'ابھی اپڈیٹ کریں',
      updateLaterBtn: 'بعد میں اپڈیٹ کریں',
      updatingBtn: 'اپڈیٹ ہو رہا ہے...',
      updateFailedTitle: 'اپڈیٹ مکمل نہیں ہوئی',
      updateFailedMessage: 'دوبارہ کوشش کریں یا فی الحال ایپ استعمال جاری رکھیں۔ آپ کا ڈیٹا محفوظ ہے۔',
      tryAgainBtn: 'دوبارہ کوشش کریں',
      continueBtn: 'فی الحال جاری رکھیں',
      inAppBrowserHeading: 'واٹس ایپ / فیس بک',
      inAppBrowserNote:
        'یہ ایپ واٹس ایپ، فیس بک یا کسی اور ایپ کے اندر کھلی ہے۔ انسٹال کرنے کے لیے اوپر مینو (⋮ یا •••) دبائیں اور "Open in Chrome" یا "Open in Safari" چنیں۔',
      inAppSteps: [
        'اوپر یا نیچے کونے میں تین نقطوں (⋮ یا •••) پر ٹیپ کریں۔',
        '"Open in Chrome" یا "Open in Safari" منتخب کریں۔',
        'وہاں کھلنے کے بعد دوبارہ "انسٹال" یا "Add to Home Screen" دبائیں۔',
      ],
      androidFallbackNote:
        'اگر براؤزر میں انسٹال بٹن نظر نہ آئے تو کروم مینو (⋮) سے "Add to Home screen" یا "Install app" چنیں۔',
    },

    pin: {
      enterSubtitle: 'ایپ کھولنے کے لیے 4 ہندسوں کا پن درج کریں',
      wrongPin: 'غلط پن کوڈ — دوبارہ کوشش کریں',
      backspaceLabel: 'مٹائیں',
    },

    dashboard: {
      restoreFromGoogleBtn: 'گوگل سے سائن ان کر کے ڈیٹا سنک / بحال کریں',
      checkingDrive: 'گوگل ڈرائیو چیک ہو رہی ہے...',
      lastBackupLabel: 'آخری سنک:',
      connectedAsLabel: 'گوگل اکاؤنٹ:',
      backupNow: 'ابھی سنک کریں',
      backupRunning: 'سنک ہو رہا ہے...',
      savingBackup: 'سنک ہو رہا ہے...',
      syncStatusOffline: 'آف لائن — انٹرنیٹ آنے پر سنک کریں',
      syncStatusSynced: 'سنک مکمل',
      noBackupYetTitle: 'ابھی تک گوگل ڈرائیو کے ساتھ سنک نہیں ہوا',
      daysSinceBackupTitle: (days) => `آخری سنک کو ${days} دن گزر چکے ہیں`,
      backupWarningBody:
        'فون خراب یا گم ہونے کی صورت میں اپنا کاروباری ڈیٹا محفوظ اور تمام آلات پر یکساں رکھنے کے لیے سنک کریں۔',
      entriesReminderTitle: (count) =>
        `آخری سنک کے بعد ${count} نئے اندراجات ہو چکے ہیں`,
      entriesReminderBody:
        'تازہ ڈیٹا گوگل ڈرائیو میں محفوظ اور سنک کرنے کے لیے ابھی سنک کریں۔',
      searchCustomersLabel: 'گاہک تلاش کریں...',
      addNewCustomer: 'نیا گاہک شامل کریں',
      viewCustomersBtn: 'تمام گاہک دیکھیں',
      kpiOutstanding: 'کل لینا ہے (بقایا)',
      customersWithBalance: (count) => `${count} بقایا دار گاہک`,
      kpiMonthCollection: 'اس ماہ کی وصولی',
      paymentsCount: (count) => `${count} ادائیگیاں`,
      kpiDueToday: 'آج کی قسط',
      dueTodayCount: (count) => `${count} گاہک آج`,
      kpiOverdue: 'زائد المیعاد',
      overdueCount: (count) => `${count} گاہک باقی`,
      emptyTitle: 'آپ کا کھاتہ بالکل نیا اور صاف ہے',
      emptyBody: 'اپنا کاروباری حساب شروع کرنے کے لیے نیچے "+ نیا گاہک شامل کریں" پر ٹیپ کریں۔',
      emptyAddCustomerBtn: '+ نیا گاہک شامل کریں',
      todayDueHeading: (count) => `آج کی واجب الادا اقساط (${count})`,
      noDueToday: 'آج کسی گاہک کی قسط واجب الادا نہیں ہے۔',
      monthlyPlanLine: (monthly, total) => `ماہانہ قسط ${monthly} · کل بقایا ${total}`,
      gotBtn: 'مجھے ملا',
      reminderBtn: 'یاد دہانی',
      overdueHeading: (count) => `زائد المیعاد گاہک (${count})`,
      noOverdue: 'الحمدللہ! کوئی گاہک زائد المیعاد نہیں ہے۔',
      daysLateLine: (days, dateStr) => `${days} دن تاخیر · تاریخ ${dateStr}`,
      overdueMissedLine: (days, missed, dateStr) =>
        `${days} دن زائد المیعاد · ${missed} قسط باقی · تاریخ ${dateStr}`,
      billCalculatorBtn: 'بل اور قسط کیلکولیٹر',
      suppliersBtn: 'سپلائرز اور خریداری',
      financialOverviewHeading: 'ماہانہ منافع اور مالی خلاصہ',
      selectedMonthLabel: 'مہینہ:',
      kpiMonthlyProfit: 'ماہانہ منافع',
      kpiProfitExplain: 'وصول شدہ رقم پر حاصل منافع',
      kpiSalesExplain: 'اس ماہ کی کل فروخت',
      salesWithoutCostNote: (count) => `${count} فروخت شامل نہیں (لاگت درج نہیں)`,
      costNotEnteredForSales: (count) => `${count} فروخت کی لاگت درج نہیں`,
      noCostSalesYet: 'اس ماہ کسی فروخت کی لاگت درج نہیں',
      kpiMarkupProfitSub: (markup) => `وصول شدہ منافع: ${markup}`,
      kpiNetMarginSub: 'فروخت منفی خریداری (خالص)',
      kpiMonthSales: 'ماہانہ فروخت',
      kpiAllTimeSalesSub: (amt) => `کل فروخت: ${amt}`,
      kpiMonthPurchases: 'ماہانہ خریداری',
      kpiAllTimePurchasesSub: (amt) => `کل خریداری: ${amt}`,
      kpiTotalPayables: 'کل دینا ہے (سپلائرز)',
      suppliersWithBalance: (count) => `${count} سپلائرز واجب الادا`,
      kpiMonthlyDue: 'ماہانہ واجب / زائد المیعاد',
      periodThisMonth: 'اس ماہ',
      periodAllTime: 'کل (اب تک)',
      totalProfitBeforeExpensesLabel: 'کل منافع (اخراجات سے پہلے)',
      totalSalesPeriodLabel: 'کل فروخت',
      totalPurchasesPeriodLabel: 'کل خریداری',
      salesWithoutCostAmountLine: (amount) =>
        `بغیر لاگت فروخت: ${amount} (منافع میں شامل نہیں)`,
      expectedProfitCardSub: 'اگر باقی سٹاک فروخت قیمت پر بکے',
      noCostSalesPeriod: 'اس مدت میں لاگت والی کوئی فروخت نہیں',
    },

    customers: {
      title: 'گاہکوں کا کھاتہ',
      totalReceivableLabel: 'کل لینا ہے (تمام گاہک)',
      exportListPdfBtn: 'فہرست PDF',
      exportingPdf: 'تیار ہو رہی ہے...',
      addNewBtn: 'نیا گاہک',
      searchPlaceholder: 'نام، فون، پتہ یا ضامن تلاش کریں...',
      clearSearchLabel: 'تلاش صاف کریں',
      foundCount: (shown, total) => `${total} میں سے ${shown}`,
      filterAll: 'سب',
      filterOwing: 'بقایا دار',
      filterOverdue: 'زائد المیعاد',
      sortLabel: 'ترتیب:',
      sortRecent: 'تازہ سرگرمی',
      sortName: 'نام الف تا ے',
      sortHighest: 'سب سے زیادہ بقایا',
      emptyNone: 'ابھی کوئی گاہک شامل نہیں کیا گیا۔ نیچے بٹن دبا کر پہلا گاہک شامل کریں۔',
      emptyNoMatch: 'کوئی گاہک نہیں ملا',
      addFromSearchBtn: (q) => `"${q}" کو نئے گاہک کے طور پر شامل کریں`,
      settledLabel: 'حساب برابر',
      creditLabel: 'کریڈٹ (جمع)',
      lastActivityPrefix: 'آخری اندراج:',
      noActivityYet: 'ابھی کوئی اندراج نہیں',
      overdueTag: (days) => `${days} دن لیٹ`,
      overdueMissedTag: (days, missed) => `${days} دن لیٹ · ${missed} قسط باقی`,
      dueTodayTag: 'آج قسط',
      monthlyShort: (amt) => `${amt}/ماہ`,
      nextDueShort: (date) => `اگلی قسط ${date}`,
      calculatorShortcutBtn: 'کیلکولیٹر',
      modalAddTitle: 'نیا گاہک شامل کریں',
      modalEditTitle: 'گاہک کی معلومات میں ترمیم',
      nameLabel: 'گاہک کا نام',
      namePlaceholder: 'مثلاً: محمد اسلم',
      phoneLabel: 'فون / واٹس ایپ نمبر (اختیاری)',
      phonePlaceholder: '0300-1234567',
      cnicLabel: 'شناختی کارڈ نمبر (اختیاری)',
      cnicPlaceholder: '35202-1234567-1',
      addressLabel: 'پتہ / علاقہ / نوٹ (اختیاری)',
      addressPlaceholder: 'محلہ، گلی نمبر، شہر',
      guarantorNameLabel: 'ضامن کا نام (اختیاری)',
      guarantorNamePlaceholder: 'ضامن کا نام',
      guarantorPhoneLabel: 'ضامن کا فون نمبر (اختیاری)',
      guarantorPhonePlaceholder: '0301-7654321',
      errNameRequired: 'براہِ کرم گاہک کا نام درج کریں۔',
      pickFromContactsBtn: 'فون کانٹیکٹس سے منتخب کریں',
      pdfListTitle: 'گاہکوں کے بقایا جات کی فہرست',
      pdfColCustomer: 'گاہک کا نام',
      pdfColPhone: 'فون نمبر',
      pdfColNextDue: 'اگلی قسط',
      pdfColBalance: 'بقایا رقم',
      duplicateWarningMessage: (name) => `"${name}" نام کا گاہک پہلے سے موجود ہے۔ کیا اسے کھولیں؟`,
      duplicateOpenBtn: 'کھولیں',
      duplicateAddAnywayBtn: 'پھر بھی شامل کریں',
    },

    ledger: {
      totalBalanceLabel: 'کل بقایا (مجھے لینا ہے)',
      advanceBalanceLabel: 'ایڈوانس / آپ نے دینا ہے',
      creditBalanceLabel: 'گاہک کا کریڈٹ (ایڈوانس جمع)',
      settledBadge: 'حساب برابر',
      creditBadge: 'کریڈٹ',
      advanceBadge: 'ایڈوانس',
      youWillGet: 'مجھے لینا ہے',
      youWillGive: 'آپ نے دینا ہے',
      advanceNoReminderNeeded: 'گاہک کی ایڈوانس رقم جمع ہے — ادائیگی کی یاد دہانی کی ضرورت نہیں',
      settledNoReminderNeeded: 'کھاتہ برابر ہے — ادائیگی کی یاد دہانی کی ضرورت نہیں',
      reportPdfBtn: 'رپورٹ (PDF)',
      importPdfBtn: 'PDF درآمد کریں',
      shareImageBtn: 'تصویر شیئر',
      preparingImage: 'تیار ہو رہی ہے...',
      reminderBtn: 'یاد دہانی',
      callBtn: 'کال',
      smsBtn: 'SMS',
      changeDueDateBtn: 'آخری تاریخ تبدیل کریں',
      editBillBtn: 'بل میں ترمیم',
      editPlanLink: 'ترمیم',
      setDueDateBtn: 'تاریخ مقرر کریں',
      monthlyPlanLabel: 'ماہانہ قسط',
      nextDueDateLabel: 'اگلی قسط کی تاریخ',
      udhaarDueDateLabel: 'ادھار کی آخری تاریخ',
      noPlanSet: 'مقرر نہیں',
      combinedPlanEven: (total, months, monthly) =>
        `کل بقایا ${total} | ${months} ماہ (${months} × ${monthly})`,
      combinedPlanWithLast: (total, months, monthly, last) =>
        `کل بقایا ${total} | ${months} ماہ، ماہانہ ${monthly} | آخری قسط ${last}`,
      combinedPlanSingle: (total, amount) =>
        `کل بقایا ${total} | 1 قسط (${amount})`,
      activePlansHeading: (count) => `فعال اقساط پلان (${count})`,
      savedPlanLabel: 'پرانا پلان',
      planRemainingLabel: 'بقایا',
      planMonthsLeft: (months) => (months === 1 ? '1 ماہ باقی' : `${months} ماہ باقی`),
      unplannedDebtLabel: 'بغیر پلان بقایا',
      planModalTitle: 'ماہانہ قسط اور اگلی تاریخ',
      udhaarDueDateModalTitle: 'ادائیگی کی تاریخ',
      planSelectLabel: 'پلان منتخب کریں',
      planMonthlyInputLabel: 'ماہانہ قسط (PKR)',
      planDueDateInputLabel: 'غیر ادا شدہ اقساط کی شروعاتی تاریخ',
      udhaarDueDateInputLabel: 'ادائیگی کی تاریخ',
      planClearDueDate: 'تاریخ ختم کریں',
      overdueSinceLine: (amount, date) => `زائد المیعاد: ${amount}، ${date} سے`,
      dueTodayAmountLine: (amount) => `آج واجب الادا: ${amount}`,
      entriesHeading: (count) => `کھاتہ اندراجات (${count})`,
      noEntries: 'ابھی کوئی اندراج نہیں۔ نیچے "میں نے دیا" یا "مجھے ملا" دبائیں۔',
      entryGaveInstallment: 'میں نے دیا (اقساط)',
      entryGaveCash: 'نقد فروخت (بقایا میں شامل نہیں)',
      entryGaveUdhaar: 'میں نے دیا (ادھار)',
      udhaarLabel: 'ادھار',
      udhaarSingleLabel: 'یکمشت ادائیگی',
      udhaarDueLabel: 'ادائیگی کی تاریخ',
      entryGot: 'مجھے ملا',
      entryAdvance: 'ایڈوانس وصولی',
      runningBalanceLabel: 'بقایا',
      iGaveBtn: 'میں نے دیا',
      iGotBtn: 'مجھے ملا',
      colDate: 'تاریخ',
      colDetail: 'تفصیل',
      colGave: 'میں نے دیا',
      colGot: 'مجھے ملا',
      colBalance: 'بقایا',
      totalDueNowLabel: 'کل بقایا',
      phonePrefix: 'فون:',
      cnicPrefix: 'شناختی کارڈ:',
      addressPrefix: 'پتہ:',
      guarantorPrefix: 'ضامن:',
      deleteCustomerLabel: 'گاہک حذف کریں',
      deleteTitle: 'گاہک کا مکمل کھاتہ حذف کریں؟',
      deleteMessage: (name) =>
        `کیا آپ واقعی "${name}" اور اس کے تمام اندراجات حذف کرنا چاہتے ہیں؟ یہ عمل واپس نہیں ہو سکے گا۔`,
      deleteConfirmBtn: 'ہاں، حذف کریں',
      deleteEntryTitle: 'یہ اندراج حذف کریں؟',
      deleteEntryMessage: 'یہ اندراج حذف کریں؟ بقایا رقم دوبارہ حساب ہو جائے گی۔',
      editEntryTitle: 'اندراج میں ترمیم کریں',
      editEntryAmountLabel: 'رقم (PKR)',
      editEntryNoteLabel: 'تفصیل / نوٹ (اختیاری)',
      editEntryDateLabel: 'تاریخ',
      editEntryConfirmTitle: 'اندراج کی تبدیلیاں محفوظ کریں؟',
      editEntryConfirmMessage: (amount, date) =>
        `کیا آپ اس اندراج کو ${amount} (تاریخ ${date}) پر تبدیل کرنا چاہتے ہیں؟ گاہک کا بقایا اور قسطوں کا حساب خودکار دوبارہ ہو جائے گا۔`,
      editEntryConfirmBtn: 'ہاں، محفوظ کریں',
      editEntryErrAmount: 'براہِ کرم صفر سے زیادہ رقم درج کریں۔',
      noPhoneForCall: 'کال کرنے کے لیے پہلے گاہک کا فون نمبر درج کریں۔',
      receiptAction: 'رسید / بل',
      feedbackShared: 'کھاتہ تصویر شیئر کے لیے تیار ہے',
      feedbackDownloaded: 'کھاتہ تصویر ڈاؤن لوڈ ہو گئی',
      printSubtitle: 'گاہک کا مکمل کھاتہ اسٹیٹمنٹ',
      datePrefix: 'تاریخ:',
      costNotEnteredBadge: 'لاگت درج نہیں',
      importedBadge: 'درآمد شدہ',
      installmentsTag: 'اقساط',
      khataSettledLine: 'کھاتہ برابر',
      totalGaveLabel: 'کل دیا',
      totalGotLabel: 'کل ملا',
      cashSalesNote: (amount) => `نقد فروخت: ${amount}`,
      noDueDateSet: 'قسط کی تاریخ مقرر نہیں',
      overdueDetail: (days, missed) => `${days} دن زائد المیعاد · ${missed} قسط باقی`,
    },

    gaveSheet: {
      title: 'میں نے دیا (سامان / فروخت)',
      amountLabel: 'رقم (PKR)',
      amountPlaceholder: 'مثلاً: 10,000',
      noteLabel: 'سامان کی تفصیل / نوٹ (اختیاری)',
      notePlaceholder: 'مثلاً: 3 لان سوٹ، سلائی مشین',
      entryDatePrefix: 'تاریخ:',
      modeCash: 'نقد (Cash)',
      modeCashDesc: 'بقایا نہیں بدلے گا، ریکارڈ محفوظ رہے گا',
      modeUdhaar: 'ادھار',
      modeUdhaarDesc: 'بعد میں ایک ساتھ ادائیگی، بقایا میں شامل ہو گا',
      modeInstallments: 'اقساط پر',
      modeInstallmentsDesc: 'بقایا کھاتے میں شامل ہو گا',
      udhaarPromiseDateLabel: 'ادائیگی کی تاریخ (اختیاری)',
      udhaarNoPromiseDate: 'تاریخ نہیں دی گئی',
      udhaarSetDateLink: 'تاریخ لگائیں',
      udhaarClearDateLink: 'تاریخ ہٹائیں',
      udhaarSummaryWithDate: (amount, date) => `ادھار ${amount} — ادائیگی کی تاریخ: ${date}`,
      udhaarSummaryNoDate: (amount) => `ادھار ${amount} — بغیر پلان بقایا میں شامل ہو گا`,
      advanceLabel: 'ایڈوانس رقم (اختیاری)',
      advancePlaceholder: '0',
      monthlyLabel: 'ماہانہ قسط (PKR)',
      monthlyPlaceholder: 'مثلاً: 500',
      liveSummaryEven: (remaining, months, regAmt) =>
        `بقایا ${remaining} | ${months} × ${regAmt}`,
      liveSummaryMulti: (remaining, months, regCount, regAmt, lastAmt) =>
        `بقایا ${remaining} | ${months} ماہ | ${regCount} × ${regAmt} + آخری ${lastAmt}`,
      liveSummarySingle: (remaining, amount) =>
        `بقایا ${remaining} | 1 × ${amount}`,
      liveSummaryPaidFull: 'ایڈوانس مکمل رقم کے برابر ہے — بقایا صفر رہے گا',
      longPlanWarning: (months, years, remMonths) =>
        remMonths > 0
          ? `اس میں ${months} ماہ (${years} سال ${remMonths} ماہ) لگیں گے۔ براہِ کرم رقم اور قسط چیک کر لیں۔`
          : `اس میں ${months} ماہ (${years} سال) لگیں گے۔ براہِ کرم رقم اور قسط چیک کر لیں۔`,
      previousBalanceNotice: (prev, added, total) =>
        `پچھلا بقایا ${prev} + نیا بقایا ${added} = اب کل واجب الادا ${total}`,
      firstDueDatePrefix: 'پہلی قسط کی تاریخ:',
      changeDateLink: 'تاریخ بدلیں',
      hideDateLink: 'ٹھیک ہے',
      saveCashBtn: 'نقد فروخت محفوظ کریں',
      saveUdhaarBtn: 'ادھار محفوظ کریں',
      saveInstallmentBtn: 'اقساط پر محفوظ کریں',
      editHeaderTitle: (amount, name) => `بل میں ترمیم · Rs. ${amount} · ${name}`,
      saveChangesBtn: 'تبدیلیاں محفوظ کریں',
      saleTypeLockedHint: 'ترمیم کے دوران فروخت کی قسم تبدیل نہیں کی جا سکتی',
      errAmountRequired: 'براہِ کرم صفر سے زیادہ رقم درج کریں۔',
      errAdvanceTooHigh: 'ایڈوانس رقم کل رقم سے زیادہ نہیں ہو سکتی۔',
      errMonthlyRequired: 'براہِ کرم ماہانہ قسط کی رقم درج کریں۔',
      costPriceLabel: 'لاگت / خرید قیمت (منافع کے لیے، اختیاری)',
      costPricePlaceholder: 'مثلاً: 7,500',
      profitPreview: (profit) => `متوقع منافع / مارک اپ: ${profit}`,
      headerLiveTitle: (amount, name) => `آپ نے ${name} کو Rs. ${amount} دیے`,
      addNotePrompt: 'سامان کی تفصیل / نوٹ لکھیں (مثلاً: 3 لان سوٹ)',
      clearAmountAria: 'رقم صاف کریں',
      moreDetailsLabel: 'مزید تفصیلات',
      noteRowLabel: 'نوٹ',
      dateRowLabel: 'تاریخ',
    },

    gotSheet: {
      title: 'مجھے ملا (وصولی)',
      currentBalanceLabel: 'موجودہ بقایا:',
      amountLabel: 'وصول شدہ رقم (PKR)',
      amountPlaceholder: 'مثلاً: 2,000',
      quickMonthlyBtn: (amt) => `ماہانہ قسط (${amt})`,
      quickFullBtn: (amt) => `مکمل بقایا (${amt})`,
      noteLabel: 'نوٹ (اختیاری)',
      notePlaceholder: 'مثلاً: ماہانہ قسط وصول',
      methodLabel: 'ادائیگی کا طریقہ',
      dateLabel: 'تاریخ:',
      changeDateLink: 'تاریخ بدلیں',
      nextDueAdvanceHint: (newDate) => `اگلی قسط کی تاریخ خودکار ${newDate} ہو جائے گی`,
      balanceAfterLabel: 'وصولی کے بعد کل بقایا:',
      creditAfterLabel: 'وصولی کے بعد گاہک کا کریڈٹ:',
      overpayTitle: 'بقایا سے زیادہ رقم',
      overpayMessage: (creditAmt) =>
        `یہ رقم بقایا سے زیادہ ہے۔ پھر بھی محفوظ کریں؟ گاہک کے کھاتے میں ${creditAmt} کریڈٹ (جمع) ہو جائے گا۔`,
      overpayConfirmBtn: 'ہاں، محفوظ کریں',
      saveBtn: 'وصولی محفوظ کریں',
      errAmountRequired: 'براہِ کرم صفر سے زیادہ رقم درج کریں۔',
      headerLiveTitle: (amount, name) => `آپ کو ${name} سے Rs. ${amount} ملے`,
      addNotePrompt: 'نوٹ شامل کریں (اختیاری)',
    },

    billModal: {
      titleSale: 'فروخت کا بل',
      titlePayment: 'وصولی کی رسید',
      savedSuccess: 'اندراج کامیابی سے محفوظ ہو گیا',
      doneBtn: 'مکمل',
      itemsLabel: 'آئٹمز / سامان',
      itemNoteLabel: 'تفصیل / سامان',
      previousBalance: 'پچھلا بقایا',
      thisSale: 'یہ فروخت',
      paymentReceived: 'وصول شدہ رقم',
      totalDueNow: 'کل بقایا',
      customerCredit: 'ایڈوانس / آپ نے دینا ہے',
      monthlyInstallmentLabel: 'ماہانہ قسط',
      remainingMonthsLabel: 'باقی مہینے',
      remainingMonthsCount: (months) => `${months} ماہ`,
      remainingMonthsBreakdown: (regCount, monthly, totalMonths, lastDifferent) =>
        lastDifferent
          ? `${monthly} × ${regCount} + ${lastDifferent}`
          : `${monthly} × ${totalMonths}`,
      remainingMonthsValue: (months, monthly, lastDifferent) =>
        lastDifferent
          ? `${months} ماہ (${monthly} × ${Math.max(1, months - 1)} + ${lastDifferent})`
          : `${months} ماہ (${monthly} × ${months})`,
      nextDueDateLabel: 'اگلی قسط کی تاریخ',
      cashSaleNoBalanceChange: 'نقد فروخت — بقایا رقم میں کوئی تبدیلی نہیں',
      receiptLangLabel: 'رسید اور واٹس ایپ کی زبان:',
      shareImageBtn: 'تصویر شیئر کریں',
      shareImageShort: 'تصویر',
      sharePdfShort: 'PDF',
      downloadImageBtn: 'محفوظ کریں',
      sendWhatsAppBtn: 'واٹس ایپ پر بھیجیں',
      sendWhatsAppShort: 'واٹس ایپ',
      preparingReceipt: 'رسید تیار ہو رہی ہے...',
      feedbackShared: 'رسید شیئر کے لیے تیار ہے',
      feedbackDownloaded: 'رسید فون میں محفوظ ہو گئی',
      paperSizeLabel: 'کاغذ / پرنٹر سائز:',
      paperA4: 'معیاری A4 / پرنٹ',
      paper80mm: '80mm تھرمل',
      paper58mm: '58mm تھرمل',
      printPdfBtn: 'پرنٹ / PDF محفوظ کریں',
      printPdfShort: 'پرنٹ / PDF',
      invoiceBadgeSale: 'فروخت کا بل (INVOICE)',
      invoiceBadgePayment: 'وصولی کی رسید',
      colItem: 'آئٹم',
      colQtyRate: 'تعداد × ریٹ',
      colTotal: 'رقم',
      thermalPrinterTitle: 'تھرمل پرنٹر کنکشن',
      connectBluetoothBtn: 'بلوٹوتھ پرنٹر جوڑیں',
      connectUsbBtn: 'USB / سیریل پرنٹر',
      disconnectPrinterBtn: 'منقطع کریں',
      printThermalBtn: 'تھرمل پرنٹر پر پرنٹ کریں',
      printingThermalBtn: 'پرنٹ ہو رہا ہے...',
      printerConnectedStatus: (name) => `منسلک: ${name}`,
      printerUnsupportedFallback:
        'اس براؤزر یا ڈیوائس پر براہِ راست بلوٹوتھ/USB تھرمل کنکشن دستیاب نہیں۔ اوپر 58mm یا 80mm منتخب کر کے "پرنٹ / PDF" یا "تصویر" استعمال کریں۔',
      printerNoWritableService:
        'اس ڈیوائس میں پرنٹ سروس نہیں ملی۔ براہِ کرم "پرنٹ / PDF" استعمال کریں۔',
      printerConnectFailed: 'پرنٹر سے رابطہ نہیں ہو سکا۔ پرنٹر آن کر کے دوبارہ کوشش کریں۔',
      printerPrintSuccess: 'تھرمل پرنٹر پر پرنٹ بھیج دیا گیا',
      printerPrintFailed:
        'تھرمل پرنٹ مکمل نہیں ہو سکا۔ براہِ کرم "پرنٹ / PDF" یا "تصویر" استعمال کریں۔',
      printFallbackToImage: 'پرنٹ سہولت دستیاب نہ ہونے پر رسید کی تصویر شیئر/محفوظ کی جا رہی ہے',
    },

    itemsSheet: {
      rowLabel: 'آئٹمز شامل کریں',
      rowEmptyHint: 'اختیاری',
      rowSummary: (count, total) => `${count} آئٹمز · ${total}`,
      moreItemsSuffix: (extra) => `+${extra} مزید`,
      title: 'آئٹمز شامل کریں',
      itemNameLabel: 'آئٹم کا نام',
      itemNamePlaceholder: 'مثلاً: لان سوٹ',
      qtyLabel: 'تعداد',
      unitPriceLabel: 'فی قیمت',
      lineTotalLabel: 'کل',
      addAnotherBtn: 'ایک اور آئٹم شامل کریں',
      useTotalBtn: (total) => `کل رقم بطور بل استعمال کریں (${total})`,
      saveItemsBtn: 'محفوظ کریں',
      grandTotalLabel: 'آئٹمز کا کل',
      removeItemAria: 'آئٹم ہٹائیں',
      errEmptyItems: 'کم از کم ایک آئٹم کا نام، تعداد اور قیمت درج کریں۔',
      mismatchTitle: 'رقم آئٹمز کے کل سے مختلف ہے',
      mismatchInline: (entered, itemsTotal) =>
        `توجہ: درج شدہ رقم (${entered}) آئٹمز کے کل (${itemsTotal}) سے مختلف ہے۔`,
      mismatchBody: (entered, itemsTotal) =>
        `آپ نے رقم ${entered} درج کی ہے جبکہ آئٹمز کا کل ${itemsTotal} ہے۔ کیا آپ اسے ایسے ہی محفوظ کرنا چاہتے ہیں؟`,
      useItemsTotalBtn: (itemsTotal) => `آئٹمز کا کل استعمال کریں (${itemsTotal})`,
      saveAnywayBtn: 'ایسے ہی محفوظ کریں',
      pickFromStockBtn: 'سٹاک',
      stockPickerTitle: 'سٹاک سے آئٹم منتخب کریں',
      stockSearchPlaceholder: 'نام، کمپنی، سائز یا کیٹیگری تلاش کریں...',
      noStockMatches: 'اس تلاش سے کوئی سٹاک آئٹم نہیں ملا۔',
      availableLabel: (qty, unit) => `دستیاب: ${qty}${unit ? ` ${unit}` : ''}`,
      overStockWarning: (available, shortBy, unit) =>
        `صرف ${available}${unit ? ` ${unit}` : ''} دستیاب ہے (${shortBy} کم) — پھر بھی محفوظ کر سکتے ہیں۔`,
      unlinkStockAria: 'سٹاک لنک ہٹائیں',
      updatePurchasePriceLabel: 'آئٹم کی خرید قیمت اپ ڈیٹ کریں',
      newItemBtn: '+ نیا آئٹم',
      newItemTitle: 'نیا سٹاک آئٹم',
      newItemNameRequired: 'آئٹم کا نام لکھیں',
      newItemSizeOptional: 'سائز / پیک (اختیاری)',
      newItemSalePriceOptional: 'فروخت قیمت (اختیاری)',
      newItemDuplicatePrompt: (name, size) =>
        `"${name}${size ? ` (${size})` : ''}" اس کاروبار میں پہلے سے موجود ہے۔`,
      useExistingItemBtn: 'موجودہ استعمال کریں',
      notAddedToStock: 'سٹاک میں شامل نہیں',
      salePricePerUnitLabel: 'فروخت قیمت / یونٹ (اختیاری)',
      salePriceBelowPurchaseWarning: 'فروخت قیمت خرید قیمت سے کم ہے',
    },

    entryDetails: {
      title: 'اندراج کی تفصیل',
      typeLabel: 'قسم',
      dateTimeLabel: 'تاریخ اور وقت',
      amountLabel: 'رقم',
      advanceLabel: 'ایڈوانس',
      monthlyLabel: 'ماہانہ قسط',
      itemsLabel: 'آئٹمز',
      noteLabel: 'نوٹ',
      costPriceLabel: 'لاگت قیمت',
      methodLabel: 'ادائیگی کا طریقہ',
      receiptNoLabel: 'رسید نمبر',
      balanceAfterLabel: 'اس اندراج کے بعد بقایا',
      receiptBtn: 'رسید / بل',
      editBtn: 'ترمیم',
      editBillBtn: 'بل میں ترمیم',
      deleteBtn: 'حذف',
      typeCashSale: 'نقد فروخت',
      typeUdhaarSale: 'ادھار',
      typeInstallmentSale: 'اقساط فروخت',
      typePayment: 'وصولی',
      typeAdvance: 'ایڈوانس وصولی',
      typePurchase: 'مال خریداری',
      typeSupplierPayment: 'سپلائر کو ادائیگی',
    },

    privacy: {
      cardTitle: 'پرائیویسی (رازداری)',
      cardDesc: 'آپ کا ڈیٹا کیسے محفوظ رہتا ہے — کوئی سرور نہیں، کوئی اشتہار نہیں۔',
      openBtn: 'پرائیویسی دیکھیں',
      pageTitle: 'پرائیویسی',
      intro: 'قسط کھاتہ آپ کی مکمل رازداری کو مدنظر رکھ کر بنایا گیا ہے۔',
      points: [
        {
          title: 'ڈیٹا صرف آپ کے فون میں رہتا ہے',
          body: 'آپ کے تمام کاروبار، گاہکوں، سپلائرز اور کھاتے کا ریکارڈ صرف آپ کے اپنے فون کی اسٹوریج میں محفوظ رہتا ہے۔',
        },
        {
          title: 'بیک اپ صرف آپ کی اپنی گوگل ڈرائیو میں',
          body: 'اگر آپ بیک اپ لیں تو وہ صرف آپ کے اپنے گوگل ڈرائیو کے خفیہ ایپ فولڈر میں محفوظ ہوتا ہے۔',
        },
        {
          title: 'کوئی سرور نہیں',
          body: 'اس ایپ کا کوئی مرکزی سرور نہیں ہے جہاں آپ کا ڈیٹا بھیجا یا محفوظ کیا جائے۔',
        },
        {
          title: 'کوئی اشتہارات نہیں',
          body: 'اس ایپ میں کوئی اشتہار یا ٹریکنگ نہیں ہے۔',
        },
        {
          title: 'ڈویلپر آپ کا ڈیٹا نہیں دیکھ سکتا',
          body: 'ڈویلپر یا کسی تیسرے فریق کو آپ کے کھاتوں، گاہکوں یا بیک اپ تک کوئی رسائی نہیں۔',
        },
      ],
    },

    reports: {
      title: 'کاروباری رپورٹس',
      subtitle: 'ماہانہ وصولی، کھاتہ خلاصہ اور زائد المیعاد بقایا دار',
      monthLabel: 'مہینہ:',
      yearLabel: 'سال:',
      monthlyCollectionTitle: (monthLabel) => `ماہانہ وصولی (${monthLabel})`,
      collectedLabel: 'وصول شدہ رقم',
      expectedMonthLabel: 'متوقع ماہانہ اقساط',
      collectionRateLabel: 'وصولی کی شرح',
      methodsHeading: 'ادائیگی کے طریقے',
      businessSummaryTitle: 'کاروبار کا خلاصہ',
      totalGaveInstallmentsLabel: 'کل اقساط فروخت (میں نے دیا)',
      totalGaveCashLabel: 'کل نقد فروخت',
      totalCollectedAllTimeLabel: 'کل وصول شدہ رقم (اب تک)',
      totalReceivableLabel: 'موجودہ کل بقایا',
      sixMonthsTitle: 'گزشتہ 6 ماہ کی وصولی',
      defaultersHeading: (count) => `زائد المیعاد بقایا دار (${count})`,
      noDefaulters: 'اس وقت کوئی بھی گاہک زائد المیعاد نہیں ہے۔',
      defaulterMeta: (daysLate, dueDate) => `${daysLate} دن تاخیر · تاریخ ${dueDate}`,
      defaulterMissedMeta: (daysLate, missed, dueDate) =>
        `${daysLate} دن زائد المیعاد · ${missed} قسط باقی · تاریخ ${dueDate}`,
      monthlyPrefix: 'ماہانہ:',
      exportPdfBtn: 'رپورٹ PDF',
      shareImageBtn: 'تصویر شیئر',
      shareWhatsAppBtn: 'واٹس ایپ خلاصہ',
      monthlyProfitTitle: 'ماہانہ منافع اور خرید و فروخت',
      monthlyProfitLabel: 'ماہانہ منافع',
      kpiProfitExplain: 'وصول شدہ رقم پر حاصل منافع',
      kpiSalesExplain: 'اس ماہ کی کل فروخت',
      salesWithoutCostExcluded: (count) =>
        `${count} فروخت میں لاگت درج نہیں، اس لیے منافع میں شامل نہیں`,
      costNotEnteredForSales: (count) => `${count} فروخت کی لاگت درج نہیں`,
      noCostSalesYet: 'اس ماہ کسی فروخت کی لاگت درج نہیں',
      saleMarkupProfitLabel: 'وصول شدہ رقم پر منافع',
      netSalesMinusPurchasesLabel: 'فروخت منفی خریداری (منافع نہیں)',
      monthSalesLabel: 'اس ماہ کی فروخت',
      monthPurchasesLabel: 'اس ماہ کی خریداری',
      monthSupplierPaidLabel: 'سپلائرز کو ادائیگی (اس ماہ)',
      totalSalesAllTimeLabel: 'کل فروخت (اب تک)',
      totalPurchasesAllTimeLabel: 'کل خریداری (اب تک)',
      totalPayableLabel: 'سپلائرز کو دینا ہے (واجب الادا)',
      monthlyDueOverdueLabel: 'ماہانہ واجب / زائد المیعاد',
      suppliersPayableHeading: (count) => `واجب الادا سپلائرز (${count})`,
      noSuppliersPayable: 'کسی سپلائر کا کوئی بقایا واجب الادا نہیں۔',
      printMonthlyTitle: (monthLabel) => `ماہانہ مالی رپورٹ — ${monthLabel}`,
      profitNoteMarkup:
        'صرف ان فروخت سے وصول شدہ رقم پر منافع جن میں لاگت درج ہے؛ بغیر لاگت فروخت شامل نہیں۔',
      profitNoteFallback:
        'لاگت درج نہ ہونے والی فروخت منافع میں شامل نہیں ہوتیں۔',
      feedbackShared: 'ماہانہ رپورٹ تصویر شیئر کے لیے تیار ہے',
      feedbackDownloaded: 'ماہانہ رپورٹ تصویر محفوظ ہو گئی',
      periodThisMonth: 'اس ماہ',
      periodAllTime: 'کل (اب تک)',
      totalProfitBeforeExpensesLabel: 'کل منافع (اخراجات سے پہلے)',
      totalSalesPeriodLabel: 'کل فروخت',
      totalPurchasesPeriodLabel: 'کل خریداری',
      salesWithoutCostAmountLine: (amount) =>
        `بغیر لاگت فروخت: ${amount} (منافع میں شامل نہیں)`,
      noCostSalesPeriod: 'اس مدت میں لاگت والی کوئی فروخت نہیں',
    },

    stock: {
      title: 'سٹاک / انوینٹری',
      totalItems: (n) => `کل آئٹمز (${n})`,
      totalStockValue: 'کل سٹاک ویلیو',
      tabAll: 'تمام آئٹمز',
      tabLowStock: 'کم سٹاک',
      tabLowStockCount: (n) => `کم سٹاک (${n})`,
      searchPlaceholder: 'آئٹم کا نام، کمپنی یا کیٹیگری تلاش کریں...',
      addItemBtn: 'نیا آئٹم شامل کریں',
      editItemTitle: 'آئٹم تبدیل کریں',
      addItemTitle: 'نیا آئٹم شامل کریں',
      nameLabel: 'آئٹم کا نام *',
      namePlaceholder: 'مثلاً: کاٹن سوٹ، شیمپو، چاول وغیرہ',
      errNameRequired: 'براہِ کرم آئٹم کا نام درج کریں۔',
      moreDetails: 'مزید تفصیلات (کمپنی، کیٹیگری، سائز)',
      lessDetails: 'کم تفصیلات دکھائیں',
      companyLabel: 'کمپنی / برانڈ',
      companyPlaceholder: 'مثلاً: گل احمد، یونی لیور وغیرہ',
      categoryLabel: 'کیٹیگری',
      categoryPlaceholder: 'کیٹیگری منتخب کریں یا نئی لکھیں',
      unitLabel: 'یونٹ',
      customUnitLabel: 'کسٹم یونٹ',
      customUnitPlaceholder: 'مثلاً: میٹر، پیس وغیرہ',
      sizeLabel: 'سائز / پیک',
      sizePlaceholder: 'مثلاً: XL، 1 کلو، 500ml وغیرہ',
      openingQtyLabel: 'موجودہ / اوپننگ تعداد',
      purchasePriceLabel: 'خرید قیمت',
      salePriceLabel: 'فروخت قیمت',
      lowStockLimitLabel: 'کم از کم الرٹ حد',
      lowStockLimitHint: 'اس سے کم یا برابر پر الرٹ (طے شدہ: 5)',
      soldQtyHint: (sold) => `بلوں میں فروخت: ${sold}`,
      purchasedQtyHint: (purchased) => `خریداری: ${purchased}`,
      duplicateWarning: 'خبردار: اس نام، کمپنی اور سائز کا آئٹم پہلے سے موجود ہے!',
      deleteItemConfirmTitle: 'آئٹم ڈیلیٹ کریں؟',
      deleteItemConfirmMessage: (name) => `کیا آپ واقعی "${name}" کو سٹاک سے ہٹانا چاہتے ہیں؟`,
      itemSavedToast: 'آئٹم محفوظ ہو گیا',
      itemDeletedToast: 'آئٹم ڈیلیٹ کر دیا گیا',
      emptyStockTitle: 'سٹاک میں کوئی آئٹم نہیں',
      emptyStockBody: 'اپنے کاروبار کے آئٹمز، ان کی قیمت اور موجودہ تعداد کا ریکارڈ رکھنے کے لیے "نیا آئٹم شامل کریں" پر کلک کریں۔',
      emptyLowStockTitle: 'کوئی آئٹم کم سٹاک میں نہیں',
      emptyLowStockBody: 'ماشاءاللہ تمام آئٹمز مناسب تعداد میں موجود ہیں۔',
      noSearchResults: (q) => `"${q}" سے ملتا جلتا کوئی آئٹم نہیں ملا`,
      itemsCount: (n) => `${n} آئٹمز`,
      statusNormal: 'ٹھیک',
      statusLow: 'کم سٹاک',
      statusOut: 'ختم',
      expectedProfitBoxTitle: 'متوقع منافع اگر باقی سٹاک فروخت قیمت پر بکے',
      expectedProfitLabel: 'متوقع منافع',
      expectedLossLabel: 'متوقع نقصان',
      stockValueAtSalePriceLabel: 'فروخت قیمت پر سٹاک کی مالیت',
      expectedProfitSeparateNote: 'الگ اندازہ — اصل منافع میں شامل نہیں۔',
      skippedMissingPriceNote: (count) =>
        `${count} آئٹمز شامل نہیں (خرید یا فروخت قیمت درج نہیں)`,
      lossBadgeLabel: 'نقصان',
      lossPerItemNote: (amount) => `متوقع نقصان: ${amount}`,
      lossItemsCountNote: (count) =>
        `${count} آئٹمز کی فروخت قیمت خرید قیمت سے کم ہے (نقصان کے طور پر شامل)`,
      noExpectedProfitItems: 'متوقع منافع دیکھنے کے لیے سٹاک آئٹمز میں خرید اور فروخت قیمت درج کریں۔',
      units: {
        pcs: 'Pieces (pcs)',
        suit: 'سوٹ (Suit)',
        meter: 'میٹر (m)',
        than: 'تھان (Than)',
        yards: 'گز (yd)',
        kg: 'کلوگرام (kg)',
        gm: 'گرام (gm)',
        ltr: 'لیٹر (ltr)',
        btl: 'بوتل (btl)',
        pkt: 'پیکٹ (pkt)',
        box: 'ڈبہ (Box)',
        dzn: 'درجن (dzn)',
        bdl: 'بنڈل (bdl)',
        bags: 'بوریاں (Bags)',
        ctn: 'کارٹن (ctn)',
        roll: 'رول (Roll)',
        lbs: 'پاؤنڈ (lbs)',
      },
    },

    suppliers: {
      title: 'سپلائرز اور خریداری',
      totalPayableLabel: 'کل دینا ہے (سپلائرز)',
      totalPurchasesAllTimeLabel: 'کل خریداری (اب تک)',
      totalPurchasesMonthLabel: 'اس ماہ خریداری',
      exportListPdfBtn: 'فہرست PDF',
      addNewBtn: 'نیا سپلائر',
      searchPlaceholder: 'سپلائر کا نام، فون یا پتہ تلاش کریں...',
      filterAll: 'سب',
      filterPayable: 'واجب الادا',
      emptyNone: 'ابھی کوئی سپلائر شامل نہیں کیا گیا۔ مال کی خریداری اور ادائیگیوں کے لیے پہلا سپلائر شامل کریں۔',
      emptyNoMatch: 'کوئی سپلائر نہیں ملا',
      addFromSearchBtn: (q) => `"${q}" کو نئے سپلائر کے طور پر شامل کریں`,
      settledLabel: 'حساب برابر',
      advanceLabel: 'ایڈوانس جمع',
      youWillPay: 'دینا ہے',
      supplierAdvanceBadge: 'ایڈوانس',
      modalAddTitle: 'نیا سپلائر شامل کریں',
      modalEditTitle: 'سپلائر کی تفصیلات میں ترمیم',
      nameLabel: 'سپلائر / ہول سیلر کا نام',
      namePlaceholder: 'مثلاً: فیصل آباد کلاتھ ہول سیل',
      phoneLabel: 'فون / واٹس ایپ نمبر (اختیاری)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'مارکیٹ / پتہ (اختیاری)',
      addressPlaceholder: 'مثلاً: اعظم کلاتھ مارکیٹ، لاہور',
      notesLabel: 'نوٹ (اختیاری)',
      notesPlaceholder: 'مثلاً: لان اور کھدر کے سوٹ',
      errNameRequired: 'براہِ کرم سپلائر کا نام درج کریں۔',
      totalPayableHeaderLabel: 'کل واجب الادا (دینا ہے)',
      totalPurchasedLabel: 'کل خریداری',
      totalPaidLabel: 'کل ادائیگی',
      recordPurchaseBtn: 'مال خریدا (بل)',
      paySupplierBtn: 'ادائیگی کی',
      purchaseSheetTitle: 'مال کی خریداری درج کریں',
      paymentSheetTitle: 'سپلائر کو ادائیگی درج کریں',
      amountLabel: 'رقم (PKR)',
      amountPlaceholder: 'مثلاً: 50,000',
      notePurchaseLabel: 'سامان / بل کی تفصیل (اختیاری)',
      notePurchasePlaceholder: 'مثلاً: 40 سوٹ لان بنڈل، بل نمبر 102',
      notePaymentLabel: 'نوٹ / حوالہ (اختیاری)',
      notePaymentPlaceholder: 'مثلاً: بینک ٹرانسفر / نقد ادائیگی',
      methodLabel: 'ادائیگی کا طریقہ',
      dateLabel: 'تاریخ',
      savePurchaseBtn: 'خریداری محفوظ کریں',
      savePaymentBtn: 'ادائیگی محفوظ کریں',
      errAmountRequired: 'براہِ کرم صفر سے زیادہ رقم درج کریں۔',
      entryPurchase: 'مال خریدا (Purchase)',
      entryPayment: 'سپلائر کو ادائیگی',
      colDate: 'تاریخ',
      colDetail: 'تفصیل',
      colPurchase: 'خریداری',
      colPaid: 'ادائیگی',
      colBalance: 'واجب الادا',
      entriesHeading: (count) => `سپلائر کھاتہ اندراجات (${count})`,
      noEntries: 'ابھی کوئی اندراج نہیں۔ نیچے "مال خریدا" یا "ادائیگی کی" دبائیں۔',
      deleteSupplierLabel: 'سپلائر حذف کریں',
      deleteTitle: 'سپلائر کا مکمل کھاتہ حذف کریں؟',
      deleteMessage: (name) =>
        `کیا آپ واقعی "${name}" اور اس کے تمام خریداری/ادائیگی اندراجات حذف کرنا چاہتے ہیں؟ یہ عمل واپس نہیں ہو سکے گا۔`,
      deleteConfirmBtn: 'ہاں، حذف کریں',
      deleteEntryTitle: 'یہ اندراج حذف کریں؟',
      deleteEntryMessage: 'یہ اندراج حذف کریں؟ بقایا رقم دوبارہ حساب ہو جائے گی۔',
      editEntryTitle: 'اندراج میں ترمیم کریں',
      whatsappSummaryBtn: 'واٹس ایپ خلاصہ',
      printSubtitle: 'سپلائر کھاتہ اسٹیٹمنٹ',
      pdfListTitle: 'سپلائرز کے واجب الادا بقایا جات',
      pdfColSupplier: 'سپلائر',
      pdfColPhone: 'فون نمبر',
      pdfColPurchased: 'کل خریداری',
      pdfColPayable: 'واجب الادا',
      totalPayableNowLabel: 'اب کل واجب الادا (دینا ہے)',
      purchaseHeaderLiveTitle: (amount, name) => `${name} سے Rs. ${amount} کی خریداری`,
      paymentHeaderLiveTitle: (amount, name) => `آپ نے ${name} کو Rs. ${amount} ادا کیے`,
      addNotePrompt: 'تفصیل / بل نوٹ شامل کریں (اختیاری)',
    },

    calculator: {
      title: 'بل اور قسط کیلکولیٹر',
      subtitle: 'ایک ہی اسکرین پر ایڈوانس، منافع، ماہانہ قسط اور مکمل شیڈول حساب کریں',
      customerLabel: 'گاہک منتخب کریں (کھاتے میں محفوظ کرنے کے لیے)',
      noCustomerOption: 'صرف حساب کریں (بغیر گاہک)',
      itemNoteLabel: 'سامان / بل کی تفصیل',
      itemNotePlaceholder: 'مثلاً: 5 لان سوٹ + سلائی مشین',
      itemAmountLabel: 'اصل بل / نقد قیمت (PKR)',
      itemAmountPlaceholder: 'مثلاً: 30,000',
      downPaymentLabel: 'ایڈوانس / ڈاؤن پیمنٹ (PKR)',
      downPaymentPlaceholder: 'مثلاً: 6,000',
      markupModeLabel: 'منافع / مارک اپ کا طریقہ',
      modeFixedPkr: 'مقررہ رقم (PKR)',
      modePercent: 'فیصد (%)',
      modeTotalFinanced: 'کل اقساط قیمت',
      markupPkrLabel: 'منافع / مارک اپ (PKR)',
      markupPercentLabel: 'منافع فیصد (%)',
      totalFinancedLabel: 'کل اقساط بل (ایڈوانس سمیت)',
      monthsLabel: 'ماہانہ اقساط کی تعداد (مہینے)',
      monthsPlaceholder: 'مثلاً: 6',
      firstDueDateLabel: 'پہلی قسط کی تاریخ',
      saleDateLabel: 'فروخت کی تاریخ',
      monthlyInstallmentKpi: 'ماہانہ قسط',
      totalPayableKpi: 'کل واجب الادا بل',
      totalMarkupKpi: 'کل منافع / مارک اپ',
      financedPrincipalKpi: 'بقایا اقساط رقم',
      remainingAfterAdvanceLabel: 'ایڈوانس کے بعد باقی',
      scheduleHeading: (months) => `ماہانہ اقساط شیڈول (${months} ماہ)`,
      colNo: 'قسط',
      colDueDate: 'تاریخ',
      colAmount: 'رقم',
      colRemaining: 'باقی بقایا',
      emptyScheduleHint: 'ماہانہ قسط اور مکمل شیڈول دیکھنے کے لیے بل کی رقم اور مہینے درج کریں۔',
      saveToCustomerBtn: 'گاہک کے کھاتے میں محفوظ کریں',
      selectCustomerToSaveHint: 'کھاتے میں محفوظ کرنے کے لیے اوپر گاہک منتخب کریں۔',
      printPdfBtn: 'شیڈول PDF',
      shareImageBtn: 'تصویر شیئر',
      shareWhatsAppBtn: 'واٹس ایپ شیڈول',
      resetBtn: 'صاف کریں',
      errSelectCustomer: 'کھاتے میں محفوظ کرنے کے لیے براہِ کرم گاہک منتخب کریں۔',
      errInvalidAmounts: 'براہِ کرم درست بل رقم درج کریں۔',
      errAdvanceTooHigh: 'ایڈوانس کل بل سے زیادہ نہیں ہو سکتا۔',
      errMonthsRequired: 'براہِ کرم اقساط کے مہینوں کی تعداد درج کریں۔',
      printSubtitle: 'اقساط بل اور ماہانہ شیڈول',
      feedbackShared: 'شیڈول تصویر شیئر کے لیے تیار ہے',
      feedbackDownloaded: 'شیڈول تصویر محفوظ ہو گئی',
      lastInstallmentNote: (lastAmt) => `آخری قسط: ${lastAmt}`,
      customerBarLabel: 'گاہک:',
      customerNone: 'کوئی گاہک منتخب نہیں',
      selectCustomerBtn: 'منتخب کریں',
      changeCustomerBtn: 'تبدیل',
      clearCustomerBtn: 'ہٹائیں',
      selectCustomerModalTitle: 'گاہک منتخب کریں',
      searchCustomerPlaceholder: 'نام یا فون تلاش کریں...',
      monthlyInstallmentBig: 'ماہانہ قسط',
      totalBillShort: 'کل بل',
      remainingShort: 'ایڈوانس کے بعد باقی',
      monthsShort: 'مہینے',
      myProfitShort: 'میرا منافع',
      costPriceRow: 'سامان کی لاگت (PKR)',
      profitRow: 'منافع',
      finalPriceRow: 'حتمی قیمت (PKR)',
      advanceRow: 'ایڈوانس (اختیاری)',
      monthlyRow: 'ماہانہ قسط (PKR)',
      monthsRow: 'مہینوں کی تعداد',
      switchRs: 'Rs.',
      switchPercent: '%',
      switchFinalPrice: 'حتمی قیمت',
      calcByMonthsLink: 'مہینوں سے حساب کریں',
      calcByMonthlyLink: 'ماہانہ قسط سے حساب کریں',
      breakdownEven: (months, monthly) => `${months} × ${monthly}`,
      breakdownWithLast: (reg, monthly, last) => `${reg} × ${monthly} + آخری ${last}`,
      paidInFullLabel: 'مکمل ادا',
      noteCollapsedBtn: 'نوٹ (اختیاری)',
      noteModalTitle: 'سامان / نوٹ (اختیاری)',
      notePlaceholder: 'مثلاً: 3 لان سوٹ',
      sendQuoteWhatsAppBtn: 'واٹس ایپ کوٹ',
      saveToLedgerBtn: 'کھاتے میں محفوظ',
      keyNext: 'اگلا',
      keyClear: 'C',
      errCostOrTotal: 'پہلے لاگت یا حتمی قیمت درج کریں۔',
      errMonthlyOrMonths: 'ماہانہ قسط درج کریں۔',
      rsPrefix: 'Rs.',
      formulaTotalBill: 'کل = لاگت + منافع',
      formulaRemaining: 'باقی = کل − ایڈوانس',
      formulaMonths: 'مہینے = باقی ÷ ماہانہ',
      formulaMonthly: 'ماہانہ = باقی ÷ مہینے',
      formulaMyProfit: 'میرا منافع = کل − لاگت',
      hideKeypadBtn: 'کی پیڈ چھپائیں',
      showKeypadBtn: 'کی پیڈ دکھائیں',
    },

    settings: {
      title: 'ترتیبات اور بیک اپ',
      subtitle: 'کاروبار، زبان، گوگل ڈرائیو بیک اپ، ایکسل (CSV) اور پن لاک',
      sectionBackup: 'بیک اپ',
      sectionSecurity: 'سیکیورٹی',
      sectionApp: 'ایپ',
      sectionDangerZone: 'خطرے کا حصہ',
      languageTitle: 'زبان منتخب کریں (Language)',
      languageDesc:
        'ایپ کی زبان منتخب کریں۔ اردو کے لیے دائیں سے بائیں (RTL) اور رومن اردو یا انگریزی کے لیے بائیں سے دائیں (LTR) ترتیب خودکار تبدیل ہو جائے گی۔',
      urduFontTitle: 'اردو فونٹ (Urdu Font)',
      urduFontDesc:
        'اردو تحریر کے لیے نستعلیق یا سادہ فونٹ منتخب کریں۔ انگریزی حروف اور اعداد ہمیشہ سادہ فونٹ میں رہتے ہیں۔',
      urduFontNastaliq: 'نستعلیق',
      urduFontSimple: 'سادہ',
      colorThemeTitle: 'رنگوں کی تھیم (Color theme)',
      colorThemeDesc: 'اپنی پسند کے رنگ منتخب کریں۔ باقی، آج واجب اور وصول رقم کے رنگ ہمیشہ واضح رہتے ہیں۔',
      themeMulticolor: 'ملٹی کلر (Multicolor)',
      themeCalmBlue: 'ہلکا نیلا (Calm Blue)',
      themeSoftGreen: 'نرم سبز (Soft Green)',
      themeLocalOnlyNote: 'یہ انتخاب صرف اس ڈیوائس پر محفوظ رہتا ہے اور گوگل ڈرائیو میں سنک نہیں ہوتا۔',
      driveTitle: 'گوگل ڈرائیو سنک اور بیک اپ',
      signOutBtn: 'اکاؤنٹ منقطع کریں',
      switchAccountBtn: 'گوگل اکاؤنٹ بدلیں',
      connectedAccountLabel: 'منسلک گوگل اکاؤنٹ:',
      notConnectedAccount: 'ابھی کوئی گوگل اکاؤنٹ منسلک نہیں',
      driveDesc:
        'آپ کے تمام کاروبار اور والٹ کا ڈیٹا صرف آپ کے ذاتی گوگل ڈرائیو کے خفیہ ایپ فولڈر (drive.appdata) میں دو طرفہ سنک (Two-way Merge Sync) ہوتا ہے تاکہ فون اور کمپیوٹر دونوں پر تازہ ڈیٹا رہے۔ پرانے بیک اپ بھی ضم کیے جا سکتے ہیں۔',
      clientIdMissingNote:
        'اس ورژن میں گوگل ڈرائیو سنک ابھی دستیاب نہیں ہے۔ براہِ کرم CSV بیک اپ استعمال کریں۔',
      lastBackupLabel: 'آخری سنک:',
      entriesSinceLabel: 'آخری سنک کے بعد نئی تبدیلیاں:',
      persistentStorageLabel: 'فون کی مستقل اسٹوریج:',
      storageGranted: 'محفوظ (فعال)',
      storageStandard: 'معیاری',
      storageUnsupported: 'براؤزر کے زیرِ انتظام',
      iosStorageWarningTitle: 'آئی فون براؤزر ڈیٹا انتباہ',
      iosStorageWarningBody:
        'یہ ایپ ابھی سفاری براؤزر میں چل رہی ہے (ہوم اسکرین پر شامل نہیں)۔ اگر چند دن استعمال نہ ہو تو iOS براؤزر ڈیٹا مٹا سکتا ہے۔ ایپ کو ہوم اسکرین پر شامل کریں اور اکثر سنک کریں۔',
      iosStandaloneDriveNote:
        'آئی فون ہوم اسکرین موڈ میں گوگل سائن ان مکمل صفحے پر کھل کر خود واپس آتا ہے۔ اگر مسئلہ آئے تو نیچے ایکسل (CSV) بیک اپ استعمال کریں۔',
      exportCsvShareHint:
        'ایکسپورٹ آپ کے آلے پر CSV فائل ڈاؤن لوڈ کرتا ہے، اور "CSV شیئر کریں" (صرف فون پر) فائل شیئر کرتا ہے۔',
      backupNowBtn: 'ابھی سنک کریں',
      restoreDriveBtn: 'ڈرائیو فائلز / بیک اپ ضم کریں',
      syncStatusLabel: 'سنک کی صورتحال:',
      syncStatusReady: 'سنک کے لیے تیار',
      remind20Label: 'ہر 20 نئے اندراجات کے بعد سنک کی یاد دہانی دکھائیں',
      autoSyncLabel: 'آٹو سنک (گوگل ڈرائیو)',
      autoSyncDesc: 'آن ہونے پر ایپ کھلنے، انٹرنیٹ آنے اور آخری تبدیلی کے تقریباً 30 سیکنڈ بعد خودکار سنک کرے گا (صرف پہلے دستی سنک کے بعد)۔',
      encryptionTitle: 'بیک اپ پاس ورڈ (AES-GCM انکرپشن)',
      encryptionWarning:
        'اہم انتباہ: اگر آپ بیک اپ پاس ورڈ سیٹ کریں اور بعد میں بھول جائیں تو انکرپٹڈ بیک اپ کو کسی صورت واپس نہیں کھولا جا سکے گا۔ پاس ورڈ محفوظ جگہ لکھ لیں۔',
      encryptionActive: 'بیک اپ انکرپشن فعال ہے (AES-256-GCM + PBKDF2)',
      removePasswordBtn: 'بیک اپ پاس ورڈ ختم کریں',
      newPasswordPlaceholder: 'نیا بیک اپ پاس ورڈ (کم از کم 4 حروف)',
      confirmPasswordPlaceholder: 'پاس ورڈ دوبارہ درج کریں',
      savePasswordBtn: 'بیک اپ پاس ورڈ محفوظ کریں',
      csvTitle: 'ایکسل (CSV) بیک اپ — بغیر گوگل',
      csvDesc:
        'تمام کاروبار، گاہکوں اور کھاتہ اندراجات کو ایکسل (CSV) فائل میں محفوظ کریں یا پہلے سے محفوظ CSV واپس لوڈ کریں۔',
      exportCsvBtn: 'ایکسل (CSV) بیک اپ',
      shareCsvBtn: 'CSV شیئر کریں',
      importCsvBtn: 'CSV سے بحال کریں',
      pinTitle: '4 ہندسوں کا ایپ پن لاک',
      pinDesc: 'ایپ کھولتے وقت 4 ہندسوں کا پن کوڈ مانگنے کے لیے لاک فعال کریں۔',
      pinActiveText: 'پن لاک اس وقت فعال ہے۔',
      disablePinBtn: 'پن لاک بند کریں',
      pinPlaceholder: '4 ہندسوں کا پن',
      pinConfirmPlaceholder: 'دوبارہ پن',
      enablePinBtn: 'پن لاک فعال کریں',
      thermalOptionTitle: 'رسید پر تھرمل پرنٹر کنکشن دکھائیں',
      thermalOptionDesc:
        'اگر آپ بلوٹوتھ یا USB تھرمل پرنٹر استعمال کرتے ہیں تو اسے آن کریں۔ بند ہونے پر رسید پر صرف سادہ پرنٹ/PDF بٹن دکھائی دے گا۔',
      thermalOptionOn: 'آن (دکھائیں)',
      thermalOptionOff: 'بند (چھپائیں)',
      pwaTitle: 'فون پر انسٹالیشن (PWA)',
      pwaDesc:
        'یہ ایپ گوگل پلے اسٹور کے بغیر براہِ راست آپ کے فون کی ہوم اسکرین پر انسٹال ہو جاتی ہے اور مکمل طور پر آف لائن چلتی ہے۔',
      resetTitle: 'نئے سرے سے شروع کریں / تمام ڈیٹا صاف کریں',
      resetDesc:
        'اگر آپ آزمائشی ڈیٹا مٹا کر نیا کاروباری کھاتہ شروع کرنا چاہتے ہیں تو اس فون سے تمام کاروبار، گاہک، سپلائرز اور اندراجات صاف کر دیں۔ آپ کا گوگل ڈرائیو بیک اپ محفوظ رہے گا۔',
      resetBtn: 'نئے سرے سے شروع کریں (تمام ڈیٹا مٹائیں)',
      resetStep1Title: 'تمام مقامی ڈیٹا مٹائیں؟ (مرحلہ 1 از 2)',
      resetStep1Body: (businesses, customers, suppliers) =>
        `اس فون سے ${businesses} کاروبار، ${customers} گاہک، ${suppliers} سپلائرز اور تمام کھاتہ اندراجات مستقل طور پر حذف ہو جائیں گے۔ اگر آپ کو یہ ڈیٹا بعد میں چاہیے تو پہلے گوگل ڈرائیو یا CSV بیک اپ لے لیں۔`,
      resetStep1ContinueBtn: 'آگے بڑھیں',
      resetStep2Title: 'آخری تصدیق (مرحلہ 2 از 2)',
      resetStep2Body:
        'کیا آپ واقعی تمام مقامی ڈیٹا مکمل طور پر صاف کر کے بالکل نیا کھاتہ (0 گاہک، 0 روپے بقایا) شروع کرنا چاہتے ہیں؟ یہ عمل واپس نہیں ہو سکتا۔',
      resetStep2TypePrompt: 'تمام ڈیٹا مستقل حذف کرنے کی تصدیق کے لیے نیچے بالکل RESET لکھیں:',
      resetStep2Placeholder: 'RESET لکھیں',
      resetStep2ConfirmBtn: 'ہاں، تمام ڈیٹا صاف کریں',
      csvConfirmTitle: 'CSV سے ڈیٹا بحال کریں؟',
      csvConfirmBody: (businesses, custs, entries) =>
        `اس فائل میں ${businesses} کاروبار، ${custs} گاہک اور ${entries} کھاتہ اندراجات موجود ہیں۔ موجودہ ڈیٹا تبدیل ہو کر یہ ڈیٹا لوڈ ہو جائے گا۔`,
      csvConfirmBtn: 'ہاں، بحال کریں',
      digiKhataTitle: 'تصدیق شدہ DigiKhata JSON ضم کریں',
      digiKhataDesc:
        'موجودہ ڈیٹا صاف کیے بغیر تصدیق شدہ DigiKhata JSON فائل سے گاہک (بشمول بیلنس کلیئر شدہ) اور سپلائرز کو موجودہ کاروبار میں محفوظ طریقے سے ضم کریں۔ دیگر کاروبار محفوظ رہیں گے۔',
      digiKhataPickFileBtn: 'JSON فائل منتخب کریں',
      digiKhataPasteBtn: 'JSON ٹیکسٹ پیسٹ کریں',
      digiKhataPasteTitle: 'Reconciled DigiKhata JSON پیسٹ کریں',
      digiKhataPastePlaceholder: 'یہاں مکمل JSON پیسٹ کریں...',
      digiKhataParseBtn: 'جانچیں اور پیش نظارہ دیکھیں',
      digiKhataConfirmTitle: 'DigiKhata ڈیٹا ضم کریں؟',
      digiKhataTargetLabel: 'مطلوبہ کاروبار:',
      digiKhataCustomersLabel: 'گاہک:',
      digiKhataDebitLabel: 'کل ڈیبٹ (دیا):',
      digiKhataCreditLabel: 'کل کریڈٹ (ملا):',
      digiKhataReceivableLabel: 'خالص واجب الوصول:',
      digiKhataSuppliersLabel: 'سپلائرز:',
      digiKhataPayableLabel: 'خالص واجب الادا:',
      digiKhataSettledNote: (custSettled, supSettled) =>
        `شامل کلیئر شدہ کھاتے: ${custSettled} گاہک، ${supSettled} سپلائرز`,
      digiKhataMatchDiff: 'ضم کرنے سے پہلے نیچے درج کل رقم چیک کر لیں',
      digiKhataSafeNote:
        'حفاظتی یقین دہانی: کوئی بھی موجودہ ڈیٹا صاف نہیں ہوگا اور دیگر کاروبار یا والٹ ریکارڈ میں کوئی تبدیلی نہیں ہوگی۔',
      digiKhataNoTargetError:
        'امپورٹ کے لیے کوئی فعال کاروبار نہیں ملا۔ براہ کرم پہلے کاروبار منتخب کریں یا بنائیں۔',
      digiKhataConfirmBtn: 'ہاں، ضم کریں',
    },

    whatsappModal: {
      title: 'واٹس ایپ پیغام بھیجیں',
      messageLangLabel: 'پیغام کی زبان منتخب کریں:',
      messagePreviewLabel: 'پیغام (بھیجنے سے پہلے تبدیل کر سکتے ہیں):',
      recipientLabel: 'وصول کنندہ:',
      noPhonePickInWhatsApp: 'نمبر درج نہیں — واٹس ایپ میں رابطہ خود منتخب کریں',
      openWhatsAppBtn: 'واٹس ایپ میں کھولیں',
    },

    whatsappTemplates: {
      reminder: (p) => {
        const lines = [
          'السلام علیکم',
          p.customerName,
          '',
          p.isOverdue
            ? 'آپ کے کھاتے میں قسط کی ادائیگی واجب الادا ہے'
            : 'آپ کے کھاتے کی یاد دہانی',
          '',
        ];
        if (p.overdueAmount) {
          lines.push(
            p.overdueSinceDate
              ? `زائد المیعاد: ${p.overdueAmount}، ${p.overdueSinceDate} سے`
              : `زائد المیعاد: ${p.overdueAmount}`
          );
        }
        if (p.dueTodayAmount) {
          lines.push(`آج واجب الادا: ${p.dueTodayAmount}`);
        }
        lines.push(`کل بقایا: ${p.totalBalance}`);
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('براہِ کرم وقت پر ادائیگی فرما دیں۔ شکریہ');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      bill: (p) => {
        const lines = [
          'السلام علیکم',
          p.customerName,
          '',
          p.isCashSale
            ? 'نقد فروخت کی تفصیل'
            : p.thisSale
              ? 'فروخت / کھاتہ بل'
              : 'وصولی کی رسید',
          p.date,
        ];
        if (p.receiptNo) {
          lines.push(`رسید نمبر: ${p.receiptNo}`);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('آئٹمز:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        if (p.itemNote) {
          lines.push(`تفصیل: ${p.itemNote}`);
        }
        lines.push('');
        if (p.previousBalance !== undefined) {
          lines.push(`پچھلا بقایا: ${p.previousBalance}`);
        }
        if (p.thisSale !== undefined) {
          lines.push(`یہ فروخت: ${p.thisSale}`);
        }
        if (p.paymentReceived !== undefined) {
          lines.push(`وصول شدہ: ${p.paymentReceived}`);
        }
        lines.push(
          p.isCredit
            ? `ایڈوانس / آپ نے دینا ہے: ${p.totalDueNow}`
            : `کل بقایا: ${p.totalDueNow}`
        );
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('شکریہ');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        if (p.shopAddress) lines.push(p.shopAddress);
        return lines.join('\n');
      },
      supplierSummary: (p) => {
        const lines = [
          'السلام علیکم',
          p.supplierName,
          '',
          'سپلائر کھاتہ خلاصہ',
          p.date,
          '',
          'کل خریداری:',
          p.totalPurchased,
          'کل ادائیگی:',
          p.totalPaid,
          p.isAdvance ? 'ایڈوانس جمع:' : 'اب کل واجب الادا:',
          p.payableNow,
        ];
        if (p.lastEntryLine) {
          lines.push('');
          lines.push(p.lastEntryLine);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('آئٹمز:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        lines.push('');
        lines.push('شکریہ');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      schedule: (p) => {
        const lines = ['السلام علیکم'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('اقساط بل اور ماہانہ شیڈول');
        if (p.itemNote) {
          lines.push('تفصیل / سامان:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('کل بل:');
        lines.push(p.totalPayable);
        lines.push('ایڈوانس:');
        lines.push(p.advance);
        lines.push('ماہانہ قسط:');
        lines.push(p.monthlyInstallment);
        lines.push('کل مہینے:');
        lines.push(String(p.months));
        if (p.lastInstallment) {
          lines.push('آخری قسط:');
          lines.push(p.lastInstallment);
        }
        lines.push('پہلی قسط کی تاریخ:');
        lines.push(p.firstDueDate);
        lines.push('');
        lines.push('شکریہ');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      monthlyReport: (p) => {
        const lines = [
          p.shopName,
          '',
          'ماہانہ مالی خلاصہ',
          p.monthLabel,
          '',
          'ماہانہ منافع:',
          p.monthlyProfit,
          'اس ماہ کی فروخت:',
          p.monthSales,
          'اس ماہ کی خریداری:',
          p.monthPurchases,
          'اس ماہ کی وصولی:',
          p.monthCollection,
          '',
          'کل لینا ہے (گاہک):',
          p.totalReceivable,
          'کل دینا ہے (سپلائرز):',
          p.totalPayable,
          'زائد المیعاد اقساط:',
          p.overdueTotal,
        ];
        if (p.shopPhone) {
          lines.push('');
          lines.push(p.shopPhone);
        }
        return lines.join('\n');
      },
      calculatorQuote: (p) => {
        const lines = ['السلام علیکم'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('اقساط کوٹیشن');
        if (p.itemNote) {
          lines.push('تفصیل / سامان:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('کل بل:');
        lines.push(p.totalBill);
        lines.push('ایڈوانس:');
        lines.push(p.advance);
        lines.push('ماہانہ قسط:');
        lines.push(p.monthlyInstallment);
        lines.push('مہینے:');
        lines.push(p.monthsText);
        lines.push('');
        lines.push('شکریہ');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
    },

    canvasReceipt: {
      subtitlePayment: (phone) => (phone ? `وصولی کی رسید  ·  ${phone}` : 'وصولی کی رسمی رسید'),
      subtitleBill: (phone) => (phone ? `کھاتہ بل  ·  ${phone}` : 'فروخت اور کھاتہ بل'),
      receiptNo: (no) => `رسید نمبر: ${no}`,
      date: (d) => `تاریخ: ${d}`,
      paidHeading: 'وصول شدہ رقم',
      saleHeading: 'فروخت (میں نے دیا)',
      cashSaleHeading: 'نقد فروخت',
      customerName: 'گاہک کا نام',
      phone: 'فون نمبر',
      items: 'آئٹمز',
      itemNote: 'تفصیل / سامان',
      method: 'ادائیگی کا طریقہ',
      previousBalance: 'پچھلا بقایا',
      thisSale: 'یہ فروخت',
      paymentReceived: 'وصول شدہ رقم',
      totalDueNow: 'کل بقایا',
      customerCredit: 'ایڈوانس / آپ نے دینا ہے',
      monthlyInstallment: 'ماہانہ قسط',
      remainingMonths: 'باقی مہینے',
      installmentPlan: 'قسط کی تفصیل',
      nextDueDate: 'اگلی قسط کی تاریخ',
      footer: 'آپ کے اعتماد کا شکریہ — کمپیوٹرائزڈ کھاتہ رسید',
    },

    canvasLedger: {
      subtitle: 'گاہک کا مکمل کھاتہ',
      date: (d) => `تاریخ: ${d}`,
      phone: (p) => `فون: ${p}`,
      monthlyPlan: (amt, due) =>
        due ? `ماہانہ قسط: ${amt}  ·  اگلی تاریخ: ${due}` : `ماہانہ قسط: ${amt}`,
      colDate: 'تاریخ',
      colDetail: 'تفصیل',
      colGave: 'خریداری',
      colGot: 'ادائیگی',
      colBalance: 'بقایا',
      entryPurchaseCash: 'نقد خریداری (بقایا میں شامل نہیں)',
      entryPurchaseInstallment: 'خریداری (اقساط)',
      entryPurchaseUdhaar: 'خریداری (ادھار)',
      entryPayment: 'ادائیگی',
      totalDueNow: 'کل بقایا',
      noEntries: 'ابھی کوئی اندراج نہیں۔',
      moreEntriesNote: (count) => `مزید ${count} پرانے اندراجات PDF رپورٹ میں دیکھیں`,
    },

    modals: {
      restoreTitle: 'گوگل ڈرائیو فائل ضم (Merge) کریں؟',
      latestFound: 'منتخب فائل:',
      dateLabel: 'تاریخ:',
      sizeLabel: 'سائز:',
      availableBackups: (count) => `دستیاب سنک اور بیک اپ فائلیں (${count}):`,
      overwriteWarning:
        'اسمارٹ مرج: ہر ریکارڈ تازہ ترین ترمیم (updatedAt) کے مطابق دونوں طرف سے ملایا جائے گا اور حذف شدہ اندراجات حذف ہی رہیں گے — نیا مقامی ڈیٹا ضائع نہیں ہوگا۔',
      confirmRestoreBtn: 'ہاں، ضم اور سنک کریں',
      restoringBtn: 'ضم ہو رہا ہے...',
      decryptTitle: 'بیک اپ پاس ورڈ درج کریں',
      decryptBody:
        'یہ سنک / بیک اپ فائل AES-GCM سے محفوظ (Encrypted) ہے۔ ڈیٹا ان لاک کر کے سنک کرنے کے لیے اپنا بیک اپ پاس ورڈ درج کریں۔',
      decryptPlaceholder: 'بیک اپ پاس ورڈ',
      decryptSubmitBtn: 'ان لاک اور سنک کریں',
      decryptingBtn: 'کھول رہا ہے...',
      pruneTitle: 'پرانے بیک اپ حذف کریں؟',
      pruneBody: (count) =>
        `گوگل ڈرائیو میں تازہ ترین 5 بیک اپ محفوظ ہیں۔ کیا ${count} پرانی بیک اپ فائلیں حذف کر دی جائیں؟`,
      pruneConfirmBtn: 'ہاں، پرانے حذف کریں',
      pruneKeepBtn: 'رہنے دیں',
      driveFallbackTitle: 'گوگل سائن ان مکمل نہیں ہو سکا',
      driveFallbackSuggestion:
        'پریشان نہ ہوں — آپ گوگل کے بغیر بھی نیچے موجود بٹن سے اپنا مکمل ڈیٹا ایکسل (CSV) فائل میں محفوظ کر سکتے ہیں۔',
      driveFallbackCsvBtn: 'ابھی ایکسل (CSV) بیک اپ لیں',
      driveFallbackOpenSettingsBtn: 'بیک اپ ترتیبات کھولیں',
      driveFallbackTryAgainBtn: 'دوبارہ گوگل آزمائیں',
      driveFallbackIosHint:
        'آئی فون صارفین کے لیے مشورہ: اگر ہوم اسکرین موڈ میں گوگل سائن ان نہ کھلے تو CSV بیک اپ سے Files یا iCloud میں محفوظ کر لیں۔',
    },

    toasts: {
      dbLoadError: 'ڈیٹا بیس لوڈ کرنے میں خرابی پیش آئی۔',
      businessCreated: 'نیا کاروبار شامل ہو گیا',
      businessUpdated: 'کاروبار کی تفصیلات محفوظ ہو گئیں',
      businessDeleted: 'کاروبار حذف کر دیا گیا',
      businessSwitched: (name) => `کاروبار تبدیل ہو گیا: ${name}`,
      customerAdded: 'نیا گاہک شامل ہو گیا',
      customerUpdated: 'گاہک کی معلومات اپڈیٹ ہو گئیں',
      customerDeleted: 'گاہک اور اس کا کھاتہ حذف کر دیا گیا',
      entrySaved: 'کھاتہ اندراج محفوظ ہو گیا',
      entryUpdated: 'اندراج اپڈیٹ ہو گیا',
      entryDeleted: 'اندراج حذف کر دیا گیا',
      planUpdated: 'ماہانہ قسط اور تاریخ محفوظ ہو گئی',
      allDataReset: 'تمام مقامی ڈیٹا صاف ہو گیا — نیا کھاتہ شروع کریں',
      driveAccountConnected: (account) => `گوگل اکاؤنٹ منسلک ہو گیا: ${account}`,
      backupEncryptedSuccess: 'ڈیٹا انکرپٹڈ طریقے سے گوگل ڈرائیو کے ساتھ سنک ہو گیا!',
      backupSuccess: 'گوگل ڈرائیو کے ساتھ دو طرفہ سنک کامیابی سے مکمل ہو گیا!',
      backupError: 'سنک کے دوران خرابی پیش آئی۔',
      syncSkippedUnreadableDuplicates: (count) =>
        `سنک مکمل ہوا، مگر ${count} اضافی سنک فائل (مختلف پاس ورڈ یا ناقابلِ خواندگی) حذف کیے بغیر چھوڑ دی گئی۔`,
      prunedSuccess: (count) => `${count} پرانے بیک اپ حذف کر دیے گئے (تازہ ترین 5 محفوظ ہیں)`,
      pruneError: 'پرانے بیک اپ حذف کرنے میں خرابی آئی۔',
      noBackupFound: 'گوگل ڈرائیو میں کوئی سنک یا بیک اپ فائل نہیں ملی — آپ نیا کاروبار شروع کر سکتے ہیں۔',
      driveConnectError: 'گوگل ڈرائیو سے رابطہ نہیں ہو سکا۔',
      restoreSuccess: 'ڈرائیو ڈیٹا کامیابی سے ضم اور سنک ہو گیا!',
      restoreError: 'ڈرائیو ڈیٹا ضم کرنے میں خرابی پیش آئی۔',
      wrongDecryptPassword: 'غلط پاس ورڈ',
      csvRestored: 'CSV سے تمام ڈیٹا کامیابی سے بحال ہو گیا!',
      csvExported: 'فائل ڈاؤن لوڈ ہو گئی۔ اپنا Downloads فولڈر چیک کریں۔',
      csvShared: 'ایکسل (CSV) بیک اپ شیئر / محفوظ کرنے کے لیے تیار ہے',
      csvReadError: 'CSV فائل پڑھنے میں خرابی آئی۔',
      digiKhataImported: (bizName, custCount, receivable, supCount, payable) =>
        `${bizName} میں کامیابی سے ضم ہو گیا: ${custCount} گاہک (لینا ہے: ${receivable})، ${supCount} سپلائرز (دینا ہے: ${payable})۔`,
      digiKhataError: 'DigiKhata JSON پڑھنے یا ضم کرنے میں خرابی پیش آئی۔',
      pinMustBe4: 'براہِ کرم صرف 4 ہندسوں (0-9) کا پن درج کریں۔',
      pinMismatch: 'دونوں پن کوڈ آپس میں نہیں ملتے۔',
      pinEnabled: '4 ہندسوں کا پن لاک فعال ہو گیا',
      pinDisabled: 'پن لاک ختم کر دیا گیا',
      passMin4: 'بیک اپ پاس ورڈ کم از کم 4 حروف کا ہونا چاہیے۔',
      passMismatch: 'دونوں پاس ورڈ آپس میں نہیں ملتے۔',
      passSaved: 'بیک اپ انکرپشن پاس ورڈ محفوظ ہو گیا (AES-GCM)',
      passRemoved: 'بیک اپ پاس ورڈ ہٹا دیا گیا — آئندہ بیک اپ عام JSON میں ہوں گے',
      driveSignedOut: 'گوگل ڈرائیو سیشن بند کر دیا گیا',
      languageSaved: 'زبان تبدیل ہو گئی',
      driveRedirectResume: 'گوگل سائن ان مکمل — کارروائی جاری ہے...',
      supplierAdded: 'نیا سپلائر شامل ہو گیا',
      supplierUpdated: 'سپلائر کی تفصیلات محفوظ ہو گئیں',
      supplierDeleted: 'سپلائر اور اس کا کھاتہ حذف کر دیا گیا',
      supplierEntrySaved: 'سپلائر اندراج محفوظ ہو گیا',
      supplierEntryUpdated: 'سپلائر اندراج اپڈیٹ ہو گیا',
      supplierEntryDeleted: 'سپلائر اندراج حذف کر دیا گیا',
    },

    driveErrors: {
      offline: 'انٹرنیٹ کنکشن دستیاب نہیں ہے۔ گوگل ڈرائیو سنک کے لیے آن لائن ہونا ضروری ہے۔',
      clientIdMissing:
        'اس ورژن میں گوگل ڈرائیو بیک اپ ابھی دستیاب نہیں ہے۔ براہِ کرم CSV بیک اپ استعمال کریں۔',
      gisNotLoaded:
        'گوگل سائن ان اسکرپٹ لوڈ نہیں ہو سکی۔ براہِ کرم انٹرنیٹ چیک کریں یا ایکسل (CSV) بیک اپ استعمال کریں۔',
      signInFailed: 'گوگل سائن ان مکمل نہیں ہو سکا۔ دوبارہ کوشش کریں یا CSV بیک اپ استعمال کریں۔',
      popupClosed: 'گوگل سائن ان ونڈو بند کر دی گئی۔',
      popupBlocked:
        'اس براؤزر میں گوگل سائن ان پاپ اپ بلاک ہو گیا۔ براہِ کرم CSV بیک اپ استعمال کریں یا سفاری میں کھول کر آزمائیں۔',
      signInError: 'گوگل سائن ان کے دوران خرابی آئی۔ براہِ کرم CSV بیک اپ استعمال کریں۔',
      redirectError: 'گوگل سائن ان واپس آنے میں مسئلہ پیش آیا۔ دوبارہ کوشش کریں یا CSV بیک اپ لیں۔',
      sessionExpired: 'گوگل سیشن ختم ہو گیا ہے۔ براہِ کرم دوبارہ سائن ان کریں۔',
      listFailed: (status) => `بیک اپ فہرست حاصل کرنے میں ناکامی (${status})`,
      uploadFailed: (status) => `سنک اپلوڈ ناکام (${status})`,
      downloadFailed: (status) => `سنک ڈاؤن لوڈ ناکام (${status})`,
      invalidFormat: 'یہ درست قسط کھاتہ سنک/بیک اپ فائل نہیں ہے۔',
      wrongPassword: 'غلط بیک اپ پاس ورڈ — ڈیٹا ان لاک نہیں ہو سکا۔',
      syncConflict: 'دوسرے آلے پر ابھی تبدیلی ہوئی تھی — براہِ کرم دوبارہ "ابھی سنک کریں" دبائیں۔',
      syncUnreadablePasswordRequired:
        'ڈرائیو پر موجود ایک یا زیادہ سنک فائلیں موجودہ پاس ورڈ سے نہیں کھل سکیں۔ سنک روک دیا گیا ہے اور کوئی تبدیلی نہیں کی گئی۔ براہِ کرم درست پاس ورڈ درج کریں۔',
      firstSyncBusinessConflict: (localName, remoteName) =>
        `پہلی سنک روک دی گئی ہے کیونکہ اس آلے ("${localName}") اور ڈرائیو ("${remoteName}") دونوں میں ایک ہی پرانی ڈیفالٹ دکان ID اور الگ الگ ڈیٹا موجود ہے۔ کوئی تبدیلی یا اپلوڈ نہیں کیا گیا۔ براہِ کرم سنک سے پہلے کسی ایک کا نام/ڈیٹا چیک کریں۔`,
      clockSkewWarning: (diffMinutes) =>
        `آلے کی گھڑی گوگل کے وقت سے ${diffMinutes} منٹ مختلف ہے۔ سنک روک دیا گیا ہے اور کوئی تبدیلی یا اپلوڈ نہیں کیا گیا۔ براہِ کرم آلے کی تاریخ اور وقت درست کریں۔`,
      serverTimeUnavailable:
        'گوگل ڈرائیو سے سرور کا وقت حاصل نہیں ہو سکا، اس لیے محفوظ رہنے کے لیے سنک روک دیا گیا ہے۔ کوئی تبدیلی یا اپلوڈ نہیں کیا گیا۔',
    },

    csvErrors: {
      emptyFile: 'CSV فائل خالی ہے یا درست نہیں ہے۔',
      invalidFile: 'یہ قسط کھاتہ کی درست CSV بیک اپ فائل نہیں ہے۔',
    },

    wallet: {
      title: 'والٹ',
      subtitle: 'ذاتی آمدن اور اخراجات',
      totalMoney: 'کل رقم',
      accountsTitle: 'اکاؤنٹس',
      addAccountBtn: '+ اکاؤنٹ',
      editAccountTitle: 'اکاؤنٹ میں ترمیم',
      addAccountTitle: 'نیا اکاؤنٹ شامل کریں',
      accountNameLabel: 'اکاؤنٹ کا نام',
      accountNamePlaceholder: 'مثلاً جاز کیش، میزان بینک',
      accountTypeLabel: 'اکاؤنٹ کی قسم',
      openingBalanceLabel: 'ابتدائی بیلنس (اختیاری)',
      accountTypes: {
        cash: 'نقد',
        bank: 'بینک',
        mobile: 'موبائل والٹ',
        other: 'دیگر',
      },
      defaultCashAccount: 'نقد رقم (ہاتھ میں)',
      renameAccount: 'ترمیم',
      deleteAccount: 'حذف',
      deleteAccountTitle: 'اکاؤنٹ حذف کریں؟',
      deleteAccountBody: (name) => `کیا آپ واقعی "${name}" اکاؤنٹ حذف کرنا چاہتے ہیں؟`,
      cannotDeleteAccountHasEntries:
        'اس اکاؤنٹ میں اندراجات موجود ہیں، اسے حذف نہیں کیا جا سکتا۔',
      cannotDeleteLastAccount: 'کم از کم ایک اکاؤنٹ رہنا ضروری ہے۔',
      accountNameRequired: 'اکاؤنٹ کا نام درج کریں۔',
      accountSaved: 'اکاؤنٹ محفوظ ہو گیا',
      accountDeleted: 'اکاؤنٹ حذف ہو گیا',
      moneyInBtn: '+ رقم آئی',
      moneyOutBtn: '- رقم گئی',
      transferBtn: 'ٹرانسفر',
      incomeLabel: 'آمدن',
      expenseLabel: 'اخراجات',
      savedLabel: 'خالص نقد تبدیلی',
      overspentLabel: 'زیادہ خرچ',
      incomeBySource: 'ذرائع کے مطابق آمدن',
      expenseByCategory: 'کیٹیگری کے مطابق اخراجات',
      noIncomeThisMonth: 'اس مہینے کوئی آمدن درج نہیں۔',
      noExpenseThisMonth: 'اس مہینے کوئی خرچ درج نہیں۔',
      manageCategoriesBtn: 'کیٹیگریز',
      manageCategoriesTitle: 'کیٹیگریز کا انتظام',
      inCategoriesTab: 'آمدن',
      outCategoriesTab: 'اخراجات',
      newCategoryPlaceholder: 'نئی کیٹیگری کا نام...',
      addCategoryBtn: 'شامل کریں',
      defaultBadge: 'بنیادی',
      categoryNameRequired: 'کیٹیگری کا نام درج کریں۔',
      categorySaved: 'کیٹیگری محفوظ ہو گئی',
      categoryDeleted: 'کیٹیگری حذف ہو گئی',
      cannotDeleteCategoryHasEntries:
        'اس کیٹیگری میں اندراجات موجود ہیں، اسے حذف نہیں کیا جا سکتا۔',
      deleteCategoryTitle: 'کیٹیگری حذف کریں؟',
      deleteCategoryBody: (name) => `کیا آپ واقعی "${name}" کیٹیگری حذف کرنا چاہتے ہیں؟`,
      entriesTitle: 'ماہانہ اندراجات',
      filterAll: 'سب',
      filterIn: 'آئی',
      filterOut: 'گئی',
      noEntriesThisMonth: 'اس مہینے کوئی اندراج نہیں۔ اوپر دیے گئے بٹنوں سے رقم درج کریں۔',
      transferTag: 'ٹرانسفر',
      transferArrow: (from, to) => `${from} ← ${to}`,
      entryTitleIn: (amountStr) => `رقم آئی Rs. ${amountStr}`,
      entryTitleOut: (amountStr) => `رقم گئی Rs. ${amountStr}`,
      entryTitleTransfer: (amountStr) => `ٹرانسفر Rs. ${amountStr}`,
      editEntryTitleIn: 'آمدن میں ترمیم',
      editEntryTitleOut: 'خرچ میں ترمیم',
      editEntryTitleTransfer: 'ٹرانسفر میں ترمیم',
      amountLabel: 'رقم',
      categoryLabel: 'کیٹیگری',
      accountLabel: 'اکاؤنٹ',
      fromAccountLabel: 'کس اکاؤنٹ سے',
      toAccountLabel: 'کس اکاؤنٹ میں',
      dateLabel: 'تاریخ',
      noteLabel: 'نوٹ (اختیاری)',
      notePlaceholder: 'تفصیل لکھیں...',
      saveEntryBtn: 'محفوظ کریں',
      updateEntryBtn: 'اپ ڈیٹ کریں',
      deleteEntryBtn: 'اندراج حذف کریں',
      deleteEntryTitle: 'اندراج حذف کریں؟',
      deleteEntryBody: 'کیا آپ واقعی یہ والٹ اندراج حذف کرنا چاہتے ہیں؟',
      amountRequired: 'براہِ کرم صفر سے بڑی رقم درج کریں۔',
      categoryRequired: 'براہِ کرم کیٹیگری منتخب کریں۔',
      accountRequired: 'براہِ کرم اکاؤنٹ منتخب کریں۔',
      accountsMustDiffer: 'دونوں اکاؤنٹس مختلف ہونے چاہئیں۔',
      needTwoAccountsForTransfer:
        'ٹرانسفر کے لیے کم از کم 2 اکاؤنٹس درکار ہیں۔ پہلے ایک نیا اکاؤنٹ شامل کریں۔',
      entrySaved: 'والٹ اندراج محفوظ ہو گیا',
      entryUpdated: 'والٹ اندراج اپ ڈیٹ ہو گیا',
      entryDeleted: 'والٹ اندراج حذف ہو گیا',
      prevMonthAria: 'پچھلا مہینہ',
      nextMonthAria: 'اگلا مہینہ',
      saveFailed: 'محفوظ کرنے میں خرابی پیش آئی۔ دوبارہ کوشش کریں۔',
      systemBadge: 'سسٹم',
      businessBadge: 'کاروبار',
      linkedEditHint: 'اس میں تبدیلی گاہک یا سپلائر کے کھاتے سے کریں',
      sourceFilterAll: 'سب',
      sourceFilterPersonal: 'ذاتی',
      sourceFilterBusiness: 'کاروبار',
      businessLinkTitle: 'کاروباری رقم کا والٹ لنک',
      linkBusinessToggle: 'کاروباری رقم کو والٹ سے جوڑیں',
      linkBusinessOffNote: 'بند — نئی فروخت اور ادائیگیاں والٹ میں شامل نہیں ہوں گی',
      defaultBusinessAccountLabel: 'کاروباری رقم کا بنیادی اکاؤنٹ',
      addShopAccountBtn: '+ نیا اکاؤنٹ',
      shopCashPlaceholder: 'مثلاً دکان کیش',
      walletAccountRowLabel: 'والٹ اکاؤنٹ',
      doNotAddToWallet: 'والٹ میں شامل نہ کریں',
      defaultCategories: {
        wcat_in_salary: 'تنخواہ',
        wcat_in_gift: 'تحفہ',
        wcat_in_prize: 'انعام / ریوارڈ',
        wcat_in_business_withdrawal: 'کاروبار سے نکلوایا',
        wcat_in_other: 'دیگر',
        wcat_sys_biz_collection: 'کاروباری وصولی',
        wcat_out_food: 'کھانا پینا',
        wcat_out_household: 'گھریلو اخراجات',
        wcat_out_bills: 'بل',
        wcat_out_fuel: 'ایندھن / کرایہ',
        wcat_out_education: 'تعلیم',
        wcat_out_charity: 'صدقہ / خیرات',
        wcat_out_medical: 'علاج / میڈیکل',
        wcat_out_other: 'دیگر',
        wcat_sys_biz_payment: 'کاروباری خریداری / سپلائر ادائیگی',
      },
    },
  },

  // =========================================================================
  // 2. ROMAN URDU (LTR)
  // =========================================================================
  roman: {
    appDefaultName: 'Qist Khata',
    logoAriaLabel: 'Qist Khata',
    loadingApp: 'Qist Khata load ho raha hai...',
    offlineBanner: 'Offline mode — aap ka data phone mein mehfooz ho raha hai',
    close: 'Band Karein',
    cancel: 'Cancel',
    save: 'Mehfooz Karein',
    saving: 'Save ho raha hai...',
    pleaseWait: 'Barah-e-karam intezar karein...',
    back: 'Wapas',
    edit: 'Edit',
    delete: 'Delete',
    understood: 'Samajh Gaya',
    noneDash: '—',
    neverBackedUp: 'Abhi tak sync nahi hua',

    backNav: {
      pressAgainToExit: 'Bahar nikalne ke liye dobara back dabayein',
      discardTitle: 'Tabdeeliyan khatam karein?',
      discardMessage: 'Aap ne kuch maloomat likhi hain jo save nahi hui. Save kiye baghair wapas jayein?',
      discardConfirmBtn: 'Khatam Karein',
      keepEditingBtn: 'Cancel',
      invalidDateRange: (minYear, maxYear) =>
        `Barah-e-karam ${minYear} se ${maxYear} ke darmiyan sahi tareekh darj karein.`,
    },

    simpleCash: {
      shopTypeLabel: 'Dukan ki qism',
      shopTypeHelp: 'Yeh pasand har karobar ke liye alag save hoti hai. Badalne se purana record tabdeel ya delete nahi hota.',
      shopTypeActiveBusiness: (name) => `Active karobar: ${name}`,
      shopTypeInstallment: 'Qiston ki dukan',
      shopTypeInstallmentDesc: 'Cash, Udhaar aur mahana qiston ke sath mukammal khata',
      shopTypeCashSimple: 'Sada cash dukan',
      shopTypeCashSimpleDesc: 'Ek asaan Naya Bill button — poora cash ya juzwi udhaar',
      shopTypeSavedToast: 'Dukan ki qism save ho gayi',
      newBillBtn: 'Naya Bill',
      title: 'Naya Bill',
      billAmountLabel: 'Bill ki raqam',
      addItemsBtn: 'Items shamil karein',
      editItemsBtn: 'Items badlein',
      itemsCountBadge: (n) => `${n} items`,
      receivedAmountLabel: 'Wasool shuda raqam',
      receivedFullHint: 'Poori raqam mil gayi — cash sale ke taur par save hoga',
      receivedPartialHint: (unpaid) => `Baqi ${unpaid} gahak ke khate mein udhaar darj hoga`,
      receivedUnpaidHint: (unpaid) => `Poora ${unpaid} gahak ke khate mein udhaar darj hoga`,
      autoFilledHint: 'Bill ki poori raqam khud bhar di gayi hai',
      customerLabel: 'Gahak',
      customerOptionalHint: 'Poori adayegi par gahak zaroori nahi',
      customerRequiredHint: 'Udhaar ya kam adayegi ke liye gahak chunein',
      noCustomerCashLabel: 'Cash gahak (baghair naam)',
      chooseCustomerBtn: 'Gahak chunein',
      createCustomerBtn: 'Naya gahak',
      changeCustomerBtn: 'Badlein',
      clearCustomerBtn: 'Hatayein',
      optionalCostLabel: 'Kharid qeemat / laagat (ikhtiyari)',
      profitPreview: (profit) => `Munafa: ${profit}`,
      lossPreview: (loss) => `Nuqsan: ${loss}`,
      noteLabel: 'Note (ikhtiyari)',
      notePlaceholder: 'Maslan tafseel ya bill number',
      dateLabel: 'Tareekh',
      saveBillBtn: 'Bill Save Karein',
      savingBtn: 'Save ho raha hai...',
      paidFullBadge: 'Poora Cash',
      paidPartialBadge: 'Juzwi Adayegi',
      unpaidBadge: 'Udhaar',
      unpaidLabel: 'Baqi Udhaar',
      cashCustomerName: 'Cash gahak',
      cashCustomerBadge: 'Cash Bill',
      cashCustomerLockedHint: 'Yeh mustaqil Cash gahak hai — isay edit ya delete nahi kiya ja sakta aur is par koi udhaar nahi hota.',
      errAmountRequired: 'Barah-e-karam bill ki sahi raqam likhein.',
      errReceivedNegative: 'Wasool shuda raqam sifar se kam nahi ho sakti.',
      errReceivedExceedsBill: 'Wasool shuda raqam bill se zyada nahi ho sakti.',
      errCustomerRequiredForCredit: 'Udhaar ya kam adayegi ke liye gahak chunein ya naya banayein.',
      pickCustomerTitle: 'Gahak chunein',
      searchCustomerPlaceholder: 'Naam ya phone se talash karein',
      noCustomersFound: 'Koi gahak nahi mila',
    },

    shortcuts: {
      title: 'Keyboard Shortcuts',
      subtitle: 'Computer par tez istemal ke liye',
      note: 'Huroof wale shortcuts sirf tab kaam karte hain jab aap kisi khane mein likh nahi rahe hon aur koi dialog khula na ho. Urdu keyboard layout ke sath bhi kaam karte hain.',
      tabLabel: 'Agle ya pichle khane aur button par jayein',
      arrowsLabel: 'Gahak, supplier aur talash ki list mein upar neeche jayein',
      enterLabel: 'Chuna hua record kholein ya save karein / receipt band karein',
      escLabel: 'Khula hua keypad ya dialog band karein / ek qadam peeche jayein',
      searchLabel: 'Talash ke khane par jayein',
      newBillLabel: 'Naya bill kholein',
      newCustomerLabel: 'Naya gahak shamil karein',
      gaveGotLabel: 'Gahak ke khate mein: Maine Diye (G) / Mujhe Mile (R)',
      helpLabel: 'Yeh shortcuts window kholein',
      sectionsHeading: 'Sections kholein',
      numpadSlashHint: 'ya keypad /',
      gaveFormHeading: 'Maine Diye form mein',
    },

    license: {
      title: 'Device Activation Zaroori Hai',
      subtitle: 'Is device par Qist Khata istemal karne ke liye apna Device Code bhejein aur mila hua activation code darj karein.',
      deviceCodeLabel: 'Device Code',
      copyBtn: 'Copy karein',
      copiedBtn: 'Copy ho gaya',
      copyFailed: 'Copy nahi ho saka — code khud select karke copy karein.',
      activationCodeLabel: 'Activation Code',
      activationCodePlaceholder: 'Yahan activation code paste karein (space ya line break ignore honge)',
      activateBtn: 'Activate Karein',
      checkingBtn: 'Check ho raha hai...',
      errEmpty: 'Barah-e-karam activation code likhein.',
      errInvalid: 'Yeh activation code is device ke liye sahi nahi hai. Dobara check karein.',
      safeDataNote: 'Aapka sara data is device par mehfooz hai aur kuch bhi delete nahi hoga.',
      downloadBackupBtn: 'Download backup',
      backupDownloaded: 'Backup file download ho gayi.',
      backupFailed: 'Backup download nahi ho saka.',
    },

    months: [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ],
    paymentMethods: {
      cash: 'Cash',
      jazzcash: 'JazzCash',
      easypaisa: 'EasyPaisa',
      bank: 'Bank',
    },

    nav: {
      dashboard: 'Home',
      customers: 'Customers',
      suppliers: 'Suppliers',
      stock: 'Stock',
      wallet: 'Wallet',
      calculator: 'Calculator',
      reports: 'Reports',
      settings: 'Settings',
    },

    business: {
      firstLaunchTitle: 'Apne Karobar Ka Naam Likhein',
      firstLaunchSubtitle:
        'Aap ka sara khata sirf aap ke phone mein mehfooz rehta hai aur bina internet ke chalta hai.',
      businessNameLabel: 'Karobar / Dukaan ka naam',
      businessNamePlaceholder: 'Maslan: Madina Cloth & Iqsat',
      startBtn: 'Khata Shuru Karein',
      errNameRequired: 'Barah-e-karam karobar ka naam darj karein.',
      switcherTitle: 'Karobar Chunein',
      addNewBusinessBtn: 'Naya Karobar Shamil Karein',
      addBusinessModalTitle: 'Naya Karobar Shamil Karein',
      editBusinessModalTitle: 'Karobar Ki Tafseel Edit Karein',
      phoneLabel: 'Dukaan ka phone number (raseed ke liye, optional)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'Dukaan ka pata / address (raseed ke liye, optional)',
      addressPlaceholder: 'Maslan: Main Bazaar, Faisalabad',
      activeDetailsHeading: 'Maujooda Dukaan Ki Tafseel (Bill aur Raseed par nazar aayegi)',
      saveDetailsBtn: 'Dukaan Ki Tafseel Save Karein',
      customersCount: (n) => `${n} customers`,
      activeBadge: 'Active',
      allBusinessesToggle: 'Sab karobar ka total dekhein',
      allBusinessesTitle: 'Tamam Karobar (Combined Total)',
      allBusinessesReceivable: 'Kul Lena Hai (Sab Karobar)',
      allBusinessesMonthCollection: 'Is Mah Kul Wasooli',
      allBusinessesCount: (n) => `${n} karobar`,
      manageTitle: 'Karobar (Businesses)',
      manageDesc:
        'Har karobar ka alag khata, customers aur raseed ka naam/phone hota hai. Google Drive aur CSV backup mein tamam karobar shamil hote hain.',
      renameBtn: 'Edit',
      deleteBtn: 'Delete',
      deleteTitle: 'Karobar Delete Karein?',
      deleteMessage: (name, count) =>
        `Kya aap waqai "${name}" aur us ke ${count} customers ka poora khata delete karna chahte hain? Yeh wapas nahi ho sakta.`,
      deleteConfirmBtn: 'Haan, Delete Karein',
      cannotDeleteLast: 'Kam az kam ek karobar hona zaroori hai.',
    },

    pwa: {
      installShort: 'Install',
      installFull: 'Phone par Install karein (Add to Home Screen)',
      alreadyInstalled: 'Yeh app aap ke phone ki Home Screen par install ho chuki hai.',
      guideTitle: 'Home Screen par Install Karein',
      iosSteps: [
        'Safari browser ke neeche Share button par tap karein.',
        'Neeche scroll kar ke Add to Home Screen chunein.',
        'Upar right side par Add dabayein.',
      ],
      androidSteps: [
        'Chrome browser ke upar kone mein 3 dots (⋮) par tap karein.',
        'Install app ya Add to Home screen chunein.',
        'Confirm karne ke baad app offline bhi phone se chal sakegi.',
      ],
      iosBannerTitle: 'iPhone Home Screen par Add Karein',
      iosBannerBody:
        'Safari mein khuli rehne par kuch din baad iPhone local data khud delete kar sakta hai. App ko Home Screen par add karein aur aksar backup lein.',
      iosBannerGuideBtn: 'Tariqa Dekhein',
      iosBannerDismissLabel: 'Band karein',
      iosOpenInSafariNote:
        'iPhone par Home Screen mein add karne ke liye barah-e-karam yeh link Safari browser mein kholein.',
      iosGuideHeading: 'iPhone / iPad (Safari)',
      androidGuideHeading: 'Android (Chrome)',
      iosStep1Title: '1. Share button dabayein',
      iosStep1Desc: 'Safari ke neeche beech mein teer wale box icon (Share) par tap karein.',
      iosStep2Title: '2. Add to Home Screen chunein',
      iosStep2Desc: 'Menu ko upar scroll karein aur "Add to Home Screen" par tap karein.',
      iosStep3Title: '3. Upar Add dabayein',
      iosStep3Desc: 'Confirm karte hi app ka icon aap ki Home Screen par aa jayega.',
      shareIconLabel: 'Share',
      addToHomeLabel: 'Add to Home Screen',
      addConfirmLabel: 'Add',
      showGuideBtn: 'Install karne ka tariqa dekhein',
      hideGuideBtn: 'Tariqa chhupayein',
      updateReadyText: 'Naya version tayyar hai',
      refreshBtn: 'Refresh',
      updateScreenTitle: 'Naya version tayyar hai',
      updateScreenMessage: 'Behtar kaam ke liye abhi update karein. Aap ka khata aur sara data mehfooz rahega.',
      updateNowBtn: 'Abhi update karein',
      updateLaterBtn: 'Baad mein update karein',
      updatingBtn: 'Update ho raha hai...',
      updateFailedTitle: 'Update mukammal nahi hui',
      updateFailedMessage: 'Dobara koshish karein ya filhaal app chalana jari rakhein. Aap ka data mehfooz hai.',
      tryAgainBtn: 'Dobara koshish karein',
      continueBtn: 'Filhaal jari rakhein',
      inAppBrowserHeading: 'WhatsApp / Facebook',
      inAppBrowserNote:
        'Yeh app WhatsApp, Facebook ya kisi aur app ke andar khuli hai. Install karne ke liye menu (⋮ ya •••) dabayein aur "Open in Chrome" ya "Open in Safari" chunein.',
      inAppSteps: [
        'Upar ya neeche kone mein 3 dots (⋮ ya •••) par tap karein.',
        '"Open in Chrome" ya "Open in Safari" chunein.',
        'Browser mein khulne ke baad "Install" ya "Add to Home screen" dabayein.',
      ],
      androidFallbackNote:
        'Agar browser mein Install button na dikhe to Chrome menu (⋮) se "Add to Home screen" ya "Install app" chunein.',
    },

    pin: {
      enterSubtitle: 'App kholne ke liye 4 digit ka PIN darj karein',
      wrongPin: 'Galat PIN code — dobara koshish karein',
      backspaceLabel: 'Mitayein',
    },

    dashboard: {
      restoreFromGoogleBtn: 'Google se Sign in kar ke data sync / bahal karein',
      checkingDrive: 'Google Drive check ho rahi hai...',
      lastBackupLabel: 'Aakhri Sync:',
      connectedAsLabel: 'Google Account:',
      backupNow: 'Abhi Sync Karein',
      backupRunning: 'Sync ho raha hai...',
      savingBackup: 'Sync ho raha hai...',
      syncStatusOffline: 'Offline — internet aane par sync karein',
      syncStatusSynced: 'Synced',
      noBackupYetTitle: 'Abhi tak Google Drive ke saath sync nahi hua',
      daysSinceBackupTitle: (days) => `Aakhri sync ko ${days} din guzar chuke hain`,
      backupWarningBody:
        'Phone kharab ya gum hone ki soorat mein apna data mehfooz aur sab devices par yaksan rakhne ke liye sync karein.',
      entriesReminderTitle: (count) =>
        `Aakhri sync ke baad ${count} naye indraj ho chuke hain`,
      entriesReminderBody: 'Taaza data Google Drive mein mehfooz aur sync karne ke liye Abhi Sync Karein.',
      searchCustomersLabel: 'Customer talash karein...',
      addNewCustomer: 'Naya Customer Shamil Karein',
      viewCustomersBtn: 'Sab Customers Dekhein',
      kpiOutstanding: 'Kul Baqaya Raqam',
      customersWithBalance: (count) => `${count} baqaya daar`,
      kpiMonthCollection: 'Is Mah Ki Wasooli',
      paymentsCount: (count) => `${count} wasooliyan`,
      kpiDueToday: 'Aaj Ki Qist',
      dueTodayCount: (count) => `${count} customers aaj`,
      kpiOverdue: 'Zaaid-ul-Mead',
      overdueCount: (count) => `${count} customers late`,
      emptyTitle: 'Aap ka khata bilkul naya aur saaf hai',
      emptyBody: 'Apna karobari hisab shuru karne ke liye neeche "+ Naya Customer Shamil Karein" par tap karein.',
      emptyAddCustomerBtn: '+ Naya Customer Shamil Karein',
      todayDueHeading: (count) => `Aaj Ki Qist (${count})`,
      noDueToday: 'Aaj kisi customer ki qist nahi hai.',
      monthlyPlanLine: (monthly, total) => `Mahana Qist ${monthly} · Kul Baqaya ${total}`,
      gotBtn: 'Mujhe Mila',
      reminderBtn: 'Yaad Dehani',
      overdueHeading: (count) => `Zaaid-ul-Mead Customers (${count})`,
      noOverdue: 'Alhamdulillah! Koi customer late nahi hai.',
      daysLateLine: (days, dateStr) => `${days} din late · Tarikh ${dateStr}`,
      overdueMissedLine: (days, missed, dateStr) =>
        `${days} din late · ${missed} qist baqi · Tarikh ${dateStr}`,
      billCalculatorBtn: 'Bill & Qist Calculator',
      suppliersBtn: 'Suppliers & Kharidari',
      financialOverviewHeading: 'Mahana Munafa aur Mali Khulasa',
      selectedMonthLabel: 'Mahina:',
      kpiMonthlyProfit: 'Mahana Munafa',
      kpiProfitExplain: 'Wasool shuda raqam par hasil munafa',
      kpiSalesExplain: 'Is mah ki kul farokht',
      salesWithoutCostNote: (count) => `${count} farokht shamil nahi (laagat darj nahi)`,
      costNotEnteredForSales: (count) => `${count} farokht ki laagat darj nahi`,
      noCostSalesYet: 'Is mah kisi farokht ki laagat darj nahi',
      kpiMarkupProfitSub: (markup) => `Wasool shuda munafa: ${markup}`,
      kpiNetMarginSub: 'Farokht manfi kharidari (Net)',
      kpiMonthSales: 'Mahana Farokht',
      kpiAllTimeSalesSub: (amt) => `Kul farokht: ${amt}`,
      kpiMonthPurchases: 'Mahana Kharidari',
      kpiAllTimePurchasesSub: (amt) => `Kul kharidari: ${amt}`,
      kpiTotalPayables: 'Kul Dena Hai (Suppliers)',
      suppliersWithBalance: (count) => `${count} suppliers baqaya`,
      kpiMonthlyDue: 'Mahana Wajib / Late',
      periodThisMonth: 'Is mah',
      periodAllTime: 'All time',
      totalProfitBeforeExpensesLabel: 'Kul Munafa (akhrajaat se pehle)',
      totalSalesPeriodLabel: 'Kul Farokht',
      totalPurchasesPeriodLabel: 'Kul Kharidari',
      salesWithoutCostAmountLine: (amount) =>
        `Bina laagat farokht: ${amount} (munafa mein shamil nahi)`,
      expectedProfitCardSub: 'Agar baqi stock farokht qeemat par bike',
      noCostSalesPeriod: 'Is muddat mein laagat wali koi farokht nahi',
    },

    customers: {
      title: 'Customers Khata',
      totalReceivableLabel: 'Kul Lena Hai (Sab Customers)',
      exportListPdfBtn: 'List PDF',
      exportingPdf: 'Tayyar ho rahi hai...',
      addNewBtn: 'Naya Customer',
      searchPlaceholder: 'Naam, phone, area ya zamin talash karein...',
      clearSearchLabel: 'Search saaf karein',
      foundCount: (shown, total) => `${total} mein se ${shown}`,
      filterAll: 'Sab',
      filterOwing: 'Baqaya Daar',
      filterOverdue: 'Late',
      sortLabel: 'Tarteeb:',
      sortRecent: 'Taaza Sargarmi',
      sortName: 'Naam A-Z',
      sortHighest: 'Zyada Baqaya',
      emptyNone: 'Abhi koi customer shamil nahi hai. Neeche button daba kar naya customer add karein.',
      emptyNoMatch: 'Koi customer nahi mila',
      addFromSearchBtn: (q) => `"${q}" ko naye customer ke taur par add karein`,
      settledLabel: 'Hisab Barabar',
      creditLabel: 'Credit (Jama)',
      lastActivityPrefix: 'Aakhri entry:',
      noActivityYet: 'Abhi koi entry nahi',
      overdueTag: (days) => `${days} din late`,
      overdueMissedTag: (days, missed) => `${days}d late · ${missed} qist baqi`,
      dueTodayTag: 'Aaj Qist',
      monthlyShort: (amt) => `${amt}/mah`,
      nextDueShort: (date) => `Due ${date}`,
      calculatorShortcutBtn: 'Calculator',
      modalAddTitle: 'Naya Customer Shamil Karein',
      modalEditTitle: 'Customer Ki Maloomat Edit Karein',
      nameLabel: 'Customer ka naam',
      namePlaceholder: 'Maslan: Muhammad Aslam',
      phoneLabel: 'Phone / WhatsApp Number (optional)',
      phonePlaceholder: '0300-1234567',
      cnicLabel: 'CNIC Number (optional)',
      cnicPlaceholder: '35202-1234567-1',
      addressLabel: 'Pata / Area / Note (optional)',
      addressPlaceholder: 'Mohalla, Gali Number, Shehr',
      guarantorNameLabel: 'Zamin ka naam (optional)',
      guarantorNamePlaceholder: 'Zamin ka naam',
      guarantorPhoneLabel: 'Zamin ka phone (optional)',
      guarantorPhonePlaceholder: '0301-7654321',
      errNameRequired: 'Customer ka naam darj karna zaroori hai.',
      pickFromContactsBtn: 'Phone Contacts se Chunein',
      pdfListTitle: 'Customers Baqaya List',
      pdfColCustomer: 'Customer',
      pdfColPhone: 'Phone',
      pdfColNextDue: 'Agli Qist',
      pdfColBalance: 'Baqaya Raqam',
      duplicateWarningMessage: (name) => `"${name}" naam ka customer pehle se maujood hai. Kya ise kholein?`,
      duplicateOpenBtn: 'Kholein',
      duplicateAddAnywayBtn: 'Phir bhi add karein',
    },

    ledger: {
      totalBalanceLabel: 'Kul Baqaya (Mujhe Lena Hai)',
      advanceBalanceLabel: 'Advance / Aap ne dena hai',
      creditBalanceLabel: 'Customer Credit (Advance Jama)',
      settledBadge: 'Hisab Barabar',
      creditBadge: 'Credit',
      advanceBadge: 'Advance',
      youWillGet: 'Lena Hai',
      youWillGive: 'Aap ne dena hai',
      advanceNoReminderNeeded: 'Customer ki advance raqam jama hai — reminder ki zaroorat nahi',
      settledNoReminderNeeded: 'Khata barabar hai — reminder ki zaroorat nahi',
      reportPdfBtn: 'Report (PDF)',
      importPdfBtn: 'Import PDF',
      shareImageBtn: 'Image Share',
      preparingImage: 'Tayyar ho rahi hai...',
      reminderBtn: 'Reminder',
      callBtn: 'Call',
      smsBtn: 'SMS',
      changeDueDateBtn: 'Due date tabdeel karein',
      editBillBtn: 'Bill edit karein',
      editPlanLink: 'Edit',
      setDueDateBtn: 'Tarikh Set Karein',
      monthlyPlanLabel: 'Mahana Qist',
      nextDueDateLabel: 'Agli Qist Ki Tarikh',
      udhaarDueDateLabel: 'Udhaar due date',
      noPlanSet: 'Set nahi',
      combinedPlanEven: (total, months, monthly) =>
        `Kul baqaya ${total} | ${months} mahine (${months} × ${monthly})`,
      combinedPlanWithLast: (total, months, monthly, last) =>
        `Kul baqaya ${total} | ${months} mahine, mahana ${monthly} | aakhri qist ${last}`,
      combinedPlanSingle: (total, amount) =>
        `Kul baqaya ${total} | 1 qist (${amount})`,
      activePlansHeading: (count) => `Active Qist Plans (${count})`,
      savedPlanLabel: 'Purana Plan',
      planRemainingLabel: 'Baqaya',
      planMonthsLeft: (months) => (months === 1 ? '1 mahina baqi' : `${months} mahine baqi`),
      unplannedDebtLabel: 'Baghair plan baqaya',
      planModalTitle: 'Mahana Qist aur Agli Tarikh',
      udhaarDueDateModalTitle: 'Adaigi ki tareekh',
      planSelectLabel: 'Plan chunein',
      planMonthlyInputLabel: 'Mahana Qist (PKR)',
      planDueDateInputLabel: 'Ada na hui qiston ki shuru ki tarikh',
      udhaarDueDateInputLabel: 'Adaigi ki tareekh',
      planClearDueDate: 'Tarikh hatayein',
      overdueSinceLine: (amount, date) => `Zaaid-ul-Mead: ${amount}, ${date} se`,
      dueTodayAmountLine: (amount) => `Aaj wajib-ul-ada: ${amount}`,
      entriesHeading: (count) => `Khata Entries (${count})`,
      noEntries: 'Abhi koi entry nahi. Neeche "Maine Diya" ya "Mujhe Mila" dabayein.',
      entryGaveInstallment: 'Maine Diya (Iqsat)',
      entryGaveCash: 'Cash Farokht (Baqaya nahi badla)',
      entryGaveUdhaar: 'Maine Diya (Udhaar)',
      udhaarLabel: 'Udhaar',
      udhaarSingleLabel: 'Ek payment',
      udhaarDueLabel: 'Tareekh',
      entryGot: 'Mujhe Mila',
      entryAdvance: 'Advance Wasooli',
      runningBalanceLabel: 'Baqaya',
      iGaveBtn: 'Maine Diya',
      iGotBtn: 'Mujhe Mila',
      colDate: 'Tarikh',
      colDetail: 'Tafseel',
      colGave: 'Maine Diya',
      colGot: 'Mujhe Mila',
      colBalance: 'Baqaya',
      totalDueNowLabel: 'Kul Baqaya',
      phonePrefix: 'Phone:',
      cnicPrefix: 'CNIC:',
      addressPrefix: 'Pata:',
      guarantorPrefix: 'Zamin:',
      deleteCustomerLabel: 'Customer Delete Karein',
      deleteTitle: 'Customer ka poora khata delete karein?',
      deleteMessage: (name) =>
        `Kya aap waqai "${name}" aur us ki tamam entries delete karna chahte hain? Yeh wapas nahi ho sakta.`,
      deleteConfirmBtn: 'Haan, Delete Karein',
      deleteEntryTitle: 'Yeh entry delete karein?',
      deleteEntryMessage: 'Yeh entry delete karein? Baqaya dobara calculate ho jayega.',
      editEntryTitle: 'Entry Edit Karein',
      editEntryAmountLabel: 'Raqam (PKR)',
      editEntryNoteLabel: 'Tafseel / Note (optional)',
      editEntryDateLabel: 'Tarikh',
      editEntryConfirmTitle: 'Entry ki tabdeeli save karein?',
      editEntryConfirmMessage: (amount, date) =>
        `Kya aap is entry ko ${amount} (tarikh ${date}) par tabdeel karna chahte hain? Baqaya aur qist plan khud dobara calculate ho jayega.`,
      editEntryConfirmBtn: 'Haan, Save Karein',
      editEntryErrAmount: 'Barah-e-karam zero se zyada raqam darj karein.',
      noPhoneForCall: 'Call karne ke liye pehle customer ka phone number add karein.',
      receiptAction: 'Raseed / Bill',
      feedbackShared: 'Khata image share ke liye tayyar hai',
      feedbackDownloaded: 'Khata image download ho gayi',
      printSubtitle: 'Customer Khata Statement',
      datePrefix: 'Tarikh:',
      costNotEnteredBadge: 'Laagat darj nahi',
      importedBadge: 'Imported',
      installmentsTag: 'Iqsat',
      khataSettledLine: 'Khata barabar',
      totalGaveLabel: 'Kul Diya',
      totalGotLabel: 'Kul Mila',
      cashSalesNote: (amount) => `Cash farokht: ${amount}`,
      noDueDateSet: 'Due date set nahi',
      overdueDetail: (days, missed) => `${days} din late · ${missed} qist baqi`,
    },

    gaveSheet: {
      title: 'Maine Diya (Samaan / Farokht)',
      amountLabel: 'Raqam (PKR)',
      amountPlaceholder: 'Maslan: 10,000',
      noteLabel: 'Samaan / Note (optional)',
      notePlaceholder: 'Maslan: 3 Lawn Suit, Silai Machine',
      entryDatePrefix: 'Tarikh:',
      modeCash: 'Cash (Naqd)',
      modeCashDesc: 'Baqaya nahi badlega, history mein rahega',
      modeUdhaar: 'Udhaar',
      modeUdhaarDesc: 'Baad mein ek saath adaigi, baqaya mein shamil hoga',
      modeInstallments: 'Iqsat (Installments)',
      modeInstallmentsDesc: 'Baqaya khate mein shamil hoga',
      udhaarPromiseDateLabel: 'Wada tareekh (optional)',
      udhaarNoPromiseDate: 'Koi tareekh nahi',
      udhaarSetDateLink: 'Tareekh lagayein',
      udhaarClearDateLink: 'Tareekh hatayein',
      udhaarSummaryWithDate: (amount, date) => `Udhaar ${amount} — adaigi ki tareekh: ${date}`,
      udhaarSummaryNoDate: (amount) => `Udhaar ${amount} — baghair plan baqaya mein shamil hoga`,
      advanceLabel: 'Advance (optional)',
      advancePlaceholder: '0',
      monthlyLabel: 'Mahana Qist (PKR)',
      monthlyPlaceholder: 'Maslan: 500',
      liveSummaryEven: (remaining, months, regAmt) =>
        `Baqaya ${remaining} | ${months} × ${regAmt}`,
      liveSummaryMulti: (remaining, months, regCount, regAmt, lastAmt) =>
        `Baqaya ${remaining} | ${months} mahine | ${regCount} × ${regAmt} + aakhri ${lastAmt}`,
      liveSummarySingle: (remaining, amount) =>
        `Baqaya ${remaining} | 1 × ${amount}`,
      liveSummaryPaidFull: 'Advance poori raqam ke barabar hai — baqaya zero rahega',
      longPlanWarning: (months, years, remMonths) =>
        remMonths > 0
          ? `Is mein ${months} mahine (${years} saal ${remMonths} mahine) lagenge. Barah-e-karam raqam aur qist check kar lein.`
          : `Is mein ${months} mahine (${years} saal) lagenge. Barah-e-karam raqam aur qist check kar lein.`,
      previousBalanceNotice: (prev, added, total) =>
        `Pichla Baqaya ${prev} + Naya Baqaya ${added} = Ab Kul Baqaya ${total}`,
      firstDueDatePrefix: 'Pehli qist ki tarikh:',
      changeDateLink: 'Tarikh badlein',
      hideDateLink: 'Theek hai',
      saveCashBtn: 'Cash Farokht Save Karein',
      saveUdhaarBtn: 'Udhaar Save Karein',
      saveInstallmentBtn: 'Iqsat Par Save Karein',
      editHeaderTitle: (amount, name) => `Bill Edit · Rs. ${amount} · ${name}`,
      saveChangesBtn: 'Tabdeeli Save Karein',
      saleTypeLockedHint: 'Edit karte waqt farokht ki qisam nahi badal sakti',
      errAmountRequired: 'Barah-e-karam zero se zyada raqam darj karein.',
      errAdvanceTooHigh: 'Advance raqam kul raqam se zyada nahi ho sakti.',
      errMonthlyRequired: 'Barah-e-karam mahana qist darj karein.',
      costPriceLabel: 'Kharid Qeemat / Cost (munafa ke liye, optional)',
      costPricePlaceholder: 'Maslan: 7,500',
      profitPreview: (profit) => `Munafa / Markup: ${profit}`,
      headerLiveTitle: (amount, name) => `Aap ne ${name} ko Rs. ${amount} diye`,
      addNotePrompt: 'Samaan / note likhein (maslan: 3 Lawn Suit)',
      clearAmountAria: 'Raqam saaf karein',
      moreDetailsLabel: 'Mazeed tafseelat',
      noteRowLabel: 'Note',
      dateRowLabel: 'Tarikh',
    },

    gotSheet: {
      title: 'Mujhe Mila (Wasooli)',
      currentBalanceLabel: 'Maujooda Baqaya:',
      amountLabel: 'Wasooli Raqam (PKR)',
      amountPlaceholder: 'Maslan: 2,000',
      quickMonthlyBtn: (amt) => `Mahana Qist (${amt})`,
      quickFullBtn: (amt) => `Poora Baqaya (${amt})`,
      noteLabel: 'Note (optional)',
      notePlaceholder: 'Maslan: Mahana qist wasool',
      methodLabel: 'Adaigi ka tariqa',
      dateLabel: 'Tarikh:',
      changeDateLink: 'Tarikh badlein',
      nextDueAdvanceHint: (newDate) => `Agli qist ki tarikh khud ${newDate} ho jayegi`,
      balanceAfterLabel: 'Wasooli ke baad kul baqaya:',
      creditAfterLabel: 'Wasooli ke baad customer credit:',
      overpayTitle: 'Baqaya Se Zyada Raqam',
      overpayMessage: (creditAmt) =>
        `Yeh raqam baqaya se zyada hai. Phir bhi save karein? Customer ke khate mein ${creditAmt} credit (jama) ho jayega.`,
      overpayConfirmBtn: 'Haan, Save Karein',
      saveBtn: 'Wasooli Save Karein',
      errAmountRequired: 'Barah-e-karam zero se zyada raqam darj karein.',
      headerLiveTitle: (amount, name) => `Aap ko ${name} se Rs. ${amount} mile`,
      addNotePrompt: 'Note shamil karein (optional)',
    },

    billModal: {
      titleSale: 'Farokht Bill',
      titlePayment: 'Wasooli Raseed',
      savedSuccess: 'Entry kamyabi se save ho gayi',
      doneBtn: 'Theek hai (Done)',
      itemsLabel: 'Items / Samaan',
      itemNoteLabel: 'Tafseel / Samaan',
      previousBalance: 'Pichla Baqaya',
      thisSale: 'Yeh Farokht',
      paymentReceived: 'Wasooli',
      totalDueNow: 'Kul Baqaya',
      customerCredit: 'Advance / Aap ne dena hai',
      monthlyInstallmentLabel: 'Mahana Qist',
      remainingMonthsLabel: 'Baqi Mahine',
      remainingMonthsCount: (months) => `${months} mahine`,
      remainingMonthsBreakdown: (regCount, monthly, totalMonths, lastDifferent) =>
        lastDifferent
          ? `${monthly} x ${regCount} + ${lastDifferent}`
          : `${monthly} x ${totalMonths}`,
      remainingMonthsValue: (months, monthly, lastDifferent) =>
        lastDifferent
          ? `${months} mahine (${monthly} x ${Math.max(1, months - 1)} + ${lastDifferent})`
          : `${months} mahine (${monthly} x ${months})`,
      nextDueDateLabel: 'Agli Qist Ki Tarikh',
      cashSaleNoBalanceChange: 'Cash farokht — baqaya raqam mein koi tabdeeli nahi',
      receiptLangLabel: 'Raseed aur WhatsApp ki zaban:',
      shareImageBtn: 'Image Share Karein',
      shareImageShort: 'Image',
      sharePdfShort: 'PDF',
      downloadImageBtn: 'Save Karein',
      sendWhatsAppBtn: 'WhatsApp par Bhejein',
      sendWhatsAppShort: 'WhatsApp',
      preparingReceipt: 'Raseed tayyar ho rahi hai...',
      feedbackShared: 'Raseed share ke liye tayyar hai',
      feedbackDownloaded: 'Raseed phone mein save ho gayi',
      paperSizeLabel: 'Paper / Printer Size:',
      paperA4: 'Standard A4',
      paper80mm: '80mm Thermal',
      paper58mm: '58mm Thermal',
      printPdfBtn: 'Print / PDF Save Karein',
      printPdfShort: 'Print / PDF',
      invoiceBadgeSale: 'SALE INVOICE',
      invoiceBadgePayment: 'WASOOLI RASEED',
      colItem: 'Item',
      colQtyRate: 'Qty × Rate',
      colTotal: 'Kul',
      thermalPrinterTitle: 'Thermal Printer Connection',
      connectBluetoothBtn: 'Bluetooth Printer Jodein',
      connectUsbBtn: 'USB / Serial Printer',
      disconnectPrinterBtn: 'Disconnect',
      printThermalBtn: 'Thermal Par Print Karein',
      printingThermalBtn: 'Print ho raha hai...',
      printerConnectedStatus: (name) => `Connected: ${name}`,
      printerUnsupportedFallback:
        'Is browser ya device par direct Bluetooth/USB thermal printer support nahi hai. Upar 58mm ya 80mm chunein aur "Print / PDF" ya "Image" istemal karein.',
      printerNoWritableService:
        'Is device par thermal print service nahi mili. "Print / PDF" istemal karein.',
      printerConnectFailed: 'Printer connect nahi ho saka. Printer on kar ke dobara koshish karein.',
      printerPrintSuccess: 'Thermal printer par print bhej diya gaya',
      printerPrintFailed: 'Thermal print nahi ho saka. "Print / PDF" ya "Image" istemal karein.',
      printFallbackToImage: 'Print support na hone par raseed ki image save/share ki ja rahi hai',
    },

    itemsSheet: {
      rowLabel: 'Items Shamil Karein',
      rowEmptyHint: 'Optional',
      rowSummary: (count, total) => `${count} items · ${total}`,
      moreItemsSuffix: (extra) => `+${extra} mazeed`,
      title: 'Items Shamil Karein',
      itemNameLabel: 'Item ka naam',
      itemNamePlaceholder: 'Maslan: Lawn Suit',
      qtyLabel: 'Tadaad',
      unitPriceLabel: 'Fi qeemat',
      lineTotalLabel: 'Kul',
      addAnotherBtn: 'Ek aur item shamil karein',
      useTotalBtn: (total) => `Kul raqam istemal karein (${total})`,
      saveItemsBtn: 'Save',
      grandTotalLabel: 'Items ka kul',
      removeItemAria: 'Item hatayein',
      errEmptyItems: 'Kam az kam ek item ka naam, tadaad aur qeemat darj karein.',
      mismatchTitle: 'Raqam items ke kul se mukhtalif hai',
      mismatchInline: (entered, itemsTotal) =>
        `Dhyan dein: Darj shuda raqam (${entered}) items ke kul (${itemsTotal}) se mukhtalif hai.`,
      mismatchBody: (entered, itemsTotal) =>
        `Aap ne raqam ${entered} darj ki hai jabke items ka kul ${itemsTotal} hai. Kya aap aise hi save karna chahte hain?`,
      useItemsTotalBtn: (itemsTotal) => `Items ka kul istemal karein (${itemsTotal})`,
      saveAnywayBtn: 'Aise hi save karein',
      pickFromStockBtn: 'Stock',
      stockPickerTitle: 'Stock se item chunein',
      stockSearchPlaceholder: 'Naam, company, size ya category talash karein...',
      noStockMatches: 'Is talash se koi stock item nahi mila.',
      availableLabel: (qty, unit) => `Dastiyab: ${qty}${unit ? ` ${unit}` : ''}`,
      overStockWarning: (available, shortBy, unit) =>
        `Sirf ${available}${unit ? ` ${unit}` : ''} dastiyab hai (${shortBy} kam) — phir bhi save kar sakte hain.`,
      unlinkStockAria: 'Stock link hatayein',
      updatePurchasePriceLabel: 'Item ki khareed qeemat update karein',
      newItemBtn: '+ Naya item',
      newItemTitle: 'Naya stock item',
      newItemNameRequired: 'Item ka naam likhein',
      newItemSizeOptional: 'Size / pack (ikhtiyari)',
      newItemSalePriceOptional: 'Sale qeemat (ikhtiyari)',
      newItemDuplicatePrompt: (name, size) =>
        `"${name}${size ? ` (${size})` : ''}" is karobar mein pehle se mojood hai.`,
      useExistingItemBtn: 'Mojooda istemal karein',
      notAddedToStock: 'Stock mein shamil nahi',
      salePricePerUnitLabel: 'Sale qeemat / unit (ikhtiyari)',
      salePriceBelowPurchaseWarning: 'Sale qeemat khareed qeemat se kam hai',
    },

    entryDetails: {
      title: 'Indraj Ki Tafseel',
      typeLabel: 'Qism',
      dateTimeLabel: 'Tarikh aur waqt',
      amountLabel: 'Raqam',
      advanceLabel: 'Advance',
      monthlyLabel: 'Mahana qist',
      itemsLabel: 'Items',
      noteLabel: 'Note',
      costPriceLabel: 'Laagat qeemat',
      methodLabel: 'Adaigi ka tariqa',
      receiptNoLabel: 'Raseed No',
      balanceAfterLabel: 'Is indraj ke baad baqaya',
      receiptBtn: 'Raseed / Bill',
      editBtn: 'Edit',
      editBillBtn: 'Bill edit karein',
      deleteBtn: 'Delete',
      typeCashSale: 'Cash Farokht',
      typeUdhaarSale: 'Udhaar',
      typeInstallmentSale: 'Iqsat Farokht',
      typePayment: 'Wasooli',
      typeAdvance: 'Advance Wasooli',
      typePurchase: 'Kharidari',
      typeSupplierPayment: 'Supplier Ko Adaigi',
    },

    privacy: {
      cardTitle: 'Privacy',
      cardDesc: 'Aap ka data kaise mehfooz rehta hai — koi server nahi, koi ads nahi.',
      openBtn: 'Privacy Dekhein',
      pageTitle: 'Privacy',
      intro: 'Qist Khata aap ki mukammal privacy ke liye banaya gaya hai.',
      points: [
        {
          title: 'Data sirf aap ke phone par rehta hai',
          body: 'Aap ke tamam karobar, customers, suppliers aur khata records sirf aap ke phone ki local storage mein save hote hain.',
        },
        {
          title: 'Backup sirf aap ke apne Google Drive mein',
          body: 'Jab aap backup lete hain to woh sirf aap ke apne Google Drive ke hidden app folder mein save hota hai.',
        },
        {
          title: 'Koi server nahi',
          body: 'Is app ka koi server nahi hai jahan aap ka data bheja ya store kiya jaye.',
        },
        {
          title: 'Koi ads nahi',
          body: 'App mein koi advertisements ya user tracking nahi hai.',
        },
        {
          title: 'Developer aap ka data nahi dekh sakta',
          body: 'Developer ya kisi bhi doosre shakhs ko aap ke khata data ya backups tak koi access nahi hai.',
        },
      ],
    },

    reports: {
      title: 'Karobari Reports',
      subtitle: 'Mahana Wasooli, Khata Khulasa aur Late Customers',
      monthLabel: 'Mahina:',
      yearLabel: 'Saal:',
      monthlyCollectionTitle: (monthLabel) => `Mahana Wasooli (${monthLabel})`,
      collectedLabel: 'Wasool Shuda Raqam',
      expectedMonthLabel: 'Mutawaqqa Mahana Iqsat',
      collectionRateLabel: 'Wasooli Ki Sharah',
      methodsHeading: 'Adaigi Ke Tariqe',
      businessSummaryTitle: 'Karobar Ka Khulasa',
      totalGaveInstallmentsLabel: 'Kul Iqsat Farokht (Maine Diya)',
      totalGaveCashLabel: 'Kul Cash Farokht',
      totalCollectedAllTimeLabel: 'Kul Wasooli (Ab Tak)',
      totalReceivableLabel: 'Maujooda Kul Baqaya',
      sixMonthsTitle: 'Pichle 6 Mahine Ki Wasooli',
      defaultersHeading: (count) => `Zaaid-ul-Mead / Late Customers (${count})`,
      noDefaulters: 'Is waqt koi customer late nahi hai.',
      defaulterMeta: (daysLate, dueDate) => `${daysLate} din late · Tarikh ${dueDate}`,
      defaulterMissedMeta: (daysLate, missed, dueDate) =>
        `${daysLate} din late · ${missed} qist baqi · Tarikh ${dueDate}`,
      monthlyPrefix: 'Mahana:',
      exportPdfBtn: 'Report PDF',
      shareImageBtn: 'Image Share',
      shareWhatsAppBtn: 'WhatsApp Khulasa',
      monthlyProfitTitle: 'Mahana Munafa aur Kharid-o-Farokht',
      monthlyProfitLabel: 'Mahana Munafa',
      kpiProfitExplain: 'Wasool shuda raqam par hasil munafa',
      kpiSalesExplain: 'Is mah ki kul farokht',
      salesWithoutCostExcluded: (count) =>
        `${count} farokht mein laagat darj nahi, is liye munafa mein shamil nahi`,
      costNotEnteredForSales: (count) => `${count} farokht ki laagat darj nahi`,
      noCostSalesYet: 'Is mah kisi farokht ki laagat darj nahi',
      saleMarkupProfitLabel: 'Wasool Shuda Raqam Par Munafa',
      netSalesMinusPurchasesLabel: 'Farokht manfi kharidari (munafa nahi)',
      monthSalesLabel: 'Is Mah Ki Farokht',
      monthPurchasesLabel: 'Is Mah Ki Kharidari',
      monthSupplierPaidLabel: 'Suppliers Ko Adaigi (Is Mah)',
      totalSalesAllTimeLabel: 'Kul Farokht (Ab Tak)',
      totalPurchasesAllTimeLabel: 'Kul Kharidari (Ab Tak)',
      totalPayableLabel: 'Suppliers Ko Dena Hai (Payable)',
      monthlyDueOverdueLabel: 'Mahana Wajib / Late',
      suppliersPayableHeading: (count) => `Wajib-ul-Ada Suppliers (${count})`,
      noSuppliersPayable: 'Kisi supplier ka koi baqaya nahi hai.',
      printMonthlyTitle: (monthLabel) => `Mahana Mali Report — ${monthLabel}`,
      profitNoteMarkup:
        'Sirf un farokht se wasool shuda raqam par munafa jin mein laagat darj hai; bina laagat farokht shamil nahi.',
      profitNoteFallback:
        'Bina laagat wali farokht munafa mein shamil nahi hoti.',
      feedbackShared: 'Mahana report image share ke liye tayyar hai',
      feedbackDownloaded: 'Mahana report image save ho gayi',
      periodThisMonth: 'Is mah',
      periodAllTime: 'All time',
      totalProfitBeforeExpensesLabel: 'Kul Munafa (akhrajaat se pehle)',
      totalSalesPeriodLabel: 'Kul Farokht',
      totalPurchasesPeriodLabel: 'Kul Kharidari',
      salesWithoutCostAmountLine: (amount) =>
        `Bina laagat farokht: ${amount} (munafa mein shamil nahi)`,
      noCostSalesPeriod: 'Is muddat mein laagat wali koi farokht nahi',
    },

    stock: {
      title: 'Stock / Inventory',
      totalItems: (n) => `Kul Items (${n})`,
      totalStockValue: 'Kul Stock Value',
      tabAll: 'Tamam Items',
      tabLowStock: 'Kam Stock',
      tabLowStockCount: (n) => `Kam Stock (${n})`,
      searchPlaceholder: 'Item ka naam, company ya category dhoondein...',
      addItemBtn: 'Naya Item Shamil Karein',
      editItemTitle: 'Item Edit Karein',
      addItemTitle: 'Naya Item Shamil Karein',
      nameLabel: 'Item Ka Naam *',
      namePlaceholder: 'Maslan: Cotton Suit, Shampoo, Chawal',
      errNameRequired: 'Barah-e-karam item ka naam darj karein.',
      moreDetails: 'Mazeed tafseelat (Company, Category, Size)',
      lessDetails: 'Kam tafseelat dikhayein',
      companyLabel: 'Company / Brand',
      companyPlaceholder: 'Maslan: Gul Ahmed, Unilever waghera',
      categoryLabel: 'Category',
      categoryPlaceholder: 'Category chunein ya nayi likhein',
      unitLabel: 'Unit',
      customUnitLabel: 'Custom Unit',
      customUnitPlaceholder: 'Maslan: Meter, Piece waghera',
      sizeLabel: 'Size / Pack',
      sizePlaceholder: 'Maslan: XL, 1 Kg, 500ml',
      openingQtyLabel: 'Mojooda / Opening Quantity',
      purchasePriceLabel: 'Khareed Qeemat',
      salePriceLabel: 'Farokht Qeemat',
      lowStockLimitLabel: 'Kam az kam Alert Limit',
      lowStockLimitHint: 'Is se kam ya barabar par alert (default: 5)',
      soldQtyHint: (sold) => `Bilon mein farokht: ${sold}`,
      purchasedQtyHint: (purchased) => `Khareedari: ${purchased}`,
      duplicateWarning: 'Khabardaar: Is naam, company aur size ka item pehle se mojood hai!',
      deleteItemConfirmTitle: 'Item Delete Karein?',
      deleteItemConfirmMessage: (name) => `Kya aap waqai "${name}" ko stock se delete karna chahte hain?`,
      itemSavedToast: 'Item mehfooz ho gaya',
      itemDeletedToast: 'Item delete ho gaya',
      emptyStockTitle: 'Stock mein koi item nahi hai',
      emptyStockBody: 'Apne karobar ke items, unki qeemat aur mojooda tadad ka hisab rakhne ke liye "Naya Item Shamil Karein" par click karein.',
      emptyLowStockTitle: 'Koi item kam stock mein nahi hai',
      emptyLowStockBody: 'MashaAllah tamam items munasib tadad mein mojood hain.',
      noSearchResults: (q) => `"${q}" se milta koi item nahi mila`,
      itemsCount: (n) => `${n} items`,
      statusNormal: 'Theek',
      statusLow: 'Kam Stock',
      statusOut: 'Khatam',
      expectedProfitBoxTitle: 'Mutawaqqa munafa agar baqi stock farokht qeemat par bike',
      expectedProfitLabel: 'Mutawaqqa munafa',
      expectedLossLabel: 'Mutawaqqa nuqsan',
      stockValueAtSalePriceLabel: 'Farokht qeemat par stock ki maliyat',
      expectedProfitSeparateNote: 'Alag andaza — asal munafa mein shamil nahi.',
      skippedMissingPriceNote: (count) =>
        `${count} items chhoray gaye (khareed ya farokht qeemat darj nahi)`,
      lossBadgeLabel: 'Nuqsan',
      lossPerItemNote: (amount) => `Mutawaqqa nuqsan: ${amount}`,
      lossItemsCountNote: (count) =>
        `${count} items ki farokht qeemat khareed qeemat se kam hai (nuqsan shamil)`,
      noExpectedProfitItems: 'Mutawaqqa munafa dekhne ke liye items mein khareed aur farokht qeemat darj karein.',
      units: {
        pcs: 'Pieces (pcs)',
        suit: 'Suit',
        meter: 'Meter (m)',
        than: 'Than',
        yards: 'Yards (yd)',
        kg: 'Kilogram (kg)',
        gm: 'Gram (gm)',
        ltr: 'Litre (ltr)',
        btl: 'Bottles (btl)',
        pkt: 'Packet (pkt)',
        box: 'Box',
        dzn: 'Dozen (dzn)',
        bdl: 'Bundle (bdl)',
        bags: 'Bags',
        ctn: 'Carton (ctn)',
        roll: 'Roll',
        lbs: 'Pound (lbs)',
      },
    },

    suppliers: {
      title: 'Suppliers aur Kharidari',
      totalPayableLabel: 'Kul Dena Hai (Suppliers)',
      totalPurchasesAllTimeLabel: 'Kul Kharidari (Ab Tak)',
      totalPurchasesMonthLabel: 'Is Mah Kharidari',
      exportListPdfBtn: 'List PDF',
      addNewBtn: 'Naya Supplier',
      searchPlaceholder: 'Supplier ka naam, phone ya pata talash karein...',
      filterAll: 'Sab',
      filterPayable: 'Dena Hai',
      emptyNone: 'Abhi koi supplier shamil nahi kiya gaya. Maal ki kharidari aur adaigi ke liye pehla supplier shamil karein.',
      emptyNoMatch: 'Koi supplier nahi mila',
      addFromSearchBtn: (q) => `"${q}" ko naye supplier ke tor par shamil karein`,
      settledLabel: 'Hisab Barabar',
      advanceLabel: 'Advance Jama',
      youWillPay: 'Dena Hai',
      supplierAdvanceBadge: 'Advance',
      modalAddTitle: 'Naya Supplier Shamil Karein',
      modalEditTitle: 'Supplier Ki Tafseel Edit Karein',
      nameLabel: 'Supplier / Wholesaler ka naam',
      namePlaceholder: 'Maslan: Faisalabad Cloth Wholesale',
      phoneLabel: 'Phone / WhatsApp number (optional)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'Market / Pata (optional)',
      addressPlaceholder: 'Maslan: Azam Cloth Market, Lahore',
      notesLabel: 'Note (optional)',
      notesPlaceholder: 'Maslan: Lawn aur Khaddar suits',
      errNameRequired: 'Barah-e-karam supplier ka naam darj karein.',
      totalPayableHeaderLabel: 'Kul Wajib-ul-Ada (Dena Hai)',
      totalPurchasedLabel: 'Kul Kharidari',
      totalPaidLabel: 'Kul Adaigi',
      recordPurchaseBtn: 'Maal Kharida',
      paySupplierBtn: 'Adaigi Ki',
      purchaseSheetTitle: 'Maal Ki Kharidari Darj Karein',
      paymentSheetTitle: 'Supplier Ko Adaigi Darj Karein',
      amountLabel: 'Raqam (PKR)',
      amountPlaceholder: 'Maslan: 50,000',
      notePurchaseLabel: 'Samaan / Bill Tafseel (optional)',
      notePurchasePlaceholder: 'Maslan: 40 Lawn Suits Bundle, Bill #102',
      notePaymentLabel: 'Note / Reference (optional)',
      notePaymentPlaceholder: 'Maslan: Bank transfer / Cash adaigi',
      methodLabel: 'Adaigi ka tariqa',
      dateLabel: 'Tarikh',
      savePurchaseBtn: 'Kharidari Save Karein',
      savePaymentBtn: 'Adaigi Save Karein',
      errAmountRequired: 'Barah-e-karam zero se zyada raqam darj karein.',
      entryPurchase: 'Maal Kharida (Purchase)',
      entryPayment: 'Supplier Ko Adaigi',
      colDate: 'Tarikh',
      colDetail: 'Tafseel',
      colPurchase: 'Kharidari',
      colPaid: 'Adaigi',
      colBalance: 'Baqaya',
      entriesHeading: (count) => `Supplier Khata Entries (${count})`,
      noEntries: 'Abhi koi entry nahi. Neeche "Maal Kharida" ya "Adaigi Ki" dabayein.',
      deleteSupplierLabel: 'Supplier Delete Karein',
      deleteTitle: 'Supplier Ka Poora Khata Delete Karein?',
      deleteMessage: (name) =>
        `Kya aap waqai "${name}" aur us ki tamam kharidari/adaigi entries delete karna chahte hain? Yeh wapas nahi ho sakta.`,
      deleteConfirmBtn: 'Haan, Delete Karein',
      deleteEntryTitle: 'Yeh Entry Delete Karein?',
      deleteEntryMessage: 'Yeh entry delete karein? Baqaya raqam dobara hisab ho jayegi.',
      editEntryTitle: 'Entry Edit Karein',
      whatsappSummaryBtn: 'WhatsApp Khulasa',
      printSubtitle: 'Supplier Khata Statement',
      pdfListTitle: 'Suppliers Payable List',
      pdfColSupplier: 'Supplier',
      pdfColPhone: 'Phone',
      pdfColPurchased: 'Kul Kharidari',
      pdfColPayable: 'Dena Hai',
      totalPayableNowLabel: 'Ab Kul Wajib-ul-Ada (Dena Hai)',
      purchaseHeaderLiveTitle: (amount, name) => `${name} se Rs. ${amount} ki kharidari`,
      paymentHeaderLiveTitle: (amount, name) => `Aap ne ${name} ko Rs. ${amount} ada kiye`,
      addNotePrompt: 'Samaan / bill note likhein (optional)',
    },

    calculator: {
      title: 'Bill aur Qist Calculator',
      subtitle: 'Ek hi screen par advance, munafa, mahana qist aur mukammal schedule banayein',
      customerLabel: 'Customer Chunein (Khate mein save karne ke liye)',
      noCustomerOption: 'Sirf Hisab Karein (Bina Customer)',
      itemNoteLabel: 'Samaan / Bill Tafseel',
      itemNotePlaceholder: 'Maslan: 5 Lawn Suits + Silai Machine',
      itemAmountLabel: 'Asal Bill / Cash Qeemat (PKR)',
      itemAmountPlaceholder: 'Maslan: 30,000',
      downPaymentLabel: 'Advance / Down Payment (PKR)',
      downPaymentPlaceholder: 'Maslan: 6,000',
      markupModeLabel: 'Munafa / Markup Ka Tariqa',
      modeFixedPkr: 'Fixed Raqam (PKR)',
      modePercent: 'Feesad (%)',
      modeTotalFinanced: 'Kul Iqsat Bill',
      markupPkrLabel: 'Munafa / Markup (PKR)',
      markupPercentLabel: 'Munafa Feesad (%)',
      totalFinancedLabel: 'Kul Iqsat Bill (Advance Samait)',
      monthsLabel: 'Mahana Iqsat Ki Tadaad (Mahine)',
      monthsPlaceholder: 'Maslan: 6',
      firstDueDateLabel: 'Pehli Qist Ki Tarikh',
      saleDateLabel: 'Farokht Ki Tarikh',
      monthlyInstallmentKpi: 'Mahana Qist',
      totalPayableKpi: 'Kul Wajib-ul-Ada Bill',
      totalMarkupKpi: 'Kul Munafa / Markup',
      financedPrincipalKpi: 'Baqaya Iqsat Raqam',
      remainingAfterAdvanceLabel: 'Advance ke baad baqi',
      scheduleHeading: (months) => `Mahana Iqsat Schedule (${months} mahine)`,
      colNo: 'Qist',
      colDueDate: 'Tarikh',
      colAmount: 'Raqam',
      colRemaining: 'Baqaya',
      emptyScheduleHint: 'Mahana qist aur mukammal schedule dekhne ke liye bill ki raqam aur mahine darj karein.',
      saveToCustomerBtn: 'Customer Khate Mein Save Karein',
      selectCustomerToSaveHint: 'Save karne ke liye upar customer chunein.',
      printPdfBtn: 'Schedule PDF',
      shareImageBtn: 'Image Share',
      shareWhatsAppBtn: 'WhatsApp Schedule',
      resetBtn: 'Reset',
      errSelectCustomer: 'Save karne ke liye barah-e-karam customer chunein.',
      errInvalidAmounts: 'Barah-e-karam durust bill raqam darj karein.',
      errAdvanceTooHigh: 'Advance kul bill se zyada nahi ho sakta.',
      errMonthsRequired: 'Barah-e-karam iqsat ke mahine darj karein.',
      printSubtitle: 'Iqsat Bill aur Mahana Schedule',
      feedbackShared: 'Schedule image share ke liye tayyar hai',
      feedbackDownloaded: 'Schedule image save ho gayi',
      lastInstallmentNote: (lastAmt) => `Aakhri qist: ${lastAmt}`,
      customerBarLabel: 'Customer:',
      customerNone: 'Koi customer muntakhib nahi',
      selectCustomerBtn: 'Chunein',
      changeCustomerBtn: 'Badlein',
      clearCustomerBtn: 'Hatayein',
      selectCustomerModalTitle: 'Customer Chunein',
      searchCustomerPlaceholder: 'Naam ya phone talash karein...',
      monthlyInstallmentBig: 'Mahana Qist',
      totalBillShort: 'Kul Bill',
      remainingShort: 'Advance ke baad baqi',
      monthsShort: 'Mahine',
      myProfitShort: 'Mera Munafa',
      costPriceRow: 'Samaan ki Laagat (PKR)',
      profitRow: 'Munafa',
      finalPriceRow: 'Final Qeemat (PKR)',
      advanceRow: 'Advance (optional)',
      monthlyRow: 'Mahana Qist (PKR)',
      monthsRow: 'Mahino ki Tadaad',
      switchRs: 'Rs.',
      switchPercent: '%',
      switchFinalPrice: 'Final',
      calcByMonthsLink: 'Mahino se hisab karein',
      calcByMonthlyLink: 'Mahana qist se hisab karein',
      breakdownEven: (months, monthly) => `${months} × ${monthly}`,
      breakdownWithLast: (reg, monthly, last) => `${reg} × ${monthly} + aakhri ${last}`,
      paidInFullLabel: 'Poora Ada',
      noteCollapsedBtn: 'Note (optional)',
      noteModalTitle: 'Samaan / Note (optional)',
      notePlaceholder: 'Maslan: 3 Lawn Suits',
      sendQuoteWhatsAppBtn: 'WhatsApp Quote',
      saveToLedgerBtn: 'Khate Mein Save',
      keyNext: 'Next',
      keyClear: 'C',
      errCostOrTotal: 'Pehle laagat ya final qeemat darj karein.',
      errMonthlyOrMonths: 'Mahana qist darj karein.',
      rsPrefix: 'Rs.',
      formulaTotalBill: 'Kul = Laagat + Munafa',
      formulaRemaining: 'Baqi = Kul − Advance',
      formulaMonths: 'Mahine = Baqi ÷ Mahana',
      formulaMonthly: 'Mahana = Baqi ÷ Mahine',
      formulaMyProfit: 'Mera Munafa = Kul − Laagat',
      hideKeypadBtn: 'Keypad Chhupayein',
      showKeypadBtn: 'Keypad Dikhayein',
    },

    settings: {
      title: 'Settings aur Backup',
      subtitle: 'Karobar, Zaban, Google Drive Backup, Excel (CSV) aur PIN Lock',
      sectionBackup: 'Backup',
      sectionSecurity: 'Security',
      sectionApp: 'App',
      sectionDangerZone: 'Danger Zone',
      languageTitle: 'Zaban Chunein (Language)',
      languageDesc:
        'App ki zaban chunein. Urdu ke liye RTL aur Roman Urdu ya English ke liye LTR layout khud tabdeel ho jayega.',
      urduFontTitle: 'Urdu Font',
      urduFontDesc:
        'Urdu likhai ke liye Nastaliq ya Simple font chunein. English huroof aur numbers hamesha simple font mein rehte hain.',
      urduFontNastaliq: 'Nastaliq',
      urduFontSimple: 'Simple',
      colorThemeTitle: 'Color theme (Rang)',
      colorThemeDesc: 'Apni pasand ke rang chunein. Overdue hamesha surkh, aaj wali qist peeli/amber aur wasool raqam sabz rehti hai.',
      themeMulticolor: 'Multicolor',
      themeCalmBlue: 'Calm Blue',
      themeSoftGreen: 'Soft Green',
      themeLocalOnlyNote: 'Ye pasand sirf is device par save hoti hai aur Google Drive par sync nahi hoti.',
      driveTitle: 'Google Drive Sync aur Backup',
      signOutBtn: 'Disconnect',
      switchAccountBtn: 'Google Account Badlein',
      connectedAccountLabel: 'Connected Google Account:',
      notConnectedAccount: 'Abhi koi Google account connected nahi',
      driveDesc:
        'Tamam karobar aur wallet ka data aap ke zati Google Drive ke hidden app folder (drive.appdata) mein two-way merge sync hota hai taake phone aur computer dono par taaza data rahe. Purane backups bhi merge kiye ja sakte hain.',
      clientIdMissingNote:
        'Is version mein Google Drive sync abhi dastiyab nahi hai. Barahe karam CSV backup istemal karein.',
      lastBackupLabel: 'Aakhri Sync:',
      entriesSinceLabel: 'Aakhri sync ke baad nayi tabdeeliyan:',
      persistentStorageLabel: 'Phone Persistent Storage:',
      storageGranted: 'Mehfooz (Active)',
      storageStandard: 'Standard',
      storageUnsupported: 'Browser managed',
      iosStorageWarningTitle: 'iPhone Browser Data Warning',
      iosStorageWarningBody:
        'Yeh app abhi Safari tab mein chal rahi hai (Home Screen par add nahi). Kuch din istemal na hone par iOS data delete kar sakta hai. Home Screen par add karein aur aksar sync karein.',
      iosStandaloneDriveNote:
        'iPhone Home Screen mode mein Google Sign-In poore page par khul kar khud wapas aata hai. Koi masla aaye to neeche Excel (CSV) backup istemal karein.',
      exportCsvShareHint:
        'Export aap ke device par CSV file download karta hai, aur "CSV Share Karein" (sirf phone par) file share karta hai.',
      backupNowBtn: 'Abhi Sync Karein',
      restoreDriveBtn: 'Drive Files / Backup Merge Karein',
      syncStatusLabel: 'Sync Status:',
      syncStatusReady: 'Sync ke liye tayyar',
      remind20Label: 'Har 20 naye indraj ke baad sync ki yaad dehani dikhayein',
      autoSyncLabel: 'Auto-sync (Google Drive)',
      autoSyncDesc: 'On hone par app khulne, internet aane aur aakhri tabdeeli ke taqreeban 30 second baad khudkar sync karega (sirf pehle manual sync ke baad).',
      encryptionTitle: 'Backup Password (AES-GCM Encryption)',
      encryptionWarning:
        'Aham Intibah: Agar aap backup password set kar ke bhool jayein to encrypted backup kisi soorat wapas nahi khul sakega. Password mehfooz jagah likh lein.',
      encryptionActive: 'Backup Encryption Active hai (AES-256-GCM + PBKDF2)',
      removePasswordBtn: 'Backup Password Hatayein',
      newPasswordPlaceholder: 'Naya backup password (kam az kam 4 characters)',
      confirmPasswordPlaceholder: 'Password dobara likhein',
      savePasswordBtn: 'Backup Password Save Karein',
      csvTitle: 'Excel (CSV) Backup — Bina Google',
      csvDesc:
        'Tamam karobar, customers aur khata entries ko Excel (CSV) mein save karein ya pehle se mehfooz CSV wapas load karein.',
      exportCsvBtn: 'Excel (CSV) Backup',
      shareCsvBtn: 'CSV Share Karein',
      importCsvBtn: 'CSV se Bahal Karein',
      pinTitle: '4-Digit App PIN Lock',
      pinDesc: 'App kholte waqt 4 digit ka PIN maangne ke liye lock on karein.',
      pinActiveText: 'PIN Lock is waqt active hai.',
      disablePinBtn: 'PIN Lock Band Karein',
      pinPlaceholder: '4 digit PIN',
      pinConfirmPlaceholder: 'Dobara PIN',
      enablePinBtn: 'PIN Lock On Karein',
      thermalOptionTitle: 'Raseed par Thermal Printer Option Dikhayein',
      thermalOptionDesc:
        'Agar aap Bluetooth ya USB thermal printer istemal karte hain to ise On karein. Off hone par raseed saaf rahegi aur aam Print / PDF chalta rahega.',
      thermalOptionOn: 'On (Dikhayein)',
      thermalOptionOff: 'Off (Chhupayein)',
      pwaTitle: 'Phone par Installation (PWA)',
      pwaDesc:
        'Yeh app Google Play Store ke baghair seedha aap ke phone ki Home Screen par install ho jati hai aur mukammal offline chalti hai.',
      resetTitle: 'Start Fresh / Tamam Data Saaf Karein',
      resetDesc:
        'Test data mita kar naya karobari khata shuru karne ke liye is phone se tamam karobar, customers, suppliers aur entries delete karein. Google Drive backups mehfooz rahenge.',
      resetBtn: 'Start Fresh / Tamam Data Reset Karein',
      resetStep1Title: 'Tamam Local Data Delete Karein? (Step 1 of 2)',
      resetStep1Body: (businesses, customers, suppliers) =>
        `Is phone se ${businesses} karobar, ${customers} customers, ${suppliers} suppliers aur sab khata entries hamesha ke liye delete ho jayengi. Zaroorat ho to pehle Google Drive ya CSV backup le lein.`,
      resetStep1ContinueBtn: 'Aage Barhein',
      resetStep2Title: 'Aakhri Tasdeeq (Step 2 of 2)',
      resetStep2Body:
        'Kya aap waqai sab local data saaf kar ke bilkul naya khata (0 customers, Rs. 0 balance) shuru karna chahte hain? Yeh amal wapas nahi ho sakta.',
      resetStep2TypePrompt:
        'Sab data hamesha ke liye delete karne ki tasdeeq ke liye neechay bilkul RESET likhen:',
      resetStep2Placeholder: 'RESET likhen',
      resetStep2ConfirmBtn: 'Haan, Sab Data Saaf Karein',
      csvConfirmTitle: 'CSV se Data Bahal Karein?',
      csvConfirmBody: (businesses, custs, entries) =>
        `Is file mein ${businesses} karobar, ${custs} customers aur ${entries} khata entries hain. Maujooda data tabdeel ho kar yeh data load ho jayega.`,
      csvConfirmBtn: 'Haan, Bahal Karein',
      digiKhataTitle: 'Import Reconciled DigiKhata JSON',
      digiKhataDesc:
        'Maujooda data saaf kiye baghair reconciled DigiKhata JSON file se customers (settled samait) aur suppliers ko maujooda karobar mein mehfooz tareeqe se merge karein. Doosre karobar mehfooz rahenge.',
      digiKhataPickFileBtn: 'JSON File Chunein',
      digiKhataPasteBtn: 'JSON Paste Karein',
      digiKhataPasteTitle: 'Reconciled DigiKhata JSON Paste Karein',
      digiKhataPastePlaceholder: 'Yahan poora JSON paste karein...',
      digiKhataParseBtn: 'Preview Dekhein',
      digiKhataConfirmTitle: 'DigiKhata Data Merge Karein?',
      digiKhataTargetLabel: 'Target Karobar:',
      digiKhataCustomersLabel: 'Customers:',
      digiKhataDebitLabel: 'Total Debit (Diya):',
      digiKhataCreditLabel: 'Total Credit (Mila):',
      digiKhataReceivableLabel: 'Net Receivable:',
      digiKhataSuppliersLabel: 'Suppliers:',
      digiKhataPayableLabel: 'Net Payable:',
      digiKhataSettledNote: (custSettled, supSettled) =>
        `Settled accounts shamil: ${custSettled} customers, ${supSettled} suppliers`,
      digiKhataMatchDiff: 'Merge karne se pehle neechay diye totals verify kar lein',
      digiKhataSafeNote:
        'Mehfooz merge: Koi store clear nahi hoga aur doosre karobar ya wallet records ko chhua nahi jayega.',
      digiKhataNoTargetError:
        'Import ke liye koi active karobar nahi mila. Pehle karobar chunein ya banayein.',
      digiKhataConfirmBtn: 'Haan, Merge Karein',
    },

    whatsappModal: {
      title: 'WhatsApp Paigham Bhejein',
      messageLangLabel: 'Paigham ki zaban chunein:',
      messagePreviewLabel: 'Paigham (bhejne se pehle edit kar sakte hain):',
      recipientLabel: 'Customer:',
      noPhonePickInWhatsApp: 'Number darj nahi — WhatsApp mein contact khud chunein',
      openWhatsAppBtn: 'WhatsApp mein Kholein',
    },

    whatsappTemplates: {
      reminder: (p) => {
        const lines = [
          'Assalam-o-Alaikum',
          p.customerName,
          '',
          p.isOverdue
            ? 'Aap ke khate mein qist ki adaigi late ho chuki hai'
            : 'Aap ke khate ki yaad dehani',
          '',
        ];
        if (p.overdueAmount) {
          lines.push(
            p.overdueSinceDate
              ? `Zaaid-ul-Mead: ${p.overdueAmount}, ${p.overdueSinceDate} se`
              : `Zaaid-ul-Mead: ${p.overdueAmount}`
          );
        }
        if (p.dueTodayAmount) {
          lines.push(`Aaj wajib-ul-ada: ${p.dueTodayAmount}`);
        }
        lines.push(`Kul Baqaya: ${p.totalBalance}`);
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('Barah-e-karam waqt par adaigi farma dein. Shukriya');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      bill: (p) => {
        const lines = [
          'Assalam-o-Alaikum',
          p.customerName,
          '',
          p.isCashSale
            ? 'Cash Farokht ki tafseel'
            : p.thisSale
              ? 'Farokht / Khata Bill'
              : 'Wasooli ki Raseed',
          p.date,
        ];
        if (p.receiptNo) {
          lines.push(`Raseed No: ${p.receiptNo}`);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('Items:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        if (p.itemNote) {
          lines.push(`Tafseel: ${p.itemNote}`);
        }
        lines.push('');
        if (p.previousBalance !== undefined) {
          lines.push(`Pichla Baqaya: ${p.previousBalance}`);
        }
        if (p.thisSale !== undefined) {
          lines.push(`Yeh Farokht: ${p.thisSale}`);
        }
        if (p.paymentReceived !== undefined) {
          lines.push(`Wasooli: ${p.paymentReceived}`);
        }
        lines.push(
          p.isCredit
            ? `Advance / Aap ne dena hai: ${p.totalDueNow}`
            : `Kul Baqaya: ${p.totalDueNow}`
        );
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('Shukriya');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        if (p.shopAddress) lines.push(p.shopAddress);
        return lines.join('\n');
      },
      supplierSummary: (p) => {
        const lines = [
          'Assalam-o-Alaikum',
          p.supplierName,
          '',
          'Supplier Khata Khulasa',
          p.date,
          '',
          'Kul Kharidari:',
          p.totalPurchased,
          'Kul Adaigi:',
          p.totalPaid,
          p.isAdvance ? 'Advance Jama:' : 'Ab Kul Dena Hai:',
          p.payableNow,
        ];
        if (p.lastEntryLine) {
          lines.push('');
          lines.push(p.lastEntryLine);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('Items:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        lines.push('');
        lines.push('Shukriya');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      schedule: (p) => {
        const lines = ['Assalam-o-Alaikum'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('Iqsat Bill aur Mahana Schedule');
        if (p.itemNote) {
          lines.push('Tafseel / Samaan:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('Kul Bill:');
        lines.push(p.totalPayable);
        lines.push('Advance:');
        lines.push(p.advance);
        lines.push('Mahana Qist:');
        lines.push(p.monthlyInstallment);
        lines.push('Kul Mahine:');
        lines.push(String(p.months));
        if (p.lastInstallment) {
          lines.push('Aakhri Qist:');
          lines.push(p.lastInstallment);
        }
        lines.push('Pehli Qist Ki Tarikh:');
        lines.push(p.firstDueDate);
        lines.push('');
        lines.push('Shukriya');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      monthlyReport: (p) => {
        const lines = [
          p.shopName,
          '',
          'Mahana Mali Khulasa',
          p.monthLabel,
          '',
          'Mahana Munafa:',
          p.monthlyProfit,
          'Is Mah Ki Farokht:',
          p.monthSales,
          'Is Mah Ki Kharidari:',
          p.monthPurchases,
          'Is Mah Ki Wasooli:',
          p.monthCollection,
          '',
          'Kul Lena Hai (Customers):',
          p.totalReceivable,
          'Kul Dena Hai (Suppliers):',
          p.totalPayable,
          'Zaaid-ul-Mead (Late):',
          p.overdueTotal,
        ];
        if (p.shopPhone) {
          lines.push('');
          lines.push(p.shopPhone);
        }
        return lines.join('\n');
      },
      calculatorQuote: (p) => {
        const lines = ['Assalam-o-Alaikum'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('Qist Quotation');
        if (p.itemNote) {
          lines.push('Samaan / Note:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('Kul Bill:');
        lines.push(p.totalBill);
        lines.push('Advance:');
        lines.push(p.advance);
        lines.push('Mahana Qist:');
        lines.push(p.monthlyInstallment);
        lines.push('Mahine:');
        lines.push(p.monthsText);
        lines.push('');
        lines.push('Shukriya');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
    },

    canvasReceipt: {
      subtitlePayment: (phone) => (phone ? `Wasooli Raseed  ·  ${phone}` : 'Official Wasooli Raseed'),
      subtitleBill: (phone) => (phone ? `Khata Bill  ·  ${phone}` : 'Farokht aur Khata Bill'),
      receiptNo: (no) => `Raseed No: ${no}`,
      date: (d) => `Tarikh: ${d}`,
      paidHeading: 'Wasooli Raqam',
      saleHeading: 'Maine Diya (Farokht)',
      cashSaleHeading: 'Cash Farokht',
      customerName: 'Customer',
      phone: 'Phone',
      items: 'Items',
      itemNote: 'Tafseel / Samaan',
      method: 'Tariqa',
      previousBalance: 'Pichla Baqaya',
      thisSale: 'Yeh Farokht',
      paymentReceived: 'Wasooli',
      totalDueNow: 'Kul Baqaya',
      customerCredit: 'Advance / Aap ne dena hai',
      monthlyInstallment: 'Mahana Qist',
      remainingMonths: 'Baqi Mahine',
      installmentPlan: 'Qist ki tafseel',
      nextDueDate: 'Agli Qist Ki Tarikh',
      footer: 'Aap ke aitmad ka shukriya — Computerized Khata Raseed',
    },

    canvasLedger: {
      subtitle: 'Customer Khata Statement',
      date: (d) => `Tarikh: ${d}`,
      phone: (p) => `Phone: ${p}`,
      monthlyPlan: (amt, due) =>
        due ? `Mahana Qist: ${amt}  ·  Agli Tarikh: ${due}` : `Mahana Qist: ${amt}`,
      colDate: 'Tarikh',
      colDetail: 'Tafseel',
      colGave: 'Kharidari',
      colGot: 'Adaigi',
      colBalance: 'Baqaya',
      entryPurchaseCash: 'Cash Kharidari (Baqaya nahi badla)',
      entryPurchaseInstallment: 'Kharidari (Iqsat)',
      entryPurchaseUdhaar: 'Kharidari (Udhaar)',
      entryPayment: 'Adaigi',
      totalDueNow: 'Kul Baqaya',
      noEntries: 'Abhi koi entry nahi.',
      moreEntriesNote: (count) => `Mazeed ${count} purani entries PDF Report mein dekhein`,
    },

    modals: {
      restoreTitle: 'Google Drive File Merge Karein?',
      latestFound: 'Muntakhab file:',
      dateLabel: 'Tarikh:',
      sizeLabel: 'Size:',
      availableBackups: (count) => `Maujood Sync / Backup Files (${count}):`,
      overwriteWarning:
        'Smart Merge: Har record aakhri tarmeem (updatedAt) ke mutabiq dono taraf se merge hoga aur delete ki gayi entries delete hi rahengi — naya local data zaya nahi hoga.',
      confirmRestoreBtn: 'Haan, Merge Karein',
      restoringBtn: 'Merge ho raha hai...',
      decryptTitle: 'Backup Password Darj Karein',
      decryptBody:
        'Yeh sync / backup file AES-GCM se encrypted hai. Data unlock kar ke sync karne ke liye apna backup password darj karein.',
      decryptPlaceholder: 'Backup password',
      decryptSubmitBtn: 'Unlock aur Sync Karein',
      decryptingBtn: 'Unlock ho raha hai...',
      pruneTitle: 'Purane Backups Delete Karein?',
      pruneBody: (count) =>
        `Google Drive mein taaza 5 backups mehfooz hain. Kya ${count} purani backup files delete kar di jayein?`,
      pruneConfirmBtn: 'Haan, Purane Delete Karein',
      pruneKeepBtn: 'Rehne Dein',
      driveFallbackTitle: 'Google Sign-In Mukammal Nahi Ho Saka',
      driveFallbackSuggestion:
        'Pareshan na hon — aap Google ke baghair bhi neeche button se apna poora data Excel (CSV) file mein save kar sakte hain.',
      driveFallbackCsvBtn: 'Abhi Excel (CSV) Backup Lein',
      driveFallbackOpenSettingsBtn: 'Backup Settings Kholein',
      driveFallbackTryAgainBtn: 'Dobara Google Try Karein',
      driveFallbackIosHint:
        'iPhone tip: Agar Home Screen mode mein Google Sign-In na khule to CSV backup le kar Files ya iCloud mein save kar lein.',
    },

    toasts: {
      dbLoadError: 'Database load karne mein kharabi aayi.',
      businessCreated: 'Naya karobar shamil ho gaya',
      businessUpdated: 'Karobar ki tafseel save ho gayi',
      businessDeleted: 'Karobar delete kar diya gaya',
      businessSwitched: (name) => `Karobar tabdeel ho gaya: ${name}`,
      customerAdded: 'Naya customer shamil ho gaya',
      customerUpdated: 'Customer ki maloomat update ho gayin',
      customerDeleted: 'Customer aur us ka khata delete kar diya gaya',
      entrySaved: 'Khata entry save ho gayi',
      entryUpdated: 'Entry update ho gayi',
      entryDeleted: 'Entry delete kar di gayi',
      planUpdated: 'Mahana qist aur tarikh save ho gayi',
      allDataReset: 'Tamam local data saaf ho gaya — naya khata shuru karein',
      driveAccountConnected: (account) => `Google account connect ho gaya: ${account}`,
      backupEncryptedSuccess: 'Data encrypted tarike se Google Drive ke saath sync ho gaya!',
      backupSuccess: 'Google Drive ke saath two-way sync kamyabi se mukammal ho gaya!',
      backupError: 'Sync ke dauran kharabi aayi.',
      syncSkippedUnreadableDuplicates: (count) =>
        `Sync mukammal hua, magar ${count} izafi sync file (mukhtalif password ya unreadable) delete kiye baghair chhor di gayi.`,
      prunedSuccess: (count) => `${count} purane backups delete ho gaye (latest 5 mehfooz hain)`,
      pruneError: 'Purane backups delete karne mein kharabi aayi.',
      noBackupFound: 'Google Drive mein koi sync ya backup file nahi mili — aap naya shuru kar sakte hain.',
      driveConnectError: 'Google Drive se rabta nahi ho saka.',
      restoreSuccess: 'Drive data kamyabi se merge aur sync ho gaya!',
      restoreError: 'Drive data merge karne mein kharabi aayi.',
      wrongDecryptPassword: 'Galat password',
      csvRestored: 'CSV se tamam data kamyabi se bahal ho gaya!',
      csvExported: 'File download ho gayi. Apna Downloads folder check karein.',
      csvShared: 'Excel (CSV) backup share / save ke liye tayyar hai',
      csvReadError: 'CSV file parhne mein kharabi aayi.',
      digiKhataImported: (bizName, custCount, receivable, supCount, payable) =>
        `${bizName} mein merge ho gaya: ${custCount} customers (${receivable} receivable), ${supCount} suppliers (${payable} payable).`,
      digiKhataError: 'DigiKhata JSON parhne ya merge karne mein kharabi aayi.',
      pinMustBe4: 'Barah-e-karam sirf 4 digits (0-9) ka PIN darj karein.',
      pinMismatch: 'Dono PIN codes aapas mein nahi milte.',
      pinEnabled: '4-digit PIN lock active ho gaya',
      pinDisabled: 'PIN lock khatam kar diya gaya',
      passMin4: 'Backup password kam az kam 4 characters ka hona chahiye.',
      passMismatch: 'Dono passwords aapas mein nahi milte.',
      passSaved: 'Backup encryption password save ho gaya (AES-GCM)',
      passRemoved: 'Backup password hata diya gaya — aainda backup aam JSON mein honge',
      driveSignedOut: 'Google Drive session band kar diya gaya',
      languageSaved: 'Zaban tabdeel ho gayi',
      driveRedirectResume: 'Google Sign-In mukammal — karwai jaari hai...',
      supplierAdded: 'Naya supplier shamil ho gaya',
      supplierUpdated: 'Supplier ki tafseel update ho gayi',
      supplierDeleted: 'Supplier aur us ka khata delete kar diya gaya',
      supplierEntrySaved: 'Supplier entry save ho gayi',
      supplierEntryUpdated: 'Supplier entry update ho gayi',
      supplierEntryDeleted: 'Supplier entry delete kar di gayi',
    },

    driveErrors: {
      offline: 'Internet connection nahi hai. Google Drive sync ke liye online hona zaroori hai.',
      clientIdMissing:
        'Is version mein Google Drive backup abhi dastiyab nahi hai. Barahe karam CSV backup istemal karein.',
      gisNotLoaded:
        'Google Sign-In script load nahi ho saki. Internet check karein ya Excel (CSV) backup istemal karein.',
      signInFailed: 'Google Sign-In mukammal nahi ho saka. Dobara koshish karein ya CSV backup lein.',
      popupClosed: 'Google Sign-In window band kar di gayi.',
      popupBlocked:
        'Is browser mein Google Sign-In popup block ho gaya. CSV backup istemal karein ya Safari mein kholein.',
      signInError: 'Google Sign-In ke dauran error aaya. Barah-e-karam CSV backup istemal karein.',
      redirectError: 'Google Sign-In wapas aane mein masla aaya. Dobara try karein ya CSV backup lein.',
      sessionExpired: 'Google session khatam ho gaya hai. Dobara Sign In karein.',
      listFailed: (status) => `Backups ki list nahi mil saki (${status})`,
      uploadFailed: (status) => `Sync upload nakam (${status})`,
      downloadFailed: (status) => `Sync download nakam (${status})`,
      invalidFormat: 'Yeh durust Qist Khata sync/backup file nahi hai.',
      wrongPassword: 'Galat backup password — data unlock nahi ho saka.',
      syncConflict: 'Doosre device par abhi tabdeeli hui thi — barah-e-karam dobara "Abhi Sync Karein" dabayein.',
      syncUnreadablePasswordRequired:
        'Drive par maujood ek ya zyada sync files maujooda password se nahi khul sakein. Sync rok diya gaya hai aur koi tabdeeli nahi ki gayi. Barah-e-karam sahi password darj karein.',
      firstSyncBusinessConflict: (localName, remoteName) =>
        `Pehli sync rok di gayi hai kyunke is device ("${localName}") aur Drive ("${remoteName}") dono mein ek hi purani default dukaan ID aur alag alag data maujood hai. Koi tabdeeli ya upload nahi kiya gaya. Barah-e-karam pehle data check karein.`,
      clockSkewWarning: (diffMinutes) =>
        `Device ki ghari Google ke waqt se ${diffMinutes} minute mukhtalif hai. Sync rok diya gaya hai aur koi tabdeeli ya upload nahi kiya gaya. Barah-e-karam device ki date aur time sahi karein.`,
      serverTimeUnavailable:
        'Google Drive se server ka waqt hasil nahi ho saka, is liye mehfooz rehne ke liye sync rok diya gaya hai. Koi tabdeeli ya upload nahi kiya gaya.',
    },

    csvErrors: {
      emptyFile: 'CSV file khali hai ya durust nahi hai.',
      invalidFile: 'Yeh Qist Khata ki durust CSV backup file nahi hai.',
    },

    wallet: {
      title: 'Wallet',
      subtitle: 'Zaati Aamdani aur Akhrajaat',
      totalMoney: 'Kul Raqam',
      accountsTitle: 'Accounts',
      addAccountBtn: '+ Account',
      editAccountTitle: 'Account Edit Karein',
      addAccountTitle: 'Naya Account Add Karein',
      accountNameLabel: 'Account ka Naam',
      accountNamePlaceholder: 'Maslan JazzCash, Meezan Bank',
      accountTypeLabel: 'Account ki Qisam',
      openingBalanceLabel: 'Ibtidai Balance (Ikhtiyari)',
      accountTypes: {
        cash: 'Cash',
        bank: 'Bank',
        mobile: 'Mobile Wallet',
        other: 'Deegar',
      },
      defaultCashAccount: 'Cash in hand',
      renameAccount: 'Edit',
      deleteAccount: 'Delete',
      deleteAccountTitle: 'Account Delete Karein?',
      deleteAccountBody: (name) => `Kya aap waqai "${name}" account delete karna chahte hain?`,
      cannotDeleteAccountHasEntries:
        'Is account mein entries maujood hain, ise delete nahi kiya ja sakta.',
      cannotDeleteLastAccount: 'Kam az kam aik account rehna zaroori hai.',
      accountNameRequired: 'Account ka naam likhein.',
      accountSaved: 'Account save ho gaya',
      accountDeleted: 'Account delete ho gaya',
      moneyInBtn: '+ Money In',
      moneyOutBtn: '- Money Out',
      transferBtn: 'Transfer',
      incomeLabel: 'Aamdani',
      expenseLabel: 'Akhrajaat',
      savedLabel: 'Khalis Cash Tabdeeli',
      overspentLabel: 'Zyada Kharch',
      incomeBySource: 'Zariye ke Mutabiq Aamdani',
      expenseByCategory: 'Category ke Mutabiq Kharch',
      noIncomeThisMonth: 'Is maheene koi aamdani darj nahi.',
      noExpenseThisMonth: 'Is maheene koi kharch darj nahi.',
      manageCategoriesBtn: 'Categories',
      manageCategoriesTitle: 'Categories Manage Karein',
      inCategoriesTab: 'Money In',
      outCategoriesTab: 'Money Out',
      newCategoryPlaceholder: 'Nayi category ka naam...',
      addCategoryBtn: 'Add Karein',
      defaultBadge: 'Default',
      categoryNameRequired: 'Category ka naam likhein.',
      categorySaved: 'Category save ho gayi',
      categoryDeleted: 'Category delete ho gayi',
      cannotDeleteCategoryHasEntries:
        'Is category mein entries maujood hain, ise delete nahi kiya ja sakta.',
      deleteCategoryTitle: 'Category Delete Karein?',
      deleteCategoryBody: (name) => `Kya aap waqai "${name}" category delete karna chahte hain?`,
      entriesTitle: 'Mahana Entries',
      filterAll: 'Sab',
      filterIn: 'In',
      filterOut: 'Out',
      noEntriesThisMonth: 'Is maheene koi entry nahi. Upar diye gaye buttons se entry karein.',
      transferTag: 'Transfer',
      transferArrow: (from, to) => `${from} → ${to}`,
      entryTitleIn: (amountStr) => `Money In Rs. ${amountStr}`,
      entryTitleOut: (amountStr) => `Money Out Rs. ${amountStr}`,
      entryTitleTransfer: (amountStr) => `Transfer Rs. ${amountStr}`,
      editEntryTitleIn: 'Money In Edit Karein',
      editEntryTitleOut: 'Money Out Edit Karein',
      editEntryTitleTransfer: 'Transfer Edit Karein',
      amountLabel: 'Raqam',
      categoryLabel: 'Category',
      accountLabel: 'Account',
      fromAccountLabel: 'Kis Account Se',
      toAccountLabel: 'Kis Account Mein',
      dateLabel: 'Tareekh',
      noteLabel: 'Note (Ikhtiyari)',
      notePlaceholder: 'Tafseel likhein...',
      saveEntryBtn: 'Save Karein',
      updateEntryBtn: 'Update Karein',
      deleteEntryBtn: 'Entry Delete Karein',
      deleteEntryTitle: 'Entry Delete Karein?',
      deleteEntryBody: 'Kya aap waqai yeh wallet entry delete karna chahte hain?',
      amountRequired: 'Barah-e-karam 0 se badi raqam likhein.',
      categoryRequired: 'Barah-e-karam category muntakhib karein.',
      accountRequired: 'Barah-e-karam account muntakhib karein.',
      accountsMustDiffer: 'Dono accounts mukhtalif hone chahiyein.',
      needTwoAccountsForTransfer:
        'Transfer ke liye kam az kam 2 accounts chahiyein. Pehle aik naya account add karein.',
      entrySaved: 'Wallet entry save ho gayi',
      entryUpdated: 'Wallet entry update ho gayi',
      entryDeleted: 'Wallet entry delete ho gayi',
      prevMonthAria: 'Pichla maheena',
      nextMonthAria: 'Agla maheena',
      saveFailed: 'Save karne mein masla aaya. Dobara koshish karein.',
      systemBadge: 'System',
      businessBadge: 'Karobar',
      linkedEditHint: 'Is mein tabdeeli customer ya supplier khata se karein',
      sourceFilterAll: 'Sab',
      sourceFilterPersonal: 'Zaati',
      sourceFilterBusiness: 'Karobar',
      businessLinkTitle: 'Karobari Raqam ka Wallet Link',
      linkBusinessToggle: 'Karobari raqam ko Wallet se jorein',
      linkBusinessOffNote: 'Off — nayi farokht aur adaigiyan Wallet mein shamil nahi hongi',
      defaultBusinessAccountLabel: 'Karobari raqam ka default account',
      addShopAccountBtn: '+ Naya Account',
      shopCashPlaceholder: 'Maslan Dukan Cash',
      walletAccountRowLabel: 'Wallet Account',
      doNotAddToWallet: 'Wallet mein shamil na karein',
      defaultCategories: {
        wcat_in_salary: 'Tankhwah (Salary)',
        wcat_in_gift: 'Tohfa (Gift)',
        wcat_in_prize: 'Inaam / Reward',
        wcat_in_business_withdrawal: 'Karobar se Nikala',
        wcat_in_other: 'Deegar',
        wcat_sys_biz_collection: 'Karobari Wasooli',
        wcat_out_food: 'Khana Peena',
        wcat_out_household: 'Ghar ka Kharch',
        wcat_out_bills: 'Bills',
        wcat_out_fuel: 'Fuel / Transport',
        wcat_out_education: 'Taleem (Education)',
        wcat_out_charity: 'Sadqa / Khairat',
        wcat_out_medical: 'Ilaaj / Medical',
        wcat_out_other: 'Deegar',
        wcat_sys_biz_payment: 'Karobari Kharidari / Supplier Adaigi',
      },
    },
  },

  // =========================================================================
  // 3. ENGLISH (LTR)
  // =========================================================================
  en: {
    appDefaultName: 'Qist Khata',
    logoAriaLabel: 'Qist Khata',
    loadingApp: 'Loading Qist Khata...',
    offlineBanner: 'Offline mode — all data is saved safely on your phone',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    pleaseWait: 'Please wait...',
    back: 'Back',
    edit: 'Edit',
    delete: 'Delete',
    understood: 'Got it',
    noneDash: '—',
    neverBackedUp: 'Never synced',

    backNav: {
      pressAgainToExit: 'Press back again to exit',
      discardTitle: 'Discard changes?',
      discardMessage: 'You have unsaved changes. Go back without saving?',
      discardConfirmBtn: 'Discard',
      keepEditingBtn: 'Cancel',
      invalidDateRange: (minYear, maxYear) =>
        `Please enter a valid date with year between ${minYear} and ${maxYear}.`,
    },

    simpleCash: {
      shopTypeLabel: 'Shop type',
      shopTypeHelp: 'Saved per business. Switching never changes or deletes existing records.',
      shopTypeActiveBusiness: (name) => `Active business: ${name}`,
      shopTypeInstallment: 'Installment shop',
      shopTypeInstallmentDesc: 'Full khata with Cash, Udhaar, and monthly installments',
      shopTypeCashSimple: 'Simple cash shop',
      shopTypeCashSimpleDesc: 'One clear New Bill button — full cash or partial credit',
      shopTypeSavedToast: 'Shop type saved',
      newBillBtn: 'New Bill',
      title: 'New Bill',
      billAmountLabel: 'Bill amount',
      addItemsBtn: 'Add items',
      editItemsBtn: 'Edit items',
      itemsCountBadge: (n) => `${n} items`,
      receivedAmountLabel: 'Received amount',
      receivedFullHint: 'Paid in full — saved as a Cash sale',
      receivedPartialHint: (unpaid) => `${unpaid} unpaid will be added as Udhaar to customer`,
      receivedUnpaidHint: (unpaid) => `${unpaid} will be added as Udhaar to customer`,
      autoFilledHint: 'Prefilled with the bill amount',
      customerLabel: 'Customer',
      customerOptionalHint: 'Optional when fully paid',
      customerRequiredHint: 'Required for partial or unpaid bills',
      noCustomerCashLabel: 'Cash customer (walk-in)',
      chooseCustomerBtn: 'Choose customer',
      createCustomerBtn: 'New customer',
      changeCustomerBtn: 'Change',
      clearCustomerBtn: 'Clear',
      optionalCostLabel: 'Cost price (optional)',
      profitPreview: (profit) => `Profit: ${profit}`,
      lossPreview: (loss) => `Loss: ${loss}`,
      noteLabel: 'Note (optional)',
      notePlaceholder: 'e.g. details or bill ref',
      dateLabel: 'Date',
      saveBillBtn: 'Save Bill',
      savingBtn: 'Saving...',
      paidFullBadge: 'Fully Paid',
      paidPartialBadge: 'Partial Paid',
      unpaidBadge: 'Unpaid',
      unpaidLabel: 'Unpaid balance',
      cashCustomerName: 'Cash customer',
      cashCustomerBadge: 'Cash Bill',
      cashCustomerLockedHint: 'This is the built-in Cash customer for walk-in bills. It cannot be edited or deleted and never owes money.',
      errAmountRequired: 'Please enter a valid bill amount.',
      errReceivedNegative: 'Received amount cannot be below zero.',
      errReceivedExceedsBill: 'Received amount cannot be more than the bill.',
      errCustomerRequiredForCredit: 'Please choose or create a customer for partial or unpaid bills.',
      pickCustomerTitle: 'Choose customer',
      searchCustomerPlaceholder: 'Search by name or phone',
      noCustomersFound: 'No customers found',
    },

    shortcuts: {
      title: 'Keyboard shortcuts',
      subtitle: 'Quick keys for desktop use',
      note: 'Letter shortcuts only work when you are not typing in a field and no dialog is open. They also work with an Urdu keyboard layout.',
      tabLabel: 'Move between fields and buttons',
      arrowsLabel: 'Move through customer, supplier, and search lists',
      enterLabel: 'Open selected item, save form, or close receipt',
      escLabel: 'Close keypad or dialog / go back one step',
      searchLabel: 'Focus search',
      newBillLabel: 'Open New Bill',
      newCustomerLabel: 'Add new customer',
      gaveGotLabel: 'On a customer page: You Gave (G) / You Got (R)',
      helpLabel: 'Show this shortcuts window',
      sectionsHeading: 'Go to section',
      numpadSlashHint: 'or Numpad /',
      gaveFormHeading: 'In You Gave form',
    },

    license: {
      title: 'Device activation required',
      subtitle: 'Share this Device Code to get your activation code, then paste it below to unlock Qist Khata on this device.',
      deviceCodeLabel: 'Device Code',
      copyBtn: 'Copy',
      copiedBtn: 'Copied',
      copyFailed: 'Could not copy automatically — please select and copy the code.',
      activationCodeLabel: 'Activation code',
      activationCodePlaceholder: 'Paste activation code here (spaces and line breaks are ignored)',
      activateBtn: 'Activate',
      checkingBtn: 'Checking...',
      errEmpty: 'Please enter an activation code.',
      errInvalid: 'This activation code is not valid for this device. Please check and try again.',
      safeDataNote: 'Your data stays safe on this device and nothing is deleted or changed.',
      downloadBackupBtn: 'Download backup',
      backupDownloaded: 'Backup downloaded.',
      backupFailed: 'Could not download backup.',
    },

    months: [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ],
    paymentMethods: {
      cash: 'Cash',
      jazzcash: 'JazzCash',
      easypaisa: 'EasyPaisa',
      bank: 'Bank',
    },

    nav: {
      dashboard: 'Home',
      customers: 'Customers',
      suppliers: 'Suppliers',
      stock: 'Stock',
      wallet: 'Wallet',
      calculator: 'Calculator',
      reports: 'Reports',
      settings: 'Settings',
    },

    business: {
      firstLaunchTitle: 'Enter Your Business Name',
      firstLaunchSubtitle:
        'All your ledger records stay privately on your phone and work fully offline.',
      businessNameLabel: 'Business / Shop Name',
      businessNamePlaceholder: 'e.g., Madina Cloth & Installments',
      startBtn: 'Start Ledger',
      errNameRequired: 'Please enter your business name.',
      switcherTitle: 'Switch Business',
      addNewBusinessBtn: 'Add New Business',
      addBusinessModalTitle: 'Add New Business',
      editBusinessModalTitle: 'Edit Business Details',
      phoneLabel: 'Shop Phone (for bills & receipts, optional)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'Shop Address (for bills & receipts, optional)',
      addressPlaceholder: 'e.g., Main Bazaar, Faisalabad',
      activeDetailsHeading: 'Active Shop Details (shown on bills & receipts)',
      saveDetailsBtn: 'Save Shop Details',
      customersCount: (n) => `${n} customers`,
      activeBadge: 'Active',
      allBusinessesToggle: 'Show all businesses combined total',
      allBusinessesTitle: 'All Businesses Combined',
      allBusinessesReceivable: 'Total Receivable (All)',
      allBusinessesMonthCollection: 'This Month Collection (All)',
      allBusinessesCount: (n) => `${n} businesses`,
      manageTitle: 'Businesses',
      manageDesc:
        'Each business keeps its own customers, ledger, shop name, and phone for receipts. Google Drive and CSV backups include all businesses.',
      renameBtn: 'Edit',
      deleteBtn: 'Delete',
      deleteTitle: 'Delete Business?',
      deleteMessage: (name, count) =>
        `Are you sure you want to permanently delete "${name}" and all ${count} of its customers and entries? This cannot be undone.`,
      deleteConfirmBtn: 'Yes, Delete',
      cannotDeleteLast: 'At least one business must remain.',
    },

    pwa: {
      installShort: 'Install',
      installFull: 'Install on Phone (Add to Home Screen)',
      alreadyInstalled: 'This app is installed on your phone Home Screen.',
      guideTitle: 'Add to Home Screen',
      iosSteps: [
        'Tap the Share button at the bottom of Safari.',
        'Scroll down and tap Add to Home Screen.',
        'Tap Add in the top right corner.',
      ],
      androidSteps: [
        'Tap the 3-dot menu (⋮) in the top corner of Chrome.',
        'Select Install app or Add to Home screen.',
        'Once added, the app opens offline directly from your phone.',
      ],
      iosBannerTitle: 'Add to iPhone Home Screen',
      iosBannerBody:
        'When used inside Safari browser, iOS may clear local data after inactivity. Add this app to your Home Screen and take regular backups.',
      iosBannerGuideBtn: 'How to Install',
      iosBannerDismissLabel: 'Dismiss',
      iosOpenInSafariNote:
        'On iPhone, please open this link in Safari browser to add it to your Home Screen.',
      iosGuideHeading: 'iPhone / iPad (Safari)',
      androidGuideHeading: 'Android (Chrome)',
      iosStep1Title: '1. Tap the Share button',
      iosStep1Desc: 'Tap the square-with-arrow Share icon at the bottom center of Safari.',
      iosStep2Title: '2. Choose Add to Home Screen',
      iosStep2Desc: 'Scroll up in the menu and tap "Add to Home Screen".',
      iosStep3Title: '3. Tap Add at the top',
      iosStep3Desc: 'The app icon will appear right on your iPhone Home Screen.',
      shareIconLabel: 'Share',
      addToHomeLabel: 'Add to Home Screen',
      addConfirmLabel: 'Add',
      showGuideBtn: 'View Install Guide',
      hideGuideBtn: 'Hide Guide',
      updateReadyText: 'New version ready',
      refreshBtn: 'Refresh',
      updateScreenTitle: 'New version ready',
      updateScreenMessage: 'Update now to get the latest version. Your ledger and saved data will stay safe.',
      updateNowBtn: 'Update now',
      updateLaterBtn: 'Update later',
      updatingBtn: 'Updating...',
      updateFailedTitle: 'Update did not finish',
      updateFailedMessage: 'You can try again now or continue using the app. Your data is safe.',
      tryAgainBtn: 'Try again',
      continueBtn: 'Continue for now',
      inAppBrowserHeading: 'WhatsApp / Facebook',
      inAppBrowserNote:
        'You opened this app inside WhatsApp, Facebook, or another app. Tap the menu (⋮ or •••) and choose "Open in Chrome" or "Open in Safari" to install it.',
      inAppSteps: [
        'Tap the 3-dot menu (⋮ or •••) in the top or bottom corner.',
        'Choose "Open in Chrome" or "Open in Safari".',
        'Once opened in the browser, tap "Install app" or "Add to Home screen".',
      ],
      androidFallbackNote:
        'If the browser does not show an automatic Install popup, open Chrome menu (⋮) and tap "Install app" or "Add to Home screen".',
    },

    pin: {
      enterSubtitle: 'Enter your 4-digit PIN to unlock',
      wrongPin: 'Incorrect PIN — please try again',
      backspaceLabel: 'Backspace',
    },

    dashboard: {
      restoreFromGoogleBtn: 'Sign in with Google to sync & restore',
      checkingDrive: 'Checking Google Drive...',
      lastBackupLabel: 'Last synced:',
      connectedAsLabel: 'Google Account:',
      backupNow: 'Sync Now',
      backupRunning: 'Syncing...',
      savingBackup: 'Syncing...',
      syncStatusOffline: 'Offline — connect to internet to sync',
      syncStatusSynced: 'Synced',
      noBackupYetTitle: 'Not synced with Google Drive yet',
      daysSinceBackupTitle: (days) => `It has been ${days} days since your last sync`,
      backupWarningBody:
        'Sync now so your business records stay safe and up to date across your devices.',
      entriesReminderTitle: (count) =>
        `${count} new changes recorded since your last sync`,
      entriesReminderBody: 'Tap Sync Now to merge and save your latest entries to Google Drive.',
      searchCustomersLabel: 'Search customers...',
      addNewCustomer: 'Add Customer',
      viewCustomersBtn: 'View All Customers',
      kpiOutstanding: 'Total Receivable',
      customersWithBalance: (count) => `${count} with balance`,
      kpiMonthCollection: 'This Month Collection',
      paymentsCount: (count) => `${count} payments`,
      kpiDueToday: 'Due Today',
      dueTodayCount: (count) => `${count} customers today`,
      kpiOverdue: 'Overdue',
      overdueCount: (count) => `${count} overdue`,
      emptyTitle: 'Welcome! Your ledger is ready',
      emptyBody: 'Start tracking your installment business by tapping "+ Add Customer" below.',
      emptyAddCustomerBtn: '+ Add Customer',
      todayDueHeading: (count) => `Due Today (${count})`,
      noDueToday: 'No customers are due today.',
      monthlyPlanLine: (monthly, total) => `Monthly ${monthly} · Balance ${total}`,
      gotBtn: 'I GOT',
      reminderBtn: 'Reminder',
      overdueHeading: (count) => `Overdue Customers (${count})`,
      noOverdue: 'Great! No customers are overdue.',
      daysLateLine: (days, dateStr) => `${days} days late · Due ${dateStr}`,
      overdueMissedLine: (days, missed, dateStr) =>
        `Overdue by ${days} ${days === 1 ? 'day' : 'days'} · ${missed} missed · Due ${dateStr}`,
      billCalculatorBtn: 'Bill & Qist Calculator',
      suppliersBtn: 'Suppliers & Purchases',
      financialOverviewHeading: 'Monthly Profit & Financial Summary',
      selectedMonthLabel: 'Month:',
      kpiMonthlyProfit: 'Monthly Profit',
      kpiProfitExplain: 'Profit earned on money collected',
      kpiSalesExplain: 'Total of sales made this month',
      salesWithoutCostNote: (count) =>
        `${count} ${count === 1 ? 'sale' : 'sales'} excluded (cost not entered)`,
      costNotEnteredForSales: (count) =>
        `Cost not entered for ${count} ${count === 1 ? 'sale' : 'sales'}`,
      noCostSalesYet: 'Cost not entered for sales this month',
      kpiMarkupProfitSub: (markup) => `Collected profit: ${markup}`,
      kpiNetMarginSub: 'Sales minus purchases (Net)',
      kpiMonthSales: 'Monthly Sales',
      kpiAllTimeSalesSub: (amt) => `All-time sales: ${amt}`,
      kpiMonthPurchases: 'Monthly Purchases',
      kpiAllTimePurchasesSub: (amt) => `All-time purchases: ${amt}`,
      kpiTotalPayables: 'Total Payables (Suppliers)',
      suppliersWithBalance: (count) => `${count} suppliers payable`,
      kpiMonthlyDue: 'Monthly Due / Overdue',
      periodThisMonth: 'This month',
      periodAllTime: 'All time',
      totalProfitBeforeExpensesLabel: 'Total Profit (before expenses)',
      totalSalesPeriodLabel: 'Total Sales',
      totalPurchasesPeriodLabel: 'Total Purchases',
      salesWithoutCostAmountLine: (amount) =>
        `Sales without cost: ${amount} (not in profit)`,
      expectedProfitCardSub: 'If remaining stock sells at sale price',
      noCostSalesPeriod: 'No sales with cost price in this period',
    },

    customers: {
      title: 'Customers',
      totalReceivableLabel: 'Total Receivable (All Customers)',
      exportListPdfBtn: 'Export PDF',
      exportingPdf: 'Preparing...',
      addNewBtn: 'Add Customer',
      searchPlaceholder: 'Search name, phone, area, or guarantor...',
      clearSearchLabel: 'Clear search',
      foundCount: (shown, total) => `${shown} of ${total}`,
      filterAll: 'All',
      filterOwing: 'With Balance',
      filterOverdue: 'Overdue',
      sortLabel: 'Sort:',
      sortRecent: 'Recent activity',
      sortName: 'Name A–Z',
      sortHighest: 'Highest balance',
      emptyNone: 'No customers yet. Tap the button below to add your first customer.',
      emptyNoMatch: 'No customer found',
      addFromSearchBtn: (q) => `Add "${q}" as a new customer`,
      settledLabel: 'Settled',
      creditLabel: 'Credit',
      lastActivityPrefix: 'Last:',
      noActivityYet: 'No entries yet',
      overdueTag: (days) => `${days}d late`,
      overdueMissedTag: (days, missed) => `Overdue ${days}d · ${missed} missed`,
      dueTodayTag: 'Due today',
      monthlyShort: (amt) => `${amt}/mo`,
      nextDueShort: (date) => `Due ${date}`,
      calculatorShortcutBtn: 'Calculator',
      modalAddTitle: 'Add New Customer',
      modalEditTitle: 'Edit Customer',
      nameLabel: 'Customer Name',
      namePlaceholder: 'e.g., Muhammad Aslam',
      phoneLabel: 'Phone / WhatsApp (optional)',
      phonePlaceholder: '0300-1234567',
      cnicLabel: 'CNIC Number (optional)',
      cnicPlaceholder: '35202-1234567-1',
      addressLabel: 'Address / Area / Note (optional)',
      addressPlaceholder: 'Street, Area, City',
      guarantorNameLabel: 'Guarantor Name (optional)',
      guarantorNamePlaceholder: 'Guarantor full name',
      guarantorPhoneLabel: 'Guarantor Phone (optional)',
      guarantorPhonePlaceholder: '0301-7654321',
      errNameRequired: 'Customer name is required.',
      pickFromContactsBtn: 'Pick from Phone Contacts',
      pdfListTitle: 'Customer Balances List',
      pdfColCustomer: 'Customer',
      pdfColPhone: 'Phone',
      pdfColNextDue: 'Next Due',
      pdfColBalance: 'Balance',
      duplicateWarningMessage: (name) => `A customer with this name ("${name}") already exists. Open it?`,
      duplicateOpenBtn: 'Open',
      duplicateAddAnywayBtn: 'Add anyway',
    },

    ledger: {
      totalBalanceLabel: 'Total Balance (You will get)',
      advanceBalanceLabel: 'Advance / You will give',
      creditBalanceLabel: 'Customer Credit (Advance)',
      settledBadge: 'Settled',
      creditBadge: 'Credit',
      advanceBadge: 'Advance',
      youWillGet: 'You will get',
      youWillGive: 'You will give',
      advanceNoReminderNeeded: 'Customer has advance credit — no payment reminder needed',
      settledNoReminderNeeded: 'Account is settled — no payment reminder needed',
      reportPdfBtn: 'Report (PDF)',
      importPdfBtn: 'Import PDF',
      shareImageBtn: 'Share Image',
      preparingImage: 'Preparing...',
      reminderBtn: 'Reminder',
      callBtn: 'Call',
      smsBtn: 'SMS',
      changeDueDateBtn: 'Change due date',
      editBillBtn: 'Edit bill',
      editPlanLink: 'Edit',
      setDueDateBtn: 'Set Due Date',
      monthlyPlanLabel: 'Monthly Installment',
      nextDueDateLabel: 'Next Due Date',
      udhaarDueDateLabel: 'Udhaar due date',
      noPlanSet: 'Not set',
      combinedPlanEven: (total, months, monthly) =>
        `Total balance ${total} | ${months} months (${months} × ${monthly})`,
      combinedPlanWithLast: (total, months, monthly, last) =>
        `Total balance ${total} | ${months} months at ${monthly} | last installment ${last}`,
      combinedPlanSingle: (total, amount) =>
        `Total balance ${total} | 1 installment of ${amount}`,
      activePlansHeading: (count) => `Active Installment Plans (${count})`,
      savedPlanLabel: 'Saved Plan',
      planRemainingLabel: 'Remaining',
      planMonthsLeft: (months) => (months === 1 ? '1 month left' : `${months} months left`),
      unplannedDebtLabel: 'Unplanned balance',
      planModalTitle: 'Installment Plan & Due Date',
      udhaarDueDateModalTitle: 'Payment due date',
      planSelectLabel: 'Select Plan',
      planMonthlyInputLabel: 'Monthly Installment (PKR)',
      planDueDateInputLabel: 'Unpaid installments start from',
      udhaarDueDateInputLabel: 'Payment due date',
      planClearDueDate: 'Clear due date',
      overdueSinceLine: (amount, date) => `Overdue: ${amount}, since ${date}`,
      dueTodayAmountLine: (amount) => `Due today: ${amount}`,
      entriesHeading: (count) => `Ledger Entries (${count})`,
      noEntries: 'No entries yet. Tap "I GAVE" or "I GOT" below.',
      entryGaveInstallment: 'I Gave (Installments)',
      entryGaveCash: 'Cash Sale (Balance unchanged)',
      entryGaveUdhaar: 'I Gave (Udhaar)',
      udhaarLabel: 'Udhaar',
      udhaarSingleLabel: 'One-time payment',
      udhaarDueLabel: 'Due',
      entryGot: 'I Got',
      entryAdvance: 'Advance Received',
      runningBalanceLabel: 'Bal',
      iGaveBtn: 'I GAVE',
      iGotBtn: 'I GOT',
      colDate: 'Date',
      colDetail: 'Detail',
      colGave: 'I Gave',
      colGot: 'I Got',
      colBalance: 'Balance',
      totalDueNowLabel: 'Total balance',
      phonePrefix: 'Phone:',
      cnicPrefix: 'CNIC:',
      addressPrefix: 'Area:',
      guarantorPrefix: 'Guarantor:',
      deleteCustomerLabel: 'Delete Customer',
      deleteTitle: 'Delete Customer Ledger?',
      deleteMessage: (name) =>
        `Are you sure you want to permanently delete "${name}" and all their ledger entries? This cannot be undone.`,
      deleteConfirmBtn: 'Yes, Delete',
      deleteEntryTitle: 'Delete This Entry?',
      deleteEntryMessage: 'Delete this entry? The balance will be recalculated.',
      editEntryTitle: 'Edit Entry',
      editEntryAmountLabel: 'Amount (PKR)',
      editEntryNoteLabel: 'Item / Note (optional)',
      editEntryDateLabel: 'Date',
      editEntryConfirmTitle: 'Save Changes to Entry?',
      editEntryConfirmMessage: (amount, date) =>
        `Update this entry to ${amount} on ${date}? The balance and installment plan will be recalculated.`,
      editEntryConfirmBtn: 'Yes, Save Changes',
      editEntryErrAmount: 'Please enter an amount greater than 0.',
      noPhoneForCall: 'Add a phone number for this customer first to place a call.',
      receiptAction: 'Receipt / Bill',
      feedbackShared: 'Statement image ready to share',
      feedbackDownloaded: 'Statement image downloaded',
      printSubtitle: 'Customer Ledger Statement',
      datePrefix: 'Date:',
      costNotEnteredBadge: 'Cost not entered',
      importedBadge: 'Imported',
      installmentsTag: 'Installments',
      khataSettledLine: 'Khata settled',
      totalGaveLabel: 'Total Gave',
      totalGotLabel: 'Total Got',
      cashSalesNote: (amount) => `Cash sales: ${amount}`,
      noDueDateSet: 'No due date set',
      overdueDetail: (days, missed) =>
        `Overdue by ${days} ${days === 1 ? 'day' : 'days'} · ${missed} missed ${
          missed === 1 ? 'installment' : 'installments'
        }`,
    },

    gaveSheet: {
      title: 'I GAVE (Goods / Sale)',
      amountLabel: 'Amount (PKR)',
      amountPlaceholder: 'e.g., 10,000',
      noteLabel: 'Item / Note (optional)',
      notePlaceholder: 'e.g., 3 Lawn Suits, Sewing Machine',
      entryDatePrefix: 'Date:',
      modeCash: 'Cash',
      modeCashDesc: 'Balance unchanged, saved in history',
      modeUdhaar: 'Udhaar',
      modeUdhaarDesc: 'Pay later in one payment, adds to balance',
      modeInstallments: 'Installments',
      modeInstallmentsDesc: 'Adds remaining to customer balance',
      udhaarPromiseDateLabel: 'Promise date (optional)',
      udhaarNoPromiseDate: 'No promise date',
      udhaarSetDateLink: 'Set date',
      udhaarClearDateLink: 'Clear date',
      udhaarSummaryWithDate: (amount, date) => `Udhaar ${amount} — due on ${date}`,
      udhaarSummaryNoDate: (amount) => `Udhaar ${amount} — added as unplanned balance`,
      advanceLabel: 'Advance (optional)',
      advancePlaceholder: '0',
      monthlyLabel: 'Monthly Installment (PKR)',
      monthlyPlaceholder: 'e.g., 500',
      liveSummaryEven: (remaining, months, regAmt) =>
        `Remaining ${remaining} | ${months} × ${regAmt}`,
      liveSummaryMulti: (remaining, months, regCount, regAmt, lastAmt) =>
        `Remaining ${remaining} | ${months} months | ${regCount} × ${regAmt} + last ${lastAmt}`,
      liveSummarySingle: (remaining, amount) =>
        `Remaining ${remaining} | 1 × ${amount}`,
      liveSummaryPaidFull: 'Advance covers full amount — remaining balance is 0',
      longPlanWarning: (months, years, remMonths) =>
        remMonths > 0
          ? `This takes ${months} months (${years} ${years === 1 ? 'year' : 'years'} ${remMonths} ${remMonths === 1 ? 'month' : 'months'}). Please check the amount and installment.`
          : `This takes ${months} months (${years} ${years === 1 ? 'year' : 'years'}). Please check the amount and installment.`,
      previousBalanceNotice: (prev, added, total) =>
        `Previous balance ${prev} + New ${added} = Total due now ${total}`,
      firstDueDatePrefix: 'First due date:',
      changeDateLink: 'Change date',
      hideDateLink: 'Done',
      saveCashBtn: 'Save Cash Entry',
      saveUdhaarBtn: 'Save Udhaar',
      saveInstallmentBtn: 'Save Installment Sale',
      editHeaderTitle: (amount, name) => `Edit Bill · Rs. ${amount} · ${name}`,
      saveChangesBtn: 'Save Changes',
      saleTypeLockedHint: 'Sale type cannot be changed when editing',
      errAmountRequired: 'Please enter an amount greater than 0.',
      errAdvanceTooHigh: 'Advance cannot exceed the total amount.',
      errMonthlyRequired: 'Please enter the monthly installment amount.',
      costPriceLabel: 'Cost / Purchase Price (for profit tracking, optional)',
      costPricePlaceholder: 'e.g., 7,500',
      profitPreview: (profit) => `Estimated Profit / Markup: ${profit}`,
      headerLiveTitle: (amount, name) => `You Gave Rs. ${amount} to ${name}`,
      addNotePrompt: 'Add item / note (e.g., 3 Lawn Suits)',
      clearAmountAria: 'Clear amount',
      moreDetailsLabel: 'More details',
      noteRowLabel: 'Note',
      dateRowLabel: 'Date',
    },

    gotSheet: {
      title: 'I GOT (Payment Received)',
      currentBalanceLabel: 'Current balance:',
      amountLabel: 'Amount Received (PKR)',
      amountPlaceholder: 'e.g., 2,000',
      quickMonthlyBtn: (amt) => `Monthly (${amt})`,
      quickFullBtn: (amt) => `Full Balance (${amt})`,
      noteLabel: 'Note (optional)',
      notePlaceholder: 'e.g., Monthly installment paid',
      methodLabel: 'Payment Method',
      dateLabel: 'Date:',
      changeDateLink: 'Change date',
      nextDueAdvanceHint: (newDate) => `Next due date will move to ${newDate}`,
      balanceAfterLabel: 'Total due after payment:',
      creditAfterLabel: 'Customer credit after payment:',
      overpayTitle: 'More Than Balance',
      overpayMessage: (creditAmt) =>
        `More than the balance. Save anyway? The customer will have a credit of ${creditAmt}.`,
      overpayConfirmBtn: 'Save Anyway',
      saveBtn: 'Save Payment',
      errAmountRequired: 'Please enter an amount greater than 0.',
      headerLiveTitle: (amount, name) => `You Got Rs. ${amount} From ${name}`,
      addNotePrompt: 'Add note (optional)',
    },

    billModal: {
      titleSale: 'Sale Bill',
      titlePayment: 'Payment Receipt',
      savedSuccess: 'Entry saved successfully',
      doneBtn: 'Done',
      itemsLabel: 'Items',
      itemNoteLabel: 'Item / Note',
      previousBalance: 'Previous balance',
      thisSale: 'This sale',
      paymentReceived: 'Payment received',
      totalDueNow: 'Total balance',
      customerCredit: 'Advance / You will give',
      monthlyInstallmentLabel: 'Monthly installment',
      remainingMonthsLabel: 'Remaining months',
      remainingMonthsCount: (months) =>
        `${months} ${months === 1 ? 'month' : 'months'}`,
      remainingMonthsBreakdown: (regCount, monthly, totalMonths, lastDifferent) =>
        lastDifferent
          ? `${monthly} x ${regCount} + ${lastDifferent}`
          : `${monthly} x ${totalMonths}`,
      remainingMonthsValue: (months, monthly, lastDifferent) =>
        lastDifferent
          ? `${months} months (${monthly} x ${Math.max(1, months - 1)} + ${lastDifferent})`
          : `${months} months (${monthly} x ${months})`,
      nextDueDateLabel: 'Next due date',
      cashSaleNoBalanceChange: 'Cash sale — customer balance unchanged',
      receiptLangLabel: 'Receipt & WhatsApp language:',
      shareImageBtn: 'Share Image',
      shareImageShort: 'Image',
      sharePdfShort: 'PDF',
      downloadImageBtn: 'Save Image',
      sendWhatsAppBtn: 'Send on WhatsApp',
      sendWhatsAppShort: 'WhatsApp',
      preparingReceipt: 'Generating receipt...',
      feedbackShared: 'Receipt ready to share',
      feedbackDownloaded: 'Receipt image saved',
      paperSizeLabel: 'Paper / Printer Size:',
      paperA4: 'Standard A4',
      paper80mm: '80mm Thermal',
      paper58mm: '58mm Thermal',
      printPdfBtn: 'Print / Save PDF',
      printPdfShort: 'Print / PDF',
      invoiceBadgeSale: 'SALE INVOICE',
      invoiceBadgePayment: 'PAYMENT RECEIPT',
      colItem: 'Item',
      colQtyRate: 'Qty × Rate',
      colTotal: 'Total',
      thermalPrinterTitle: 'Thermal Printer Connection',
      connectBluetoothBtn: 'Connect Bluetooth Printer',
      connectUsbBtn: 'USB / Serial Printer',
      disconnectPrinterBtn: 'Disconnect',
      printThermalBtn: 'Print on Thermal Printer',
      printingThermalBtn: 'Printing...',
      printerConnectedStatus: (name) => `Connected: ${name}`,
      printerUnsupportedFallback:
        'Direct Bluetooth/USB thermal printer connection is not supported in this browser. Select 58mm or 80mm above and use "Print / Save PDF" or "Share Image".',
      printerNoWritableService:
        'No printable thermal service found on this device. Please use "Print / Save PDF" instead.',
      printerConnectFailed: 'Could not connect to printer. Make sure it is turned on and try again.',
      printerPrintSuccess: 'Sent to thermal printer',
      printerPrintFailed: 'Thermal print failed. Please use "Print / Save PDF" or "Share Image".',
      printFallbackToImage: 'System print is unavailable here — exporting receipt image instead',
    },

    itemsSheet: {
      rowLabel: 'Add Items',
      rowEmptyHint: 'Optional',
      rowSummary: (count, total) =>
        `${count} ${count === 1 ? 'item' : 'items'} · ${total}`,
      moreItemsSuffix: (extra) => `+${extra} more`,
      title: 'Add Items',
      itemNameLabel: 'Item name',
      itemNamePlaceholder: 'e.g., Lawn Suit',
      qtyLabel: 'Qty',
      unitPriceLabel: 'Price / unit',
      lineTotalLabel: 'Total',
      addAnotherBtn: 'Add another item',
      useTotalBtn: (total) => `Use total as amount (${total})`,
      saveItemsBtn: 'Done',
      grandTotalLabel: 'Items total',
      removeItemAria: 'Remove item',
      errEmptyItems: 'Enter at least one item with quantity and price.',
      mismatchTitle: 'Amount differs from items total',
      mismatchInline: (entered, itemsTotal) =>
        `Note: Entered amount (${entered}) differs from items total (${itemsTotal}).`,
      mismatchBody: (entered, itemsTotal) =>
        `You entered ${entered}, but the items total is ${itemsTotal}. Do you want to save it anyway?`,
      useItemsTotalBtn: (itemsTotal) => `Use items total (${itemsTotal})`,
      saveAnywayBtn: 'Save anyway',
      pickFromStockBtn: 'Stock',
      stockPickerTitle: 'Pick item from stock',
      stockSearchPlaceholder: 'Search name, company, size or category...',
      noStockMatches: 'No matching stock items found.',
      availableLabel: (qty, unit) => `Available: ${qty}${unit ? ` ${unit}` : ''}`,
      overStockWarning: (available, shortBy, unit) =>
        `Only ${available}${unit ? ` ${unit}` : ''} available (short by ${shortBy}). You can still save.`,
      unlinkStockAria: 'Unlink stock item',
      updatePurchasePriceLabel: "Update item's purchase price",
      newItemBtn: '+ New item',
      newItemTitle: 'New stock item',
      newItemNameRequired: 'Enter item name',
      newItemSizeOptional: 'Size / pack (optional)',
      newItemSalePriceOptional: 'Sale price (optional)',
      newItemDuplicatePrompt: (name, size) =>
        `"${name}${size ? ` (${size})` : ''}" already exists in this business.`,
      useExistingItemBtn: 'Use existing',
      notAddedToStock: 'Not added to stock',
      salePricePerUnitLabel: 'Sale price / unit (optional)',
      salePriceBelowPurchaseWarning: 'Sale price is below purchase price',
    },

    entryDetails: {
      title: 'Entry Details',
      typeLabel: 'Type',
      dateTimeLabel: 'Date & time',
      amountLabel: 'Amount',
      advanceLabel: 'Advance',
      monthlyLabel: 'Monthly installment',
      itemsLabel: 'Items',
      noteLabel: 'Note',
      costPriceLabel: 'Cost price',
      methodLabel: 'Payment method',
      receiptNoLabel: 'Receipt No',
      balanceAfterLabel: 'Balance after this entry',
      receiptBtn: 'Receipt / Bill',
      editBtn: 'Edit',
      editBillBtn: 'Edit bill',
      deleteBtn: 'Delete',
      typeCashSale: 'Cash Sale',
      typeUdhaarSale: 'Udhaar',
      typeInstallmentSale: 'Installment Sale',
      typePayment: 'Payment Received',
      typeAdvance: 'Advance Payment',
      typePurchase: 'Purchase',
      typeSupplierPayment: 'Payment to Supplier',
    },

    privacy: {
      cardTitle: 'Privacy',
      cardDesc: 'How your data stays safe — no server, no ads, completely private.',
      openBtn: 'View Privacy',
      pageTitle: 'Privacy',
      intro: 'Qist Khata is built to keep your business records completely private.',
      points: [
        {
          title: 'Your data stays on your phone',
          body: 'All your businesses, customers, suppliers, and ledger entries are stored locally on your device.',
        },
        {
          title: 'Backups go only to your own Google Drive',
          body: 'When you back up, your data goes only to your personal Google Drive hidden app folder (drive.appdata).',
        },
        {
          title: 'There is no server',
          body: 'This app does not have any backend server that collects, syncs, or stores your records.',
        },
        {
          title: 'There are no ads',
          body: 'There are no advertisements and no ad trackers in this app.',
        },
        {
          title: 'The developer cannot see your data',
          body: 'Neither the developer nor anyone else can view or access your ledger data or backups.',
        },
      ],
    },

    reports: {
      title: 'Business Reports',
      subtitle: 'Monthly collection, business summary, and overdue customers',
      monthLabel: 'Month:',
      yearLabel: 'Year:',
      monthlyCollectionTitle: (monthLabel) => `Monthly Collection (${monthLabel})`,
      collectedLabel: 'Collected',
      expectedMonthLabel: 'Expected Monthly',
      collectionRateLabel: 'Collection Rate',
      methodsHeading: 'By Payment Method',
      businessSummaryTitle: 'Business Summary',
      totalGaveInstallmentsLabel: 'Total Installment Sales (I Gave)',
      totalGaveCashLabel: 'Total Cash Sales',
      totalCollectedAllTimeLabel: 'Total Collected (All Time)',
      totalReceivableLabel: 'Current Total Receivable',
      sixMonthsTitle: 'Last 6 Months Collection',
      defaultersHeading: (count) => `Overdue Customers (${count})`,
      noDefaulters: 'No overdue customers right now.',
      defaulterMeta: (daysLate, dueDate) => `${daysLate} days late · Due ${dueDate}`,
      defaulterMissedMeta: (daysLate, missed, dueDate) =>
        `Overdue by ${daysLate} ${daysLate === 1 ? 'day' : 'days'} · ${missed} missed · Due ${dueDate}`,
      monthlyPrefix: 'Monthly:',
      exportPdfBtn: 'Export PDF',
      shareImageBtn: 'Share Image',
      shareWhatsAppBtn: 'WhatsApp Summary',
      monthlyProfitTitle: 'Monthly Profit & Sales vs Purchases',
      monthlyProfitLabel: 'Monthly Profit',
      kpiProfitExplain: 'Profit earned on money collected',
      kpiSalesExplain: 'Total of sales made this month',
      salesWithoutCostExcluded: (count) =>
        `${count} ${count === 1 ? 'sale' : 'sales'} excluded from profit (cost not entered)`,
      costNotEnteredForSales: (count) =>
        `Cost not entered for ${count} ${count === 1 ? 'sale' : 'sales'}`,
      noCostSalesYet: 'Cost not entered for sales this month',
      saleMarkupProfitLabel: 'Profit Earned on Collected Money',
      netSalesMinusPurchasesLabel: 'Sales minus purchases (not profit)',
      monthSalesLabel: 'Sales This Month',
      monthPurchasesLabel: 'Purchases This Month',
      monthSupplierPaidLabel: 'Paid to Suppliers (Month)',
      totalSalesAllTimeLabel: 'Total Sales (All Time)',
      totalPurchasesAllTimeLabel: 'Total Purchases (All Time)',
      totalPayableLabel: 'Total Payable (Suppliers)',
      monthlyDueOverdueLabel: 'Monthly Due / Overdue',
      suppliersPayableHeading: (count) => `Suppliers Payable (${count})`,
      noSuppliersPayable: 'No pending balance owed to suppliers.',
      printMonthlyTitle: (monthLabel) => `Monthly Financial Report — ${monthLabel}`,
      profitNoteMarkup:
        'Profit earned on money collected from sales with a cost price entered; sales without cost are excluded.',
      profitNoteFallback:
        'Sales without a cost price entered are excluded from profit calculations.',
      feedbackShared: 'Monthly report image ready to share',
      feedbackDownloaded: 'Monthly report image saved',
      periodThisMonth: 'This month',
      periodAllTime: 'All time',
      totalProfitBeforeExpensesLabel: 'Total Profit (before expenses)',
      totalSalesPeriodLabel: 'Total Sales',
      totalPurchasesPeriodLabel: 'Total Purchases',
      salesWithoutCostAmountLine: (amount) =>
        `Sales without cost: ${amount} (not in profit)`,
      noCostSalesPeriod: 'No sales with cost price in this period',
    },

    stock: {
      title: 'Stock / Inventory',
      totalItems: (n) => `Total Items (${n})`,
      totalStockValue: 'Total Stock Value',
      tabAll: 'All Items',
      tabLowStock: 'Low Stock',
      tabLowStockCount: (n) => `Low Stock (${n})`,
      searchPlaceholder: 'Search by item name, company, or category...',
      addItemBtn: 'Add Item',
      editItemTitle: 'Edit Item',
      addItemTitle: 'Add New Item',
      nameLabel: 'Item Name *',
      namePlaceholder: 'e.g. Cotton Suit, Shampoo, Rice',
      errNameRequired: 'Please enter item name.',
      moreDetails: 'More details (Company, Category, Size)',
      lessDetails: 'Less details',
      companyLabel: 'Company / Brand',
      companyPlaceholder: 'e.g. Gul Ahmed, Unilever',
      categoryLabel: 'Category',
      categoryPlaceholder: 'Select category or type new',
      unitLabel: 'Unit',
      customUnitLabel: 'Custom Unit',
      customUnitPlaceholder: 'e.g. Meter, Piece',
      sizeLabel: 'Size / Pack',
      sizePlaceholder: 'e.g. XL, 1 Kg, 500ml',
      openingQtyLabel: 'Current / Opening Quantity',
      purchasePriceLabel: 'Purchase Price',
      salePriceLabel: 'Sale Price',
      lowStockLimitLabel: 'Low Stock Alert Limit',
      lowStockLimitHint: 'Alert at or below this (default: 5)',
      soldQtyHint: (sold) => `Sold in bills: ${sold}`,
      purchasedQtyHint: (purchased) => `Purchased: ${purchased}`,
      duplicateWarning: 'Notice: An item with this exact name, company, and size already exists!',
      deleteItemConfirmTitle: 'Delete Item?',
      deleteItemConfirmMessage: (name) => `Are you sure you want to remove "${name}" from stock?`,
      itemSavedToast: 'Item saved successfully',
      itemDeletedToast: 'Item deleted from stock',
      emptyStockTitle: 'No items in stock',
      emptyStockBody: 'Keep track of your inventory, costs, selling prices, and quantities by adding your first item.',
      emptyLowStockTitle: 'No low stock items',
      emptyLowStockBody: 'All inventory items are currently above their alert thresholds.',
      noSearchResults: (q) => `No stock items match "${q}"`,
      itemsCount: (n) => `${n} items`,
      statusNormal: 'Normal',
      statusLow: 'Low Stock',
      statusOut: 'Out of Stock',
      expectedProfitBoxTitle: 'Expected profit if remaining stock sells at sale price',
      expectedProfitLabel: 'Expected profit',
      expectedLossLabel: 'Expected loss',
      stockValueAtSalePriceLabel: 'Stock value at sale price',
      expectedProfitSeparateNote: 'Separate estimate — never added to actual profit.',
      skippedMissingPriceNote: (count) =>
        `${count} ${count === 1 ? 'item' : 'items'} skipped (missing purchase or sale price)`,
      lossBadgeLabel: 'Loss',
      lossPerItemNote: (amount) => `Expected loss: ${amount}`,
      lossItemsCountNote: (count) =>
        `${count} ${count === 1 ? 'item priced' : 'items priced'} below purchase price (included as loss)`,
      noExpectedProfitItems: 'Enter both purchase and sale prices on stocked items to see expected profit.',
      units: {
        pcs: 'Pieces (pcs)',
        suit: 'Suit',
        meter: 'Meter (m)',
        than: 'Than',
        yards: 'Yards (yd)',
        kg: 'Kilogram (kg)',
        gm: 'Gram (gm)',
        ltr: 'Litre (ltr)',
        btl: 'Bottles (btl)',
        pkt: 'Packet (pkt)',
        box: 'Box',
        dzn: 'Dozen (dzn)',
        bdl: 'Bundle (bdl)',
        bags: 'Bags',
        ctn: 'Carton (ctn)',
        roll: 'Roll',
        lbs: 'Pound (lbs)',
      },
    },

    suppliers: {
      title: 'Suppliers & Purchases',
      totalPayableLabel: 'Total Payable (All Suppliers)',
      totalPurchasesAllTimeLabel: 'Total Purchases (All Time)',
      totalPurchasesMonthLabel: 'Purchases This Month',
      exportListPdfBtn: 'Export PDF',
      addNewBtn: 'Add Supplier',
      searchPlaceholder: 'Search supplier name, phone, or market...',
      filterAll: 'All',
      filterPayable: 'With Payable',
      emptyNone: 'No suppliers added yet. Add your first supplier to track stock purchases and payments.',
      emptyNoMatch: 'No matching suppliers found',
      addFromSearchBtn: (q) => `Add "${q}" as a new supplier`,
      settledLabel: 'Settled',
      advanceLabel: 'Advance Credit',
      youWillPay: 'Payable',
      supplierAdvanceBadge: 'Advance',
      modalAddTitle: 'Add New Supplier',
      modalEditTitle: 'Edit Supplier Details',
      nameLabel: 'Supplier / Wholesaler Name',
      namePlaceholder: 'e.g., Faisalabad Cloth Wholesale',
      phoneLabel: 'Phone / WhatsApp (optional)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'Market / Address (optional)',
      addressPlaceholder: 'e.g., Azam Cloth Market, Lahore',
      notesLabel: 'Notes (optional)',
      notesPlaceholder: 'e.g., Lawn & Khaddar wholesale suits',
      errNameRequired: 'Please enter the supplier name.',
      totalPayableHeaderLabel: 'Total Payable (You Owe)',
      totalPurchasedLabel: 'Total Purchased',
      totalPaidLabel: 'Total Paid',
      recordPurchaseBtn: 'Record Purchase',
      paySupplierBtn: 'Pay Supplier',
      purchaseSheetTitle: 'Record Stock Purchase',
      paymentSheetTitle: 'Record Supplier Payment',
      amountLabel: 'Amount (PKR)',
      amountPlaceholder: 'e.g., 50,000',
      notePurchaseLabel: 'Stock / Bill Details (optional)',
      notePurchasePlaceholder: 'e.g., 40 Lawn Suits Bundle, Invoice #102',
      notePaymentLabel: 'Note / Reference (optional)',
      notePaymentPlaceholder: 'e.g., Bank transfer / Cash paid',
      methodLabel: 'Payment Method',
      dateLabel: 'Date',
      savePurchaseBtn: 'Save Purchase',
      savePaymentBtn: 'Save Payment',
      errAmountRequired: 'Please enter an amount greater than 0.',
      entryPurchase: 'Stock Purchase',
      entryPayment: 'Payment to Supplier',
      colDate: 'Date',
      colDetail: 'Detail',
      colPurchase: 'Purchase',
      colPaid: 'Paid',
      colBalance: 'Payable',
      entriesHeading: (count) => `Supplier Ledger Entries (${count})`,
      noEntries: 'No entries yet. Tap "Record Purchase" or "Pay Supplier" below.',
      deleteSupplierLabel: 'Delete Supplier',
      deleteTitle: 'Delete Supplier Ledger?',
      deleteMessage: (name) =>
        `Are you sure you want to permanently delete "${name}" and all purchase/payment entries? This cannot be undone.`,
      deleteConfirmBtn: 'Yes, Delete',
      deleteEntryTitle: 'Delete This Entry?',
      deleteEntryMessage: 'Delete this entry? The balance will be recalculated.',
      editEntryTitle: 'Edit Entry',
      whatsappSummaryBtn: 'WhatsApp Summary',
      printSubtitle: 'Supplier Ledger Statement',
      pdfListTitle: 'Suppliers Payable List',
      pdfColSupplier: 'Supplier',
      pdfColPhone: 'Phone',
      pdfColPurchased: 'Total Purchased',
      pdfColPayable: 'Payable Balance',
      totalPayableNowLabel: 'Total Payable Now',
      purchaseHeaderLiveTitle: (amount, name) => `Purchase Rs. ${amount} from ${name}`,
      paymentHeaderLiveTitle: (amount, name) => `You Paid Rs. ${amount} to ${name}`,
      addNotePrompt: 'Add bill / item note (optional)',
    },

    calculator: {
      title: 'Bill & Installment Calculator',
      subtitle: 'Calculate advance, markup/profit, monthly installment, and full schedule on one screen',
      customerLabel: 'Select Customer (optional, to save directly to ledger)',
      noCustomerOption: 'Quick Calculator Only (No Customer)',
      itemNoteLabel: 'Item / Bill Description',
      itemNotePlaceholder: 'e.g., 5 Lawn Suits + Sewing Machine',
      itemAmountLabel: 'Base / Cash Price (PKR)',
      itemAmountPlaceholder: 'e.g., 30,000',
      downPaymentLabel: 'Down Payment / Advance (PKR)',
      downPaymentPlaceholder: 'e.g., 6,000',
      markupModeLabel: 'Markup / Profit Method',
      modeFixedPkr: 'Fixed PKR',
      modePercent: 'Percent (%)',
      modeTotalFinanced: 'Total Bill',
      markupPkrLabel: 'Markup / Profit (PKR)',
      markupPercentLabel: 'Markup Percent (%)',
      totalFinancedLabel: 'Total Installment Bill (Incl. Advance)',
      monthsLabel: 'Number of Monthly Installments',
      monthsPlaceholder: 'e.g., 6',
      firstDueDateLabel: 'First Due Date',
      saleDateLabel: 'Sale Date',
      monthlyInstallmentKpi: 'Monthly Installment',
      totalPayableKpi: 'Total Payable Bill',
      totalMarkupKpi: 'Total Markup / Profit',
      financedPrincipalKpi: 'Remaining on Installments',
      remainingAfterAdvanceLabel: 'After down payment',
      scheduleHeading: (months) => `Monthly Installment Schedule (${months} months)`,
      colNo: '#',
      colDueDate: 'Due Date',
      colAmount: 'Amount',
      colRemaining: 'Remaining',
      emptyScheduleHint: 'Enter item amount and number of months to calculate the monthly installment and live schedule.',
      saveToCustomerBtn: 'Save to Customer Ledger',
      selectCustomerToSaveHint: 'Select a customer above to save directly to their ledger.',
      printPdfBtn: 'Print / PDF',
      shareImageBtn: 'Share Image',
      shareWhatsAppBtn: 'Share WhatsApp',
      resetBtn: 'Reset',
      errSelectCustomer: 'Please select a customer to save this sale.',
      errInvalidAmounts: 'Please enter a valid item/bill amount.',
      errAdvanceTooHigh: 'Down payment cannot exceed the total bill.',
      errMonthsRequired: 'Please enter the number of monthly installments.',
      printSubtitle: 'Installment Bill & Payment Schedule',
      feedbackShared: 'Schedule image ready to share',
      feedbackDownloaded: 'Schedule image saved',
      lastInstallmentNote: (lastAmt) => `Last installment: ${lastAmt}`,
      customerBarLabel: 'Customer:',
      customerNone: 'No customer selected',
      selectCustomerBtn: 'Select',
      changeCustomerBtn: 'Change',
      clearCustomerBtn: 'Clear',
      selectCustomerModalTitle: 'Select Customer',
      searchCustomerPlaceholder: 'Search name or phone...',
      monthlyInstallmentBig: 'Monthly installment',
      totalBillShort: 'Total bill',
      remainingShort: 'Remaining',
      monthsShort: 'Months',
      myProfitShort: 'My profit',
      costPriceRow: 'Cost price of goods',
      profitRow: 'Profit',
      finalPriceRow: 'Final price',
      advanceRow: 'Advance (optional)',
      monthlyRow: 'Monthly installment',
      monthsRow: 'Number of months',
      switchRs: 'Rs.',
      switchPercent: '%',
      switchFinalPrice: 'Final price',
      calcByMonthsLink: 'Calculate by months instead',
      calcByMonthlyLink: 'Enter monthly amount instead',
      breakdownEven: (months, monthly) => `${months} × ${monthly}`,
      breakdownWithLast: (reg, monthly, last) => `${reg} × ${monthly} + last ${last}`,
      paidInFullLabel: 'Paid in full',
      noteCollapsedBtn: 'Note (optional)',
      noteModalTitle: 'Item / Note (optional)',
      notePlaceholder: 'e.g., 3 Lawn Suits',
      sendQuoteWhatsAppBtn: 'WhatsApp Quote',
      saveToLedgerBtn: 'Save to Ledger',
      keyNext: 'Next',
      keyClear: 'C',
      errCostOrTotal: 'Enter cost price or final price first.',
      errMonthlyOrMonths: 'Enter monthly installment.',
      rsPrefix: 'Rs.',
      formulaTotalBill: 'Total = Cost + Profit',
      formulaRemaining: 'Remaining = Total − Advance',
      formulaMonths: 'Months = Remaining ÷ Monthly',
      formulaMonthly: 'Monthly = Remaining ÷ Months',
      formulaMyProfit: 'My profit = Total − Cost',
      hideKeypadBtn: 'Hide keypad',
      showKeypadBtn: 'Show keypad',
    },

    settings: {
      title: 'Settings & Backup',
      subtitle: 'Businesses, Language, Google Drive Backup, Excel (CSV), and PIN Lock',
      sectionBackup: 'Backup',
      sectionSecurity: 'Security',
      sectionApp: 'App',
      sectionDangerZone: 'Danger zone',
      languageTitle: 'Select Language',
      languageDesc:
        'Choose your preferred language. Layout automatically switches to RTL for Urdu and LTR for Roman Urdu and English.',
      urduFontTitle: 'Urdu font',
      urduFontDesc:
        'Choose Nastaliq or Simple font for Urdu script. English letters and numbers always stay in the normal system font.',
      urduFontNastaliq: 'Nastaliq',
      urduFontSimple: 'Simple',
      colorThemeTitle: 'Color theme',
      colorThemeDesc: 'Choose your preferred look. Overdue stays red, due today amber, and received money green in every theme.',
      themeMulticolor: 'Multicolor',
      themeCalmBlue: 'Calm Blue',
      themeSoftGreen: 'Soft Green',
      themeLocalOnlyNote: 'Saved on this device only. It is not synced to Google Drive.',
      driveTitle: 'Google Drive Sync & Backup',
      signOutBtn: 'Disconnect',
      switchAccountBtn: 'Switch Google Account',
      connectedAccountLabel: 'Connected Google Account:',
      notConnectedAccount: 'No Google account connected yet',
      driveDesc:
        'All your businesses and wallet records use two-way merge sync in your personal Google Drive hidden app folder (drive.appdata) so phone and computer stay in sync without losing edits. Legacy backups can also be merged anytime.',
      clientIdMissingNote:
        'Google Drive sync is not available in this version yet. Please use the CSV backup.',
      lastBackupLabel: 'Last synced:',
      entriesSinceLabel: 'Changes since last sync:',
      persistentStorageLabel: 'Persistent Storage:',
      storageGranted: 'Protected (Granted)',
      storageStandard: 'Standard',
      storageUnsupported: 'Managed by browser',
      iosStorageWarningTitle: 'iPhone Browser Storage Warning',
      iosStorageWarningBody:
        'This app is currently open in a Safari browser tab (not installed to Home Screen). iOS can automatically clear browser storage after inactivity. Add it to your Home Screen and sync often.',
      iosStandaloneDriveNote:
        'In iPhone Home Screen mode, Google Sign-In uses a full-page redirect and returns automatically. If sign-in does not work, use Excel (CSV) backup below.',
      exportCsvShareHint:
        'Export downloads a CSV file to your device. "Share CSV" (phones only) shares the file.',
      backupNowBtn: 'Sync Now',
      restoreDriveBtn: 'Merge / Import from Drive',
      syncStatusLabel: 'Sync status:',
      syncStatusReady: 'Ready to sync',
      remind20Label: 'Show sync reminder after every 20 new changes',
      autoSyncLabel: 'Auto-sync (Google Drive)',
      autoSyncDesc: 'When enabled, syncs automatically on app open, when coming online, and ~30 seconds after the last change (only after at least one manual sync).',
      encryptionTitle: 'Backup Password (AES-GCM Encryption)',
      encryptionWarning:
        'Important warning: If you set a backup password and forget it, your encrypted backup can NEVER be recovered. Write it down safely.',
      encryptionActive: 'Backup Encryption is active (AES-256-GCM + PBKDF2)',
      removePasswordBtn: 'Remove Backup Password',
      newPasswordPlaceholder: 'New backup password (min 4 characters)',
      confirmPasswordPlaceholder: 'Confirm password',
      savePasswordBtn: 'Save Backup Password',
      csvTitle: 'Excel (CSV) Backup — Without Google',
      csvDesc:
        'Export all businesses, customers, and ledger entries as an Excel-ready CSV file, or import a saved CSV backup.',
      exportCsvBtn: 'Export to Excel (CSV)',
      shareCsvBtn: 'Share CSV',
      importCsvBtn: 'Import from CSV',
      pinTitle: '4-Digit App PIN Lock',
      pinDesc: 'Require a 4-digit PIN code whenever opening the app.',
      pinActiveText: 'PIN Lock is currently enabled.',
      disablePinBtn: 'Disable PIN Lock',
      pinPlaceholder: '4-digit PIN',
      pinConfirmPlaceholder: 'Confirm PIN',
      enablePinBtn: 'Enable PIN Lock',
      thermalOptionTitle: 'Show Thermal Printer Connection on Receipts',
      thermalOptionDesc:
        'Enable this if you use a Bluetooth or USB thermal printer. When off, the receipt sheet stays clean while standard Print / PDF still works.',
      thermalOptionOn: 'Enabled',
      thermalOptionOff: 'Hidden',
      pwaTitle: 'Install on Phone (PWA)',
      pwaDesc:
        'Installs directly from your browser without Google Play or the App Store and works completely offline.',
      resetTitle: 'Start Fresh / Reset All Data',
      resetDesc:
        'Wipe all businesses, customers, suppliers, and ledger entries stored on this device to start a clean business ledger. Your Google Drive backups are not deleted.',
      resetBtn: 'Start Fresh / Reset All Data',
      resetStep1Title: 'Reset All Local Data? (Step 1 of 2)',
      resetStep1Body: (businesses, customers, suppliers) =>
        `This will permanently erase ${businesses} business(es), ${customers} customer(s), ${suppliers} supplier(s), and all ledger entries from this device. Take a Google Drive or CSV backup first if you need to keep anything.`,
      resetStep1ContinueBtn: 'Continue',
      resetStep2Title: 'Final Confirmation (Step 2 of 2)',
      resetStep2Body:
        'Are you completely sure you want to wipe all local data and start fresh with 0 customers and Rs. 0 balance? This cannot be undone.',
      resetStep2TypePrompt: 'Type RESET exactly below to confirm deleting all data:',
      resetStep2Placeholder: 'Type RESET',
      resetStep2ConfirmBtn: 'Yes, Wipe Everything',
      csvConfirmTitle: 'Restore Data from CSV?',
      csvConfirmBody: (businesses, custs, entries) =>
        `This file contains ${businesses} businesses, ${custs} customers, and ${entries} ledger entries. Current data will be replaced.`,
      csvConfirmBtn: 'Yes, Restore',
      digiKhataTitle: 'Import Reconciled DigiKhata JSON',
      digiKhataDesc:
        'Safely merge customers (including settled accounts) and suppliers from a reconciled DigiKhata JSON file into your selected business without clearing existing data. Other businesses stay untouched.',
      digiKhataPickFileBtn: 'Select JSON File',
      digiKhataPasteBtn: 'Paste JSON',
      digiKhataPasteTitle: 'Paste Reconciled DigiKhata JSON',
      digiKhataPastePlaceholder: 'Paste full reconciled JSON here...',
      digiKhataParseBtn: 'Validate & Preview',
      digiKhataConfirmTitle: 'Merge DigiKhata Data?',
      digiKhataTargetLabel: 'Target Business:',
      digiKhataCustomersLabel: 'Customers:',
      digiKhataDebitLabel: 'Total Debit:',
      digiKhataCreditLabel: 'Total Credit:',
      digiKhataReceivableLabel: 'Net Receivable:',
      digiKhataSuppliersLabel: 'Suppliers:',
      digiKhataPayableLabel: 'Net Payable:',
      digiKhataSettledNote: (custSettled, supSettled) =>
        `Settled accounts included: ${custSettled} customers, ${supSettled} suppliers`,
      digiKhataMatchDiff: 'Please review the computed totals below before merging',
      digiKhataSafeNote:
        'Safe merge: No stores are cleared, and other businesses and wallet records will not be modified or deleted.',
      digiKhataNoTargetError:
        'No active target business was found for import. Please create or select a business first.',
      digiKhataConfirmBtn: 'Yes, Merge Safely',
    },

    whatsappModal: {
      title: 'Send WhatsApp Message',
      messageLangLabel: 'Select message language:',
      messagePreviewLabel: 'Message (you can edit before sending):',
      recipientLabel: 'Recipient:',
      noPhonePickInWhatsApp: 'No phone saved — pick contact inside WhatsApp',
      openWhatsAppBtn: 'Open in WhatsApp',
    },

    whatsappTemplates: {
      reminder: (p) => {
        const lines = [
          'Assalam-o-Alaikum',
          p.customerName,
          '',
          p.isOverdue
            ? 'Payment reminder - your installment is overdue'
            : 'Friendly ledger reminder',
          '',
        ];
        if (p.overdueAmount) {
          lines.push(
            p.overdueSinceDate
              ? `Overdue: ${p.overdueAmount}, since ${p.overdueSinceDate}`
              : `Overdue: ${p.overdueAmount}`
          );
        }
        if (p.dueTodayAmount) {
          lines.push(`Due today: ${p.dueTodayAmount}`);
        }
        lines.push(`Total balance: ${p.totalBalance}`);
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('Please arrange payment on time. Thank you');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      bill: (p) => {
        const lines = [
          'Assalam-o-Alaikum',
          p.customerName,
          '',
          p.isCashSale
            ? 'Cash Sale Summary'
            : p.thisSale
              ? 'Sale / Ledger Bill'
              : 'Payment Receipt',
          p.date,
        ];
        if (p.receiptNo) {
          lines.push(`Receipt No: ${p.receiptNo}`);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('Items:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        if (p.itemNote) {
          lines.push(`Item: ${p.itemNote}`);
        }
        lines.push('');
        if (p.previousBalance !== undefined) {
          lines.push(`Previous balance: ${p.previousBalance}`);
        }
        if (p.thisSale !== undefined) {
          lines.push(`This sale: ${p.thisSale}`);
        }
        if (p.paymentReceived !== undefined) {
          lines.push(`Payment received: ${p.paymentReceived}`);
        }
        lines.push(
          p.isCredit
            ? `Advance / You will give: ${p.totalDueNow}`
            : `Total balance: ${p.totalDueNow}`
        );
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('Thank you');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        if (p.shopAddress) lines.push(p.shopAddress);
        return lines.join('\n');
      },
      supplierSummary: (p) => {
        const lines = [
          'Assalam-o-Alaikum',
          p.supplierName,
          '',
          'Supplier Ledger Summary',
          p.date,
          '',
          'Total Purchased:',
          p.totalPurchased,
          'Total Paid:',
          p.totalPaid,
          p.isAdvance ? 'Advance Credit:' : 'Total Payable Now:',
          p.payableNow,
        ];
        if (p.lastEntryLine) {
          lines.push('');
          lines.push(p.lastEntryLine);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('Items:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        lines.push('');
        lines.push('Thank you');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      schedule: (p) => {
        const lines = ['Assalam-o-Alaikum'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('Installment Bill & Schedule');
        if (p.itemNote) {
          lines.push('Item / Note:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('Total Payable Bill:');
        lines.push(p.totalPayable);
        lines.push('Down Payment:');
        lines.push(p.advance);
        lines.push('Monthly Installment:');
        lines.push(p.monthlyInstallment);
        lines.push('Total Months:');
        lines.push(String(p.months));
        if (p.lastInstallment) {
          lines.push('Last Installment:');
          lines.push(p.lastInstallment);
        }
        lines.push('First Due Date:');
        lines.push(p.firstDueDate);
        lines.push('');
        lines.push('Thank you');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      monthlyReport: (p) => {
        const lines = [
          p.shopName,
          '',
          'Monthly Financial Summary',
          p.monthLabel,
          '',
          'Monthly Profit:',
          p.monthlyProfit,
          'Monthly Sales:',
          p.monthSales,
          'Monthly Purchases:',
          p.monthPurchases,
          'Monthly Collection:',
          p.monthCollection,
          '',
          'Total Receivables (Customers):',
          p.totalReceivable,
          'Total Payables (Suppliers):',
          p.totalPayable,
          'Overdue Installments:',
          p.overdueTotal,
        ];
        if (p.shopPhone) {
          lines.push('');
          lines.push(p.shopPhone);
        }
        return lines.join('\n');
      },
      calculatorQuote: (p) => {
        const lines = ['Assalam-o-Alaikum'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('Installment Quote');
        if (p.itemNote) {
          lines.push('Item / Note:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('Total bill:');
        lines.push(p.totalBill);
        lines.push('Advance:');
        lines.push(p.advance);
        lines.push('Monthly installment:');
        lines.push(p.monthlyInstallment);
        lines.push('Months:');
        lines.push(p.monthsText);
        lines.push('');
        lines.push('Thank you');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
    },

    canvasReceipt: {
      subtitlePayment: (phone) => (phone ? `Payment Receipt  ·  ${phone}` : 'Official Payment Receipt'),
      subtitleBill: (phone) => (phone ? `Ledger Bill  ·  ${phone}` : 'Sale & Ledger Bill'),
      receiptNo: (no) => `Receipt No: ${no}`,
      date: (d) => `Date: ${d}`,
      paidHeading: 'Payment Received',
      saleHeading: 'I Gave (Sale)',
      cashSaleHeading: 'Cash Sale',
      customerName: 'Customer Name',
      phone: 'Phone',
      items: 'Items',
      itemNote: 'Item / Note',
      method: 'Payment Method',
      previousBalance: 'Previous balance',
      thisSale: 'This sale',
      paymentReceived: 'Payment received',
      totalDueNow: 'Total balance',
      customerCredit: 'Advance / You will give',
      monthlyInstallment: 'Monthly installment',
      remainingMonths: 'Remaining months',
      installmentPlan: 'Installments',
      nextDueDate: 'Next due date',
      footer: 'Thank you for your trust — Computerized Ledger Receipt',
    },

    canvasLedger: {
      subtitle: 'Customer Ledger Statement',
      date: (d) => `Date: ${d}`,
      phone: (p) => `Phone: ${p}`,
      monthlyPlan: (amt, due) =>
        due ? `Monthly: ${amt}  ·  Next Due: ${due}` : `Monthly: ${amt}`,
      colDate: 'Date',
      colDetail: 'Detail',
      colGave: 'Purchase',
      colGot: 'Payment',
      colBalance: 'Balance',
      entryPurchaseCash: 'Cash Purchase (Balance unchanged)',
      entryPurchaseInstallment: 'Purchase (Installments)',
      entryPurchaseUdhaar: 'Purchase (Credit)',
      entryPayment: 'Payment',
      totalDueNow: 'Total balance',
      noEntries: 'No entries yet.',
      moreEntriesNote: (count) => `See ${count} earlier entries in PDF Report`,
    },

    modals: {
      restoreTitle: 'Merge This Drive File?',
      latestFound: 'Selected file:',
      dateLabel: 'Date:',
      sizeLabel: 'Size:',
      availableBackups: (count) => `Available sync & backup files (${count}):`,
      overwriteWarning:
        'Smart merge: Records from Drive and this device are merged by newest edit (deleted items stay deleted) without wiping newer local changes.',
      confirmRestoreBtn: 'Yes, Merge & Sync',
      restoringBtn: 'Merging...',
      decryptTitle: 'Enter Backup Password',
      decryptBody:
        'This sync / backup file is encrypted with AES-GCM. Enter your backup password to unlock and merge.',
      decryptPlaceholder: 'Backup password',
      decryptSubmitBtn: 'Unlock & Sync',
      decryptingBtn: 'Unlocking...',
      pruneTitle: 'Delete Older Backups?',
      pruneBody: (count) =>
        `Your latest 5 backups are safely stored in Google Drive. Delete ${count} older backup file(s)?`,
      pruneConfirmBtn: 'Yes, Delete Older',
      pruneKeepBtn: 'Keep Them',
      driveFallbackTitle: 'Google Sign-In Could Not Complete',
      driveFallbackSuggestion:
        'No problem — you can still back up all your records right now without Google using an Excel (CSV) file.',
      driveFallbackCsvBtn: 'Back Up to Excel (CSV) Now',
      driveFallbackOpenSettingsBtn: 'Open Backup Settings',
      driveFallbackTryAgainBtn: 'Try Google Again',
      driveFallbackIosHint:
        'iPhone tip: If Google Sign-In does not open in Home Screen mode, use CSV backup to save directly to Files or iCloud.',
    },

    toasts: {
      dbLoadError: 'Error loading local database.',
      businessCreated: 'New business added',
      businessUpdated: 'Business details updated',
      businessDeleted: 'Business deleted',
      businessSwitched: (name) => `Switched to ${name}`,
      customerAdded: 'New customer added',
      customerUpdated: 'Customer updated',
      customerDeleted: 'Customer and ledger deleted',
      entrySaved: 'Ledger entry saved',
      entryUpdated: 'Entry updated',
      entryDeleted: 'Entry deleted',
      planUpdated: 'Installment plan updated',
      allDataReset: 'All local data wiped — ready for a fresh start',
      driveAccountConnected: (account) => `Connected Google account: ${account}`,
      backupEncryptedSuccess: 'Synced with Google Drive (encrypted)!',
      backupSuccess: 'Two-way sync with Google Drive completed!',
      backupError: 'Sync failed. Please try again.',
      syncSkippedUnreadableDuplicates: (count) =>
        `Sync completed, but ${count} duplicate sync file(s) could not be read or decrypted and were safely kept without deletion.`,
      prunedSuccess: (count) => `Deleted ${count} older backups (latest 5 kept)`,
      pruneError: 'Failed to delete older backups.',
      noBackupFound: 'No sync or backup file found in Google Drive — you can start fresh.',
      driveConnectError: 'Could not connect to Google Drive.',
      restoreSuccess: 'Drive data merged and synced successfully!',
      restoreError: 'Failed to merge Drive data.',
      wrongDecryptPassword: 'Incorrect password',
      csvRestored: 'All data restored from CSV successfully!',
      csvExported: 'File downloaded. Check your Downloads folder.',
      csvShared: 'Excel (CSV) backup ready to share or save',
      csvReadError: 'Failed to read CSV file.',
      digiKhataImported: (bizName, custCount, receivable, supCount, payable) =>
        `Merged into ${bizName}: ${custCount} customers (${receivable} receivable), ${supCount} suppliers (${payable} payable).`,
      digiKhataError: 'Failed to read or merge DigiKhata JSON.',
      pinMustBe4: 'Please enter exactly 4 digits (0-9).',
      pinMismatch: 'Both PIN entries do not match.',
      pinEnabled: '4-digit PIN lock enabled',
      pinDisabled: 'PIN lock disabled',
      passMin4: 'Backup password must be at least 4 characters.',
      passMismatch: 'Both password fields do not match.',
      passSaved: 'Backup encryption password saved (AES-GCM)',
      passRemoved: 'Backup password removed — future backups will be standard JSON',
      driveSignedOut: 'Signed out of Google Drive',
      languageSaved: 'Language updated',
      driveRedirectResume: 'Google Sign-In complete — finishing action...',
      supplierAdded: 'New supplier added',
      supplierUpdated: 'Supplier updated',
      supplierDeleted: 'Supplier and ledger deleted',
      supplierEntrySaved: 'Supplier entry saved',
      supplierEntryUpdated: 'Supplier entry updated',
      supplierEntryDeleted: 'Supplier entry deleted',
    },

    driveErrors: {
      offline: 'No internet connection. Google Drive sync requires an internet connection.',
      clientIdMissing:
        'Google Drive backup is not available in this version yet. Please use the CSV backup.',
      gisNotLoaded:
        'Google Sign-In script did not load. Check your connection or use Excel (CSV) backup.',
      signInFailed: 'Google Sign-In did not complete. Please try again or use CSV backup.',
      popupClosed: 'Google Sign-In window was closed.',
      popupBlocked:
        'Google Sign-In popup was blocked in this browser. Please use CSV backup or open in Safari.',
      signInError: 'An error occurred during Google Sign-In. Please use CSV backup instead.',
      redirectError: 'Could not complete Google Sign-In redirect. Please try again or use CSV backup.',
      sessionExpired: 'Google session expired. Please sign in again.',
      listFailed: (status) => `Failed to list Drive backups (${status})`,
      uploadFailed: (status) => `Failed to upload sync file (${status})`,
      downloadFailed: (status) => `Failed to download sync file (${status})`,
      invalidFormat: 'This is not a valid Qist Khata sync/backup file.',
      wrongPassword: 'Incorrect backup password — unable to decrypt data.',
      syncConflict: 'Another device just updated Drive at the same time. Please tap Sync Now again.',
      syncUnreadablePasswordRequired:
        'One or more sync files on Drive could not be read or decrypted with the current password. Sync stopped with no changes. Please enter the correct password.',
      firstSyncBusinessConflict: (localName, remoteName) =>
        `First sync stopped because both this device ("${localName}") and Drive ("${remoteName}") share the legacy default business ID with different names and separate data. Nothing was changed or uploaded.`,
      clockSkewWarning: (diffMinutes) =>
        `Your device clock differs from Google's time by ${diffMinutes} minutes. Sync stopped with no changes or upload. Please fix your device date and time.`,
      serverTimeUnavailable:
        'Could not read Google Drive server time, so sync was stopped instead of guessing. Nothing was changed or uploaded.',
    },

    csvErrors: {
      emptyFile: 'The CSV file is empty or invalid.',
      invalidFile: 'This is not a valid Qist Khata CSV backup file.',
    },

    wallet: {
      title: 'Wallet',
      subtitle: 'Personal income & expenses',
      totalMoney: 'Total money',
      accountsTitle: 'Accounts',
      addAccountBtn: '+ Account',
      editAccountTitle: 'Edit Account',
      addAccountTitle: 'Add Account',
      accountNameLabel: 'Account name',
      accountNamePlaceholder: 'e.g. JazzCash, Meezan Bank',
      accountTypeLabel: 'Account type',
      openingBalanceLabel: 'Opening balance (optional)',
      accountTypes: {
        cash: 'Cash',
        bank: 'Bank',
        mobile: 'Mobile Wallet',
        other: 'Other',
      },
      defaultCashAccount: 'Cash in hand',
      renameAccount: 'Edit',
      deleteAccount: 'Delete',
      deleteAccountTitle: 'Delete account?',
      deleteAccountBody: (name) => `Are you sure you want to delete the "${name}" account?`,
      cannotDeleteAccountHasEntries:
        'This account has entries and cannot be deleted.',
      cannotDeleteLastAccount: 'At least one account must remain.',
      accountNameRequired: 'Please enter an account name.',
      accountSaved: 'Account saved',
      accountDeleted: 'Account deleted',
      moneyInBtn: '+ Money In',
      moneyOutBtn: '- Money Out',
      transferBtn: 'Transfer',
      incomeLabel: 'Income',
      expenseLabel: 'Expense',
      savedLabel: 'Net cash change',
      overspentLabel: 'Overspent',
      incomeBySource: 'Income by source',
      expenseByCategory: 'Expense by category',
      noIncomeThisMonth: 'No income recorded this month.',
      noExpenseThisMonth: 'No expenses recorded this month.',
      manageCategoriesBtn: 'Categories',
      manageCategoriesTitle: 'Manage Categories',
      inCategoriesTab: 'Money In',
      outCategoriesTab: 'Money Out',
      newCategoryPlaceholder: 'New category name...',
      addCategoryBtn: 'Add',
      defaultBadge: 'Default',
      categoryNameRequired: 'Please enter a category name.',
      categorySaved: 'Category saved',
      categoryDeleted: 'Category deleted',
      cannotDeleteCategoryHasEntries:
        'This category has entries and cannot be deleted.',
      deleteCategoryTitle: 'Delete category?',
      deleteCategoryBody: (name) => `Are you sure you want to delete the "${name}" category?`,
      entriesTitle: "Month's entries",
      filterAll: 'All',
      filterIn: 'In',
      filterOut: 'Out',
      noEntriesThisMonth: 'No entries this month. Tap Money In, Money Out, or Transfer above.',
      transferTag: 'Transfer',
      transferArrow: (from, to) => `${from} → ${to}`,
      entryTitleIn: (amountStr) => `Money In Rs. ${amountStr}`,
      entryTitleOut: (amountStr) => `Money Out Rs. ${amountStr}`,
      entryTitleTransfer: (amountStr) => `Transfer Rs. ${amountStr}`,
      editEntryTitleIn: 'Edit Money In',
      editEntryTitleOut: 'Edit Money Out',
      editEntryTitleTransfer: 'Edit Transfer',
      amountLabel: 'Amount',
      categoryLabel: 'Category',
      accountLabel: 'Account',
      fromAccountLabel: 'From account',
      toAccountLabel: 'To account',
      dateLabel: 'Date',
      noteLabel: 'Note (optional)',
      notePlaceholder: 'Add a short note...',
      saveEntryBtn: 'Save',
      updateEntryBtn: 'Update',
      deleteEntryBtn: 'Delete Entry',
      deleteEntryTitle: 'Delete entry?',
      deleteEntryBody: 'Are you sure you want to delete this wallet entry?',
      amountRequired: 'Please enter an amount greater than 0.',
      categoryRequired: 'Please select a category.',
      accountRequired: 'Please select an account.',
      accountsMustDiffer: 'From and To accounts must be different.',
      needTwoAccountsForTransfer: 'Add at least 2 accounts to make a transfer.',
      entrySaved: 'Wallet entry saved',
      entryUpdated: 'Wallet entry updated',
      entryDeleted: 'Wallet entry deleted',
      prevMonthAria: 'Previous month',
      nextMonthAria: 'Next month',
      saveFailed: 'Could not save. Please try again.',
      systemBadge: 'System',
      businessBadge: 'Business',
      linkedEditHint: 'Change this from the customer or supplier ledger',
      sourceFilterAll: 'All',
      sourceFilterPersonal: 'Personal',
      sourceFilterBusiness: 'Business',
      businessLinkTitle: 'Business money link',
      linkBusinessToggle: 'Link business money to Wallet',
      linkBusinessOffNote: 'Off — new sales & payments will not be added to Wallet',
      defaultBusinessAccountLabel: 'Default account for business money',
      addShopAccountBtn: '+ New account',
      shopCashPlaceholder: 'e.g. Shop cash',
      walletAccountRowLabel: 'Wallet account',
      doNotAddToWallet: 'Do not add to Wallet',
      defaultCategories: {
        wcat_in_salary: 'Salary',
        wcat_in_gift: 'Gift',
        wcat_in_prize: 'Prize / Reward',
        wcat_in_business_withdrawal: 'Business withdrawal',
        wcat_in_other: 'Other',
        wcat_sys_biz_collection: 'Business collection',
        wcat_out_food: 'Food',
        wcat_out_household: 'Household',
        wcat_out_bills: 'Bills',
        wcat_out_fuel: 'Fuel / Transport',
        wcat_out_education: 'Education',
        wcat_out_charity: 'Charity (Sadqa)',
        wcat_out_medical: 'Medical',
        wcat_out_other: 'Other',
        wcat_sys_biz_payment: 'Business purchase / supplier payment',
      },
    },
  },

  // =========================================================================
  // 4. PASHTO (RTL) — Simple shopkeeper Pashto
  // =========================================================================
  ps: {
    appDefaultName: 'قسط کھاتہ',
    logoAriaLabel: 'قسط کھاتہ',
    loadingApp: 'قسط کھاتہ خلاصېږي...',
    offlineBanner: 'آفلاین حالت — ټول معلومات ستاسو پر موبایل خوندي دي',
    close: 'بندول',
    cancel: 'لغوه کول',
    save: 'خوندي کول',
    saving: 'خوندي کېږي...',
    pleaseWait: 'مهرباني وکړئ صبر وکړئ...',
    back: 'شاته',
    edit: 'بدلول',
    delete: 'لیرې کول',
    understood: 'سمه ده',
    noneDash: '—',
    neverBackedUp: 'هیڅکله نه دی همغږی شوی',

    backNav: {
      pressAgainToExit: 'د وتلو لپاره بیا شاته تڼۍ کېکاږئ',
      discardTitle: 'بدلونونه پرېږدئ؟',
      discardMessage: 'تاسو ناخوندي شوي بدلونونه لرئ. له خوندي کولو پرته شاته لاړ شئ؟',
      discardConfirmBtn: 'پرېږدئ',
      keepEditingBtn: 'لغوه کول',
      invalidDateRange: (minYear, maxYear) =>
        `مهرباني وکړئ د ${minYear} او ${maxYear} ترمنځ سمه نېټه ولیکئ.`,
    },

    simpleCash: {
      shopTypeLabel: 'د هټۍ ډول',
      shopTypeHelp: 'دا انتخاب د هر کاروبار لپاره بېل ساتل کېږي. بدلول یې پخواني ریکارډونه نه بدلوي او نه یې لیرې کوي.',
      shopTypeActiveBusiness: (name) => `فعال کاروبار: ${name}`,
      shopTypeInstallment: 'د قسطونو هټۍ',
      shopTypeInstallmentDesc: 'نغد، پور او میاشتني قسطونو سره بشپړ حساب',
      shopTypeCashSimple: 'ساده نغد هټۍ',
      shopTypeCashSimpleDesc: 'یوه ساده د نوي بل تڼۍ — بشپړ نغد یا نیم پور',
      shopTypeSavedToast: 'د هټۍ ډول خوندي شو',
      newBillBtn: 'نوی بل',
      title: 'نوی بل',
      billAmountLabel: 'د بل رقم',
      addItemsBtn: 'شیان ورزیات کړئ',
      editItemsBtn: 'شیان بدل کړئ',
      itemsCountBadge: (n) => `${n} شیان`,
      receivedAmountLabel: 'ترلاسه شوی رقم',
      receivedFullHint: 'ټول رقم ترلاسه شو — د نغد پلور په توګه خوندي کېږي',
      receivedPartialHint: (unpaid) => `پاتې ${unpaid} به د پیرودونکي په پور کې ولیکل شي`,
      receivedUnpaidHint: (unpaid) => `ټول ${unpaid} به د پیرودونکي په پور کې ولیکل شي`,
      autoFilledHint: 'د بل ټول رقم په خپله ډک شوی دی',
      customerLabel: 'پیرودونکی',
      customerOptionalHint: 'د بشپړې پیسې لپاره اړین نه دی',
      customerRequiredHint: 'د پور یا کمو پیسو لپاره پیرودونکی وټاکئ',
      noCustomerCashLabel: 'نغد پیرودونکی (بې نومه)',
      chooseCustomerBtn: 'پیرودونکی وټاکئ',
      createCustomerBtn: 'نوی پیرودونکی',
      changeCustomerBtn: 'بدلول',
      clearCustomerBtn: 'لیرې کول',
      optionalCostLabel: 'د پیرود قیمت / لګښت (اختیاري)',
      profitPreview: (profit) => `ګټه: ${profit}`,
      lossPreview: (loss) => `زیان: ${loss}`,
      noteLabel: 'یادښت (اختیاري)',
      notePlaceholder: 'لکه تفصیل یا د بل شمېره',
      dateLabel: 'نېټه',
      saveBillBtn: 'بل خوندي کړئ',
      savingBtn: 'خوندي کېږي...',
      paidFullBadge: 'بشپړ نغد',
      paidPartialBadge: 'نیمه اداینه',
      unpaidBadge: 'پور',
      unpaidLabel: 'پاتې پور',
      cashCustomerName: 'نغد پیرودونکی',
      cashCustomerBadge: 'نغد بل',
      cashCustomerLockedHint: 'دا د نغدو بلونو ثابت پیرودونکی دی — نه بدلېږي، نه لیرې کېږي او هېڅ پور پرې نه وي.',
      errAmountRequired: 'مهرباني وکړئ د بل سم رقم ولیکئ.',
      errReceivedNegative: 'ترلاسه شوی رقم له صفر څخه کم نه شي کېدای.',
      errReceivedExceedsBill: 'ترلاسه شوی رقم له بل څخه زیات نه شي کېدای.',
      errCustomerRequiredForCredit: 'د پور یا کمې اداینې لپاره پیرودونکی وټاکئ یا نوی جوړ کړئ.',
      pickCustomerTitle: 'پیرودونکی وټاکئ',
      searchCustomerPlaceholder: 'په نوم یا موبایل ولټوئ',
      noCustomersFound: 'هېڅ پیرودونکی ونه موندل شو',
    },

    shortcuts: {
      title: 'د کیبورډ لنډلارې',
      subtitle: 'په کمپیوټر کې د چټک کار لپاره',
      note: 'د تورو لنډلارې یوازې هغه وخت کار کوي چې تاسو په کوم خانه کې نه لیکئ او هېڅ کړکۍ خلاصه نه وي. د اردو کیبورډ سره هم کار کوي.',
      tabLabel: 'راتلونکي یا مخکیني خانې او تڼۍ ته لاړ شئ',
      arrowsLabel: 'د پیرودونکو، عرضه کوونکو او لټون په لېست کې پورته او ښکته شئ',
      enterLabel: 'ټاکل شوی ریکارډ خلاص کړئ، خوندي کړئ یا رسید بند کړئ',
      escLabel: 'خلاص کیپېډ یا کړکۍ بنده کړئ / یو ګام شاته لاړ شئ',
      searchLabel: 'د لټون خانې ته لاړ شئ',
      newBillLabel: 'نوی بل خلاص کړئ',
      newCustomerLabel: 'نوی پیرودونکی ورزیات کړئ',
      gaveGotLabel: 'د پیرودونکي په پاڼه کې: ما ورکړل (G) / ما واخیستل (R)',
      helpLabel: 'دا د لنډلارو کړکۍ خلاصه کړئ',
      sectionsHeading: 'برخې خلاصې کړئ',
      numpadSlashHint: 'یا کیپېډ /',
      gaveFormHeading: 'د ما ورکړل په فورمه کې',
    },

    license: {
      title: 'د وسیلې فعاله کول اړین دي',
      subtitle: 'په دې وسیله کې د قسط کھاتہ د کارولو لپاره خپل د وسیلې کوډ ولېږئ او ترلاسه شوی د فعالولو کوډ دلته ولیکئ.',
      deviceCodeLabel: 'د وسیلې کوډ',
      copyBtn: 'کاپي کول',
      copiedBtn: 'کاپي شو',
      copyFailed: 'کاپي نه شو — کوډ پخپله وټاکئ او کاپي یې کړئ.',
      activationCodeLabel: 'د فعالولو کوډ',
      activationCodePlaceholder: 'دلته د فعالولو کوډ پیسټ کړئ (تشې یا نوې کرښې مهمې نه دي)',
      activateBtn: 'فعاله کړئ',
      checkingBtn: 'کتنه کېږي...',
      errEmpty: 'مهرباني وکړئ د فعالولو کوډ ولیکئ.',
      errInvalid: 'دا د فعالولو کوډ د دې وسیلې لپاره سم نه دی. بیا یې وګورئ.',
      safeDataNote: 'ستاسو ټول معلومات په دې وسیله کې خوندي دي او هېڅ نه لیرې کېږي.',
      downloadBackupBtn: 'بیک اپ ډاونلوډ کړئ',
      backupDownloaded: 'بیک اپ فایل ډاونلوډ شو.',
      backupFailed: 'بیک اپ ډاونلوډ نه شو.',
    },

    months: [
      'جنوري', 'فبروري', 'مارچ', 'اپریل', 'مۍ', 'جون',
      'جولای', 'اګست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر',
    ],
    paymentMethods: {
      cash: 'نغد',
      jazzcash: 'جیز کیش',
      easypaisa: 'ایزي پیسه',
      bank: 'بینک',
    },

    nav: {
      dashboard: 'کور',
      customers: 'پیرودونکي',
      suppliers: 'سوداګر',
      stock: 'سټاک',
      wallet: 'بټوه',
      calculator: 'کیلکولیټر',
      reports: 'راپورونه',
      settings: 'ترتیبات',
    },

    business: {
      firstLaunchTitle: 'د خپل کاروبار نوم ولیکئ',
      firstLaunchSubtitle:
        'ستاسو ټول حسابونه په بشپړ ډول شخصي ستاسو پر موبایل خوندي پاتې کېږي او آفلاین کار کوي.',
      businessNameLabel: 'د کاروبار / دوکان نوم',
      businessNamePlaceholder: 'مثلاً: مدینه کلات او قسطونه',
      startBtn: 'کھاتہ پیل کړئ',
      errNameRequired: 'مهرباني وکړئ د کاروبار نوم ولیکئ.',
      switcherTitle: 'کاروبار بدل کړئ',
      addNewBusinessBtn: 'نوی کاروبار زیات کړئ',
      addBusinessModalTitle: 'نوی کاروبار زیات کړئ',
      editBusinessModalTitle: 'د کاروبار معلومات بدل کړئ',
      phoneLabel: 'د دوکان تلیفون (د بل او رسید لپاره، اختیاري)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'د دوکان پته (د بل او رسید لپاره، اختیاري)',
      addressPlaceholder: 'مثلاً: مین بازار، پېښور',
      activeDetailsHeading: 'د اوسني دوکان معلومات (پر بل او رسید ښکاري)',
      saveDetailsBtn: 'معلومات خوندي کړئ',
      customersCount: (n) => `${n} پیرودونکي`,
      activeBadge: 'فعال',
      allBusinessesToggle: 'د ټولو کاروبارونو ګډ حساب وښايه',
      allBusinessesTitle: 'ټول کاروبارونه یوځای',
      allBusinessesReceivable: 'ټول ترلاسه کېدونکي (ټول)',
      allBusinessesMonthCollection: 'د دې میاشتې وصولي (ټول)',
      allBusinessesCount: (n) => `${n} کاروبارونه`,
      manageTitle: 'کاروبارونه',
      manageDesc:
        'هر کاروبار خپل پیرودونکي، کھاتہ، نوم او تلیفون لري. Google Drive او CSV بیک اپ ټول کاروبارونه خوندي کوي.',
      renameBtn: 'بدلول',
      deleteBtn: 'لیرې کول',
      deleteTitle: 'کاروبار لیرې شي؟',
      deleteMessage: (name, count) =>
        `آیا ډاډه یاست چې "${name}" او د دې ټول ${count} پیرودونکي او حسابونه لیرې کړئ؟ دا بیا نه شي راګرځېدای.`,
      deleteConfirmBtn: 'هو، لیرې یې کړئ',
      cannotDeleteLast: 'لږ تر لږه یو کاروبار باید پاتې وي.',
    },

    pwa: {
      installShort: 'انسټال',
      installFull: 'پر موبایل انسټال کړئ',
      alreadyInstalled: 'دا اپلیکېشن ستاسو د موبایل پر سکرین انسټال شوی دی.',
      guideTitle: 'پر سکرین انسټال کړئ',
      iosSteps: [
        'د Safari په لاندې برخه کې پر Share تڼۍ کیکاږئ.',
        'لاندې لاړ شئ او Add to Home Screen وټاکئ.',
        'په پورتنۍ ښۍ خوا کې Add کیکاږئ.',
      ],
      androidSteps: [
        'د Chrome په پورتنۍ کونج کې پر درې ټکو (⋮) کیکاږئ.',
        'Install app یا Add to Home screen وټاکئ.',
        'له انسټال وروسته به اپلیکېشن پرته له انټرنیټ هم خلاصېږي.',
      ],
      iosBannerTitle: 'د آیفون پر سکرین یې زیات کړئ',
      iosBannerBody:
        'په Safari کې د پرانیستې پاتې کېدو له امله آیفون کېدای شي څو ورځې وروسته ځايي معلومات لیرې کړي. اپلیکېشن پر سکرین زیات کړئ او بیک اپ اخلئ.',
      iosBannerGuideBtn: 'طریقه وګورئ',
      iosBannerDismissLabel: 'بندول',
      iosOpenInSafariNote:
        'پر آیفون د انسټال لپاره مهرباني وکړئ دا لینک په Safari براوزر کې خلاص کړئ.',
      iosGuideHeading: 'آیفون / آی پیډ (Safari)',
      androidGuideHeading: 'انډرایډ (Chrome)',
      iosStep1Title: '1. د Share تڼۍ کیکاږئ',
      iosStep1Desc: 'د Safari په لاندې منځ کې د تیر والا بکس (Share) پر نښه ټپ وکړئ.',
      iosStep2Title: '2. Add to Home Screen وټاکئ',
      iosStep2Desc: 'مینو پورته کش کړئ او "Add to Home Screen" باندې ټپ وکړئ.',
      iosStep3Title: '3. پورته Add کیکاږئ',
      iosStep3Desc: 'د اپلیکېشن نښه به ستاسو پر سکرین راښکاره شي.',
      shareIconLabel: 'Share',
      addToHomeLabel: 'Add to Home Screen',
      addConfirmLabel: 'Add',
      showGuideBtn: 'د انسټال طریقه وګورئ',
      hideGuideBtn: 'طریقه پټه کړئ',
      updateReadyText: 'نوې نسخه تیاره ده',
      refreshBtn: 'تازه کول',
      updateScreenTitle: 'نوې نسخه تیاره ده',
      updateScreenMessage: 'د غوره کار لپاره اوس اپډیټ کړئ. ستاسو کھاتہ او ټول معلومات به خوندي پاتې شي.',
      updateNowBtn: 'اوس اپډیټ کړئ',
      updateLaterBtn: 'وروسته اپډیټ کړئ',
      updatingBtn: 'اپډیټ کېږي...',
      updateFailedTitle: 'اپډیټ بشپړ نه شو',
      updateFailedMessage: 'بیا هڅه وکړئ یا اوس خپل کار ته دوام ورکړئ. ستاسو معلومات خوندي دي.',
      tryAgainBtn: 'بیا هڅه وکړئ',
      continueBtn: 'اوس دوام ورکړئ',
      inAppBrowserHeading: 'واټس اپ / فېسبوک',
      inAppBrowserNote:
        'تاسو دا اپلیکېشن د واټس اپ، فېسبوک یا بل اپلیکېشن دننه خلاص کړی دی. د انسټال لپاره مینو (⋮ یا •••) کیکاږئ او "Open in Chrome" یا "Open in Safari" وټاکئ.',
      inAppSteps: [
        'پورته یا لاندې کونج کې پر درې ټکو (⋮ یا •••) ټپ وکړئ.',
        '"Open in Chrome" یا "Open in Safari" وټاکئ.',
        'په براوزر کې له خلاصېدو وروسته "Install app" یا "Add to Home screen" کیکاږئ.',
      ],
      androidFallbackNote:
        'که د براوزر انسټال تڼۍ ونه ښکاري، نو د Chrome مینو (⋮) خلاص کړئ او "Install app" یا "Add to Home screen" وټاکئ.',
    },

    pin: {
      enterSubtitle: 'د خلاصولو لپاره خپل ۴ عددي پن ولیکئ',
      wrongPin: 'غلط پن کوډ — بیا هڅه وکړئ',
      backspaceLabel: 'پاکول',
    },

    dashboard: {
      restoreFromGoogleBtn: 'له Google سره ونښلوئ او معلومات راوړئ',
      checkingDrive: 'Google Drive کتل کېږي...',
      lastBackupLabel: 'وروستۍ همغږي:',
      connectedAsLabel: 'Google اکاونټ:',
      backupNow: 'اوس سنک کړئ',
      backupRunning: 'سنک کېږي...',
      savingBackup: 'سنک کېږي...',
      syncStatusOffline: 'آفلاین — د سنک لپاره انټرنیټ ونښلوئ',
      syncStatusSynced: 'همغږی دی',
      noBackupYetTitle: 'تر اوسه له Google Drive سره سنک نه دی شوی',
      daysSinceBackupTitle: (days) => `له وروستۍ همغږۍ ${days} ورځې تېرې شوې دي`,
      backupWarningBody:
        'اوس سنک کړئ تر څو ستاسو د کاروبار حسابونه پر ټولو موبایلونو خوندي او تازه پاتې شي.',
      entriesReminderTitle: (count) =>
        `له وروستي سنک وروسته ${count} نوي بدلونونه شوي دي`,
      entriesReminderBody: 'د نویو لیکو د خوندي کولو لپاره "اوس سنک کړئ" کیکاږئ.',
      searchCustomersLabel: 'پیرودونکي ولټوئ...',
      addNewCustomer: 'نوی پیرودونکی',
      viewCustomersBtn: 'ټول پیرودونکي وګورئ',
      kpiOutstanding: 'ټول باقي',
      customersWithBalance: (count) => `${count} باقي لرونکي`,
      kpiMonthCollection: 'د دې میاشتې وصولي',
      paymentsCount: (count) => `${count} تادیات`,
      kpiDueToday: 'د نن قسط',
      dueTodayCount: (count) => `نن ${count} پیرودونکي`,
      kpiOverdue: 'نېټه تېره',
      overdueCount: (count) => `${count} ناوخته`,
      emptyTitle: 'ښه راغلاست! ستاسو کھاتہ چمتو دی',
      emptyBody: 'د پیل لپاره لاندې "+ نوی پیرودونکی" تڼۍ کیکاږئ.',
      emptyAddCustomerBtn: '+ نوی پیرودونکی',
      todayDueHeading: (count) => `د نن ورځې قسط (${count})`,
      noDueToday: 'نن د کوم پیرودونکي قسط نه دی.',
      monthlyPlanLine: (monthly, total) => `میاشتنۍ ${monthly} · باقي ${total}`,
      gotBtn: 'ما ترلاسه کړل',
      reminderBtn: 'یادونه',
      overdueHeading: (count) => `ناوخته پیرودونکي (${count})`,
      noOverdue: 'ښه ده! هیڅ پیرودونکی ناوخته نه دی.',
      daysLateLine: (days, dateStr) => `${days} ورځې ناوخته · نېټه ${dateStr}`,
      overdueMissedLine: (days, missed, dateStr) =>
        `${days} ${days === 1 ? 'ورځ' : 'ورځې'} ناوخته · ${missed} قسطونه پاتې · نېټه ${dateStr}`,
      billCalculatorBtn: 'د بل او قسط کیلکولیټر',
      suppliersBtn: 'سوداګر او اخیستنې',
      financialOverviewHeading: 'د میاشتې ګټه او مالي لنډیز',
      selectedMonthLabel: 'میاشت:',
      kpiMonthlyProfit: 'د میاشتې ګټه',
      kpiProfitExplain: 'په ترلاسه شویو پیسو ګټه',
      kpiSalesExplain: 'د دې میاشتې د ټولو پلور مجموعه',
      salesWithoutCostNote: (count) =>
        `${count} پلورنه بې له بیې نه دي حساب شوي`,
      costNotEnteredForSales: (count) =>
        `د ${count} پلورنو د اخیستلو بیه نه ده لیکل شوې`,
      noCostSalesYet: 'د دې میاشتې د پلور د اخیستلو بیه نه ده لیکل شوې',
      kpiMarkupProfitSub: (markup) => `وصول شوې ګټه: ${markup}`,
      kpiNetMarginSub: 'پلور منفي اخیستل (خالص)',
      kpiMonthSales: 'د میاشتې پلور',
      kpiAllTimeSalesSub: (amt) => `ټول پلور: ${amt}`,
      kpiMonthPurchases: 'د میاشتې اخیستل',
      kpiAllTimePurchasesSub: (amt) => `ټول اخیستل: ${amt}`,
      kpiTotalPayables: 'سوداګرو ته باقي',
      suppliersWithBalance: (count) => `${count} سوداګرو ته باقي`,
      kpiMonthlyDue: 'د میاشتې / ناوخته قسط',
      periodThisMonth: 'دا میاشت',
      periodAllTime: 'ټول وخت',
      totalProfitBeforeExpensesLabel: 'ټوله ګټه (له لګښتونو مخکې)',
      totalSalesPeriodLabel: 'ټول پلور',
      totalPurchasesPeriodLabel: 'ټول اخیستل',
      salesWithoutCostAmountLine: (amount) =>
        `بې له لاګت پلور: ${amount} (په ګټه کې نه دي)`,
      expectedProfitCardSub: 'که پاتې سټاک د خرڅلاو په بیه وپلورل شي',
      noCostSalesPeriod: 'په دې موده کې د اخیستلو بیې والا پلور نشته',
    },

    customers: {
      title: 'پیرودونکي',
      totalReceivableLabel: 'ټول باقي (ټول پیرودونکي)',
      exportListPdfBtn: 'PDF جوړول',
      exportingPdf: 'چمتو کېږي...',
      addNewBtn: 'نوی پیرودونکی',
      searchPlaceholder: 'نوم یا تلیفون...',
      clearSearchLabel: 'لټون پاک کړئ',
      foundCount: (shown, total) => `${shown} له ${total} څخه`,
      filterAll: 'ټول',
      filterOwing: 'باقي لرونکي',
      filterOverdue: 'نېټه تېره',
      sortLabel: 'ترتیب:',
      sortRecent: 'نوی حرکت',
      sortName: 'نوم الف–ی',
      sortHighest: 'تر ټولو زیات باقي',
      emptyNone: 'تر اوسه هیڅ پیرودونکی نشته. لاندې تڼۍ کیکاږئ او لومړی پیرودونکی زیات کړئ.',
      emptyNoMatch: 'کوم پیرودونکی ونه موندل شو',
      addFromSearchBtn: (q) => `"${q}" د نوي پیرودونکي په توګه زیات کړئ`,
      settledLabel: 'خلاص',
      creditLabel: 'پیشګي',
      lastActivityPrefix: 'وروستی:',
      noActivityYet: 'تر اوسه حساب نشته',
      overdueTag: (days) => `${days} ورځې ناوخته`,
      overdueMissedTag: (days, missed) => `${days} ورځې ناوخته · ${missed} پاتې`,
      dueTodayTag: 'نن نېټه ده',
      monthlyShort: (amt) => `${amt}/میاشت`,
      nextDueShort: (date) => `نېټه ${date}`,
      calculatorShortcutBtn: 'کیلکولیټر',
      modalAddTitle: 'نوی پیرودونکی زیات کړئ',
      modalEditTitle: 'د پیرودونکي معلومات بدل کړئ',
      nameLabel: 'د پیرودونکي نوم',
      namePlaceholder: 'مثلاً: محمد اسلم',
      phoneLabel: 'تلیفون / واټس اپ (اختیاري)',
      phonePlaceholder: '0300-1234567',
      cnicLabel: 'پېژندپاڼه / CNIC (اختیاري)',
      cnicPlaceholder: '35202-1234567-1',
      addressLabel: 'پته / سیمه / یادښت (اختیاري)',
      addressPlaceholder: 'کوڅه، سیمه، ښار',
      guarantorNameLabel: 'د ضامن نوم (اختیاري)',
      guarantorNamePlaceholder: 'د ضامن پوره نوم',
      guarantorPhoneLabel: 'د ضامن تلیفون (اختیاري)',
      guarantorPhonePlaceholder: '0301-7654321',
      errNameRequired: 'د پیرودونکي نوم اړین دی.',
      pickFromContactsBtn: 'د موبایل له شمېرو وټاکئ',
      pdfListTitle: 'د پیرودونکو د باقي لیست',
      pdfColCustomer: 'پیرودونکی',
      pdfColPhone: 'تلیفون',
      pdfColNextDue: 'راتلونکې نېټه',
      pdfColBalance: 'باقي',
      duplicateWarningMessage: (name) => `په دې نوم ("${name}") پیرودونکی مخکې شته. خلاص یې کړو؟`,
      duplicateOpenBtn: 'خلاص کړئ',
      duplicateAddAnywayBtn: 'بیا هم زیات کړئ',
    },

    ledger: {
      totalBalanceLabel: 'ټول باقي (تاسو به ترلاسه کوئ)',
      advanceBalanceLabel: 'پیشګي / تاسو به ورکوئ',
      creditBalanceLabel: 'د پیرودونکي پیشګي پیسې',
      settledBadge: 'خلاص',
      creditBadge: 'پیشګي',
      advanceBadge: 'پیشګي',
      youWillGet: 'تاسو به اخلئ',
      youWillGive: 'تاسو به ورکوئ',
      advanceNoReminderNeeded: 'د پیرودونکي پیشګي پیسې پرتې دي — د تادیې یادونې ته اړتیا نشته',
      settledNoReminderNeeded: 'حساب خلاص دی — د تادیې یادونې ته اړتیا نشته',
      reportPdfBtn: 'راپور (PDF)',
      importPdfBtn: 'PDF راوړل',
      shareImageBtn: 'انځور ولېږئ',
      preparingImage: 'چمتو کېږي...',
      reminderBtn: 'یادونه',
      callBtn: 'زنګ',
      smsBtn: 'پیغام',
      changeDueDateBtn: 'د تادیې نېټه بدلول',
      editBillBtn: 'بل سمول',
      editPlanLink: 'بدلول',
      setDueDateBtn: 'نېټه وټاکئ',
      monthlyPlanLabel: 'میاشتنۍ قسط',
      nextDueDateLabel: 'راتلونکې نېټه',
      udhaarDueDateLabel: 'د پور تادیې نېټه',
      noPlanSet: 'نه دی ټاکل شوی',
      combinedPlanEven: (total, months, monthly) =>
        `ټول باقي ${total} | ${months} میاشتې (${months} × ${monthly})`,
      combinedPlanWithLast: (total, months, monthly, last) =>
        `ټول باقي ${total} | ${months} میاشتې × ${monthly} | وروستۍ قسط ${last}`,
      combinedPlanSingle: (total, amount) =>
        `ټول باقي ${total} | 1 قسط ${amount}`,
      activePlansHeading: (count) => `فعال د قسطونو پلانونه (${count})`,
      savedPlanLabel: 'خوندي پلان',
      planRemainingLabel: 'پاتې',
      planMonthsLeft: (months) => (months === 1 ? '1 میاشت پاتې' : `${months} میاشتې پاتې`),
      unplannedDebtLabel: 'بې پلانه باقي',
      planModalTitle: 'د قسط پلان او نېټه',
      udhaarDueDateModalTitle: 'د تادیې نېټه',
      planSelectLabel: 'پلان وټاکئ',
      planMonthlyInputLabel: 'میاشتنۍ قسط (PKR)',
      planDueDateInputLabel: 'پاتې قسطونه پیل کېږي له',
      udhaarDueDateInputLabel: 'د تادیې نېټه',
      planClearDueDate: 'نېټه پاکه کړئ',
      overdueSinceLine: (amount, date) => `ناوخته: ${amount}، له ${date} څخه`,
      dueTodayAmountLine: (amount) => `د نن قسط: ${amount}`,
      entriesHeading: (count) => `د کھاتې لیکې (${count})`,
      noEntries: 'تر اوسه هیڅ لیکه نشته. لاندې "ما ورکړل" یا "ما ترلاسه کړل" کیکاږئ.',
      entryGaveInstallment: 'ما ورکړل (په قسط)',
      entryGaveCash: 'نغد پلور (باقي بدل نه شو)',
      entryGaveUdhaar: 'ما ورکړل (پور)',
      udhaarLabel: 'پور',
      udhaarSingleLabel: 'یو ځل تادیه',
      udhaarDueLabel: 'نېټه',
      entryGot: 'ما ترلاسه کړل',
      entryAdvance: 'پیشګي ترلاسه شوه',
      runningBalanceLabel: 'باقي',
      iGaveBtn: 'ما ورکړل',
      iGotBtn: 'ما ترلاسه کړل',
      colDate: 'نېټه',
      colDetail: 'تفصیل',
      colGave: 'ورکړل',
      colGot: 'ترلاسه شول',
      colBalance: 'باقي',
      totalDueNowLabel: 'ټول باقي',
      phonePrefix: 'تلیفون:',
      cnicPrefix: 'CNIC:',
      addressPrefix: 'سیمه:',
      guarantorPrefix: 'ضامن:',
      deleteCustomerLabel: 'پیرودونکی لیرې کړئ',
      deleteTitle: 'د پیرودونکي کھاتہ لیرې شي؟',
      deleteMessage: (name) =>
        `آیا ډاډه یاست چې "${name}" او د هغه ټولې لیکې د تل لپاره لیرې کړئ؟ دا بیا نه شي راګرځېدای.`,
      deleteConfirmBtn: 'هو، لیرې یې کړئ',
      deleteEntryTitle: 'دا لیکه لیرې شي؟',
      deleteEntryMessage: 'دا لیکه لیرې شي؟ باقي به بیا حساب شي.',
      editEntryTitle: 'لیکه بدله کړئ',
      editEntryAmountLabel: 'مقدار / پیسې (PKR)',
      editEntryNoteLabel: 'توکی / یادښت (اختیاري)',
      editEntryDateLabel: 'نېټه',
      editEntryConfirmTitle: 'بدلونونه خوندي شي؟',
      editEntryConfirmMessage: (amount, date) =>
        `دا لیکه ${amount} پر نېټه ${date} بدله شي؟ باقي او د قسط پلان به بیا حساب شي.`,
      editEntryConfirmBtn: 'هو، خوندي یې کړئ',
      editEntryErrAmount: 'مهرباني وکړئ له صفر زیات مقدار ولیکئ.',
      noPhoneForCall: 'د زنګ وهلو لپاره لومړی د دې پیرودونکي شمېره زیاته کړئ.',
      receiptAction: 'رسید / بل',
      feedbackShared: 'د بیان انځور د لېږلو لپاره چمتو دی',
      feedbackDownloaded: 'د بیان انځور خوندي شو',
      printSubtitle: 'د پیرودونکي کھاتہ بیان',
      datePrefix: 'نېټه:',
      costNotEnteredBadge: 'بیه نه ده لیکل شوې',
      importedBadge: 'راوړل شوی',
      installmentsTag: 'قسطونه',
      khataSettledLine: 'کھاته خلاصه شوه',
      totalGaveLabel: 'ټول ورکړل',
      totalGotLabel: 'ټول ترلاسه شول',
      cashSalesNote: (amount) => `نغد پلور: ${amount}`,
      noDueDateSet: 'نېټه نه ده ټاکل شوې',
      overdueDetail: (days, missed) =>
        `${days} ${days === 1 ? 'ورځ' : 'ورځې'} ناوخته · ${missed} ${
          missed === 1 ? 'قسط' : 'قسطونه'
        } پاتې`,
    },

    gaveSheet: {
      title: 'ما ورکړل (سامان / پلور)',
      amountLabel: 'پیسې / مقدار (PKR)',
      amountPlaceholder: 'مثلاً: 10,000',
      noteLabel: 'توکی / یادښت (اختیاري)',
      notePlaceholder: 'مثلاً: ۳ جوړې جامې، د ګنډلو ماشین',
      entryDatePrefix: 'نېټه:',
      modeCash: 'نغد',
      modeCashDesc: 'باقي نه بدلېږي، په تاریخ کې خوندي کېږي',
      modeUdhaar: 'پور',
      modeUdhaarDesc: 'وروسته په یو ځل تادیه، باقي ته زیاتېږي',
      modeInstallments: 'قسطونه',
      modeInstallmentsDesc: 'پاتې پیسې د پیرودونکي باقي ته زیاتېږي',
      udhaarPromiseDateLabel: 'د وعدې نېټه (اختیاري)',
      udhaarNoPromiseDate: 'نېټه نشته',
      udhaarSetDateLink: 'نېټه وټاکئ',
      udhaarClearDateLink: 'نېټه پاکه کړئ',
      udhaarSummaryWithDate: (amount, date) => `پور ${amount} — نېټه ${date}`,
      udhaarSummaryNoDate: (amount) => `پور ${amount} — بې پلانه باقي ته زیات شو`,
      advanceLabel: 'پیشګي (اختیاري)',
      advancePlaceholder: '0',
      monthlyLabel: 'میاشتنۍ قسط (PKR)',
      monthlyPlaceholder: 'مثلاً: 500',
      liveSummaryEven: (remaining, months, regAmt) =>
        `پاتې ${remaining} | ${months} × ${regAmt}`,
      liveSummaryMulti: (remaining, months, regCount, regAmt, lastAmt) =>
        `پاتې ${remaining} | ${months} میاشتې | ${regCount} × ${regAmt} + وروستۍ ${lastAmt}`,
      liveSummarySingle: (remaining, amount) =>
        `پاتې ${remaining} | 1 × ${amount}`,
      liveSummaryPaidFull: 'پیشګي پوره ده — پاتې باقي صفر دی',
      longPlanWarning: (months, years, remMonths) =>
        remMonths > 0
          ? `دا ${months} میاشتې (${years} کاله ${remMonths} میاشتې) وخت نیسي. مهرباني وکړئ پیسې او قسط وګورئ.`
          : `دا ${months} میاشتې (${years} کاله) وخت نیسي. مهرباني وکړئ پیسې او قسط وګورئ.`,
      previousBalanceNotice: (prev, added, total) =>
        `پخوانی باقي ${prev} + نوی ${added} = ټول باقي ${total}`,
      firstDueDatePrefix: 'لومړۍ نېټه:',
      changeDateLink: 'نېټه بدله کړئ',
      hideDateLink: 'سمه ده',
      saveCashBtn: 'نغد پلور خوندي کړئ',
      saveUdhaarBtn: 'پور خوندي کړئ',
      saveInstallmentBtn: 'د قسط پلور خوندي کړئ',
      editHeaderTitle: (amount, name) => `د بل سمون · Rs. ${amount} · ${name}`,
      saveChangesBtn: 'بدلونونه خوندي کړئ',
      saleTypeLockedHint: 'د سمون پر مهال د پلور ډول نه شي بدلېدلای',
      errAmountRequired: 'مهرباني وکړئ له صفر زیاتې پیسې ولیکئ.',
      errAdvanceTooHigh: 'پیشګي له ټول مقدار څخه زیاته نه شي کېدای.',
      errMonthlyRequired: 'مهرباني وکړئ میاشتنۍ قسط ولیکئ.',
      costPriceLabel: 'د اخیستلو بیه (د ګټې حساب لپاره، اختیاري)',
      costPricePlaceholder: 'مثلاً: 7,500',
      profitPreview: (profit) => `اټکل شوې ګټه: ${profit}`,
      headerLiveTitle: (amount, name) => `تاسو ${name} ته Rs. ${amount} ورکړل`,
      addNotePrompt: 'توکی / یادښت زیات کړئ',
      clearAmountAria: 'پیسې پاکې کړئ',
      moreDetailsLabel: 'نور تفصیل',
      noteRowLabel: 'یادښت',
      dateRowLabel: 'نېټه',
    },

    gotSheet: {
      title: 'ما ترلاسه کړل (تادیه)',
      currentBalanceLabel: 'اوسنی باقي:',
      amountLabel: 'ترلاسه شوې پیسې (PKR)',
      amountPlaceholder: 'مثلاً: 2,000',
      quickMonthlyBtn: (amt) => `میاشتنۍ (${amt})`,
      quickFullBtn: (amt) => `پوره باقي (${amt})`,
      noteLabel: 'یادښت (اختیاري)',
      notePlaceholder: 'مثلاً: میاشتنۍ قسط ترلاسه شو',
      methodLabel: 'د تادیې طریقه',
      dateLabel: 'نېټه:',
      changeDateLink: 'نېټه بدله کړئ',
      nextDueAdvanceHint: (newDate) => `راتلونکې نېټه به ${newDate} شي`,
      balanceAfterLabel: 'له تادیې وروسته باقي:',
      creditAfterLabel: 'له تادیې وروسته پیشګي:',
      overpayTitle: 'له باقي زیاتې پیسې',
      overpayMessage: (creditAmt) =>
        `دا پیسې له باقي څخه زیاتې دي. بیا هم خوندي شي؟ پیرودونکی به ${creditAmt} پیشګي ولري.`,
      overpayConfirmBtn: 'بیا هم خوندي کړئ',
      saveBtn: 'تادیه خوندي کړئ',
      errAmountRequired: 'مهرباني وکړئ له صفر زیاتې پیسې ولیکئ.',
      headerLiveTitle: (amount, name) => `تاسو له ${name} څخه Rs. ${amount} واخیستل`,
      addNotePrompt: 'یادښت زیات کړئ (اختیاري)',
    },

    billModal: {
      titleSale: 'د پلور بل',
      titlePayment: 'د تادیې رسید',
      savedSuccess: 'لیکه په بریالیتوب خوندي شوه',
      doneBtn: 'سمه ده',
      itemsLabel: 'توکي',
      itemNoteLabel: 'توکی / یادښت',
      previousBalance: 'پخوانی باقي',
      thisSale: 'دا پلور',
      paymentReceived: 'تادیه ترلاسه شوه',
      totalDueNow: 'ټول باقي',
      customerCredit: 'پیشګي / تاسو به ورکوئ',
      monthlyInstallmentLabel: 'میاشتنۍ قسط',
      remainingMonthsLabel: 'پاتې میاشتې',
      remainingMonthsCount: (months) =>
        `${months} ${months === 1 ? 'میاشت' : 'میاشتې'}`,
      remainingMonthsBreakdown: (regCount, monthly, totalMonths, lastDifferent) =>
        lastDifferent
          ? `${monthly} x ${regCount} + ${lastDifferent}`
          : `${monthly} x ${totalMonths}`,
      remainingMonthsValue: (months, monthly, lastDifferent) =>
        lastDifferent
          ? `${months} میاشتې (${monthly} x ${Math.max(1, months - 1)} + ${lastDifferent})`
          : `${months} میاشتې (${monthly} x ${months})`,
      nextDueDateLabel: 'راتلونکې نېټه',
      cashSaleNoBalanceChange: 'نغد پلور — د پیرودونکي باقي بدل نه شو',
      receiptLangLabel: 'د رسید او واټس اپ ژبه:',
      shareImageBtn: 'انځور ولېږئ',
      shareImageShort: 'انځور',
      sharePdfShort: 'PDF',
      downloadImageBtn: 'انځور خوندي کړئ',
      sendWhatsAppBtn: 'پر واټس اپ ولېږئ',
      sendWhatsAppShort: 'واټس اپ',
      preparingReceipt: 'رسید جوړېږي...',
      feedbackShared: 'رسید د لېږلو لپاره چمتو دی',
      feedbackDownloaded: 'د رسید انځور خوندي شو',
      paperSizeLabel: 'د کاغذ / پرنټر اندازه:',
      paperA4: 'عادي A4',
      paper80mm: '80mm تھرمل',
      paper58mm: '58mm تھرمل',
      printPdfBtn: 'پرنټ / PDF خوندي کړئ',
      printPdfShort: 'پرنټ / PDF',
      invoiceBadgeSale: 'د پلور بل',
      invoiceBadgePayment: 'د تادیې رسید',
      colItem: 'توکی',
      colQtyRate: 'شمېر × بیه',
      colTotal: 'مجموعه',
      thermalPrinterTitle: 'د تھرمل پرنټر پیوستون',
      connectBluetoothBtn: 'بلوټوت پرنټر ونښلوئ',
      connectUsbBtn: 'USB / سیریل پرنټر',
      disconnectPrinterBtn: 'قطع کول',
      printThermalBtn: 'پر تھرمل پرنټر چاپ کړئ',
      printingThermalBtn: 'چاپ کېږي...',
      printerConnectedStatus: (name) => `ونښلول شو: ${name}`,
      printerUnsupportedFallback:
        'په دې براوزر کې مستقیم بلوټوت/USB پرنټر نه کار کوي. پورته 58mm یا 80mm وټاکئ او "پرنټ / PDF" یا "انځور ولېږئ" وکاروئ.',
      printerNoWritableService:
        'په دې پرنټر کې د چاپ سمه طریقه ونه موندل شوه. مهرباني وکړئ "پرنټ / PDF" وکاروئ.',
      printerConnectFailed: 'له پرنټر سره اړیکه ونه نیول شوه. وګورئ چې پرنټر روښانه دی او بیا هڅه وکړئ.',
      printerPrintSuccess: 'تھرمل پرنټر ته ولېږل شو',
      printerPrintFailed: 'تھرمل چاپ ناکام شو. "پرنټ / PDF" یا "انځور ولېږئ" وکاروئ.',
      printFallbackToImage: 'دلته پرنټ ممکن نه دی — د رسید انځور جوړېږي',
    },

    itemsSheet: {
      rowLabel: 'توکي زیات کړئ',
      rowEmptyHint: 'اختیاري',
      rowSummary: (count, total) =>
        `${count} ${count === 1 ? 'توکی' : 'توکي'} · ${total}`,
      moreItemsSuffix: (extra) => `+${extra} نور`,
      title: 'توکي زیات کړئ',
      itemNameLabel: 'د توکي نوم',
      itemNamePlaceholder: 'مثلاً: د لان جوړه',
      qtyLabel: 'شمېر / اندازه',
      unitPriceLabel: 'د یوې بیه',
      lineTotalLabel: 'مجموعه',
      addAnotherBtn: 'بل توکی زیات کړئ',
      useTotalBtn: (total) => `دا مجموعه وکاروئ (${total})`,
      saveItemsBtn: 'سمه ده',
      grandTotalLabel: 'د توکو مجموعه',
      removeItemAria: 'توکی لیرې کړئ',
      errEmptyItems: 'لږ تر لږه یو توکی له شمېر او بیې سره ولیکئ.',
      mismatchTitle: 'مقدار د توکو له مجموعې سره توپیر لري',
      mismatchInline: (entered, itemsTotal) =>
        `یادونه: ستاسو لیکلې پیسې (${entered}) د توکو له مجموعې (${itemsTotal}) سره توپیر لري.`,
      mismatchBody: (entered, itemsTotal) =>
        `تاسو ${entered} لیکلي، خو د توکو مجموعه ${itemsTotal} ده. آیا بیا هم خوندي شي؟`,
      useItemsTotalBtn: (itemsTotal) => `د توکو مجموعه وکاروئ (${itemsTotal})`,
      saveAnywayBtn: 'بیا هم خوندي کړئ',
      pickFromStockBtn: 'سټاک',
      stockPickerTitle: 'له سټاک څخه توکی وټاکئ',
      stockSearchPlaceholder: 'نوم، شرکت، سایز یا کټګوري ولټوئ...',
      noStockMatches: 'کوم برابر سټاک توکی ونه موندل شو.',
      availableLabel: (qty, unit) => `شته: ${qty}${unit ? ` ${unit}` : ''}`,
      overStockWarning: (available, shortBy, unit) =>
        `یوازې ${available}${unit ? ` ${unit}` : ''} شته (${shortBy} کم) — بیا هم خوندي کولای شئ.`,
      unlinkStockAria: 'د سټاک تړاو لیرې کړئ',
      updatePurchasePriceLabel: 'د توکي د پیرود بیه تازه کړئ',
      newItemBtn: '+ نوی توکی',
      newItemTitle: 'نوی سټاک توکی',
      newItemNameRequired: 'د توکي نوم ولیکئ',
      newItemSizeOptional: 'سایز / پیک (اختیاري)',
      newItemSalePriceOptional: 'د پلور بیه (اختیاري)',
      newItemDuplicatePrompt: (name, size) =>
        `"${name}${size ? ` (${size})` : ''}" په دې کاروبار کې مخکې له مخکې شته.`,
      useExistingItemBtn: 'موجود وکاروئ',
      notAddedToStock: 'په سټاک کې ندی شامل',
      salePricePerUnitLabel: 'د پلور بیه / واحد (اختیاري)',
      salePriceBelowPurchaseWarning: 'د پلور بیه د پیرود له بیې کمه ده',
    },

    entryDetails: {
      title: 'د لیکې تفصیل',
      typeLabel: 'ډول',
      dateTimeLabel: 'نېټه او وخت',
      amountLabel: 'مقدار',
      advanceLabel: 'پیشګي',
      monthlyLabel: 'میاشتنۍ قسط',
      itemsLabel: 'توکي',
      noteLabel: 'یادښت',
      costPriceLabel: 'د اخیستلو بیه',
      methodLabel: 'د تادیې طریقه',
      receiptNoLabel: 'د رسید شمېره',
      balanceAfterLabel: 'له دې لیکې وروسته باقي',
      receiptBtn: 'رسید / بل',
      editBtn: 'بدلول',
      editBillBtn: 'بل سمول',
      deleteBtn: 'لیرې کول',
      typeCashSale: 'نغد پلور',
      typeUdhaarSale: 'پور',
      typeInstallmentSale: 'د قسط پلور',
      typePayment: 'تادیه ترلاسه شوه',
      typeAdvance: 'پیشګي تادیه',
      typePurchase: 'اخیستل',
      typeSupplierPayment: 'سوداګر ته تادیه',
    },

    privacy: {
      cardTitle: 'محرمیت',
      cardDesc: 'ستاسو معلومات څنګه خوندي پاتې کېږي — بې له سرور، بې له اعلاناتو.',
      openBtn: 'محرمیت وګورئ',
      pageTitle: 'محرمیت',
      intro: 'قسط کھاتہ داسې جوړ شوی چې ستاسو د کاروبار حسابونه په بشپړ ډول شخصي پاتې شي.',
      points: [
        {
          title: 'ستاسو معلومات ستاسو پر موبایل پاتې کېږي',
          body: 'ستاسو ټول کاروبارونه، پیرودونکي، سوداګر او حسابونه همدلته ستاسو پر موبایل خوندي دي.',
        },
        {
          title: 'بیک اپ یوازې ستاسو خپل Google Drive ته ځي',
          body: 'کله چې تاسو بیک اپ اخلئ، ستاسو معلومات یوازې ستاسو د Google Drive پټې فولډر (drive.appdata) ته ځي.',
        },
        {
          title: 'هیڅ سرور نشته',
          body: 'دا اپلیکېشن داسې کوم سرور نه لري چې ستاسو حسابونه راټول یا خوندي کړي.',
        },
        {
          title: 'هیڅ اعلانات نشته',
          body: 'په دې اپلیکېشن کې هیڅ اعلانات او هیڅ تعقیب کوونکي نشته.',
        },
        {
          title: 'جوړونکی ستاسو معلومات نه شي لیدلای',
          body: 'نه د اپلیکېشن جوړونکی او نه بل څوک ستاسو حسابونه یا بیک اپ لیدلای شي.',
        },
      ],
    },

    reports: {
      title: 'د کاروبار راپورونه',
      subtitle: 'د میاشتې وصولي، د کاروبار لنډیز او ناوخته پیرودونکي',
      monthLabel: 'میاشت:',
      yearLabel: 'کال:',
      monthlyCollectionTitle: (monthLabel) => `د میاشتې وصولي (${monthLabel})`,
      collectedLabel: 'وصول شوي',
      expectedMonthLabel: 'ټاکل شوې میاشتنۍ',
      collectionRateLabel: 'د وصولۍ فیصدي',
      methodsHeading: 'د تادیې طریقې له مخې',
      businessSummaryTitle: 'د کاروبار لنډیز',
      totalGaveInstallmentsLabel: 'ټول د قسط پلور (ما ورکړل)',
      totalGaveCashLabel: 'ټول نغد پلور',
      totalCollectedAllTimeLabel: 'ټوله وصولي (تر اوسه)',
      totalReceivableLabel: 'اوسنی ټول باقي',
      sixMonthsTitle: 'د تېرو ۶ میاشتو وصولي',
      defaultersHeading: (count) => `ناوخته پیرودونکي (${count})`,
      noDefaulters: 'اوس هیڅ ناوخته پیرودونکی نشته.',
      defaulterMeta: (daysLate, dueDate) => `${daysLate} ورځې ناوخته · نېټه ${dueDate}`,
      defaulterMissedMeta: (daysLate, missed, dueDate) =>
        `${daysLate} ${daysLate === 1 ? 'ورځ' : 'ورځې'} ناوخته · ${missed} پاتې · نېټه ${dueDate}`,
      monthlyPrefix: 'میاشتنۍ:',
      exportPdfBtn: 'PDF جوړول',
      shareImageBtn: 'انځور ولېږئ',
      shareWhatsAppBtn: 'د واټس اپ لنډیز',
      monthlyProfitTitle: 'د میاشتې ګټه، پلور او اخیستل',
      monthlyProfitLabel: 'د میاشتې ګټه',
      kpiProfitExplain: 'په ترلاسه شویو پیسو ګټه',
      kpiSalesExplain: 'د دې میاشتې د پلور مجموعه',
      salesWithoutCostExcluded: (count) =>
        `${count} پلورنه له ګټې ویستل شوي (بیه نه ده لیکل شوې)`,
      costNotEnteredForSales: (count) =>
        `د ${count} پلورنو د اخیستلو بیه نه ده لیکل شوې`,
      noCostSalesYet: 'د دې میاشتې د پلور د اخیستلو بیه نه ده لیکل شوې',
      saleMarkupProfitLabel: 'په وصول شویو پیسو ګټه',
      netSalesMinusPurchasesLabel: 'پلور منفي اخیستل (دا ګټه نه ده)',
      monthSalesLabel: 'د دې میاشتې پلور',
      monthPurchasesLabel: 'د دې میاشتې اخیستل',
      monthSupplierPaidLabel: 'سوداګرو ته تادیه (میاشت)',
      totalSalesAllTimeLabel: 'ټول پلور (تر اوسه)',
      totalPurchasesAllTimeLabel: 'ټول اخیستل (تر اوسه)',
      totalPayableLabel: 'سوداګرو ته ټول باقي',
      monthlyDueOverdueLabel: 'میاشتنۍ / ناوخته قسط',
      suppliersPayableHeading: (count) => `باقي لرونکي سوداګر (${count})`,
      noSuppliersPayable: 'سوداګرو ته کوم باقي نشته.',
      printMonthlyTitle: (monthLabel) => `میاشتنی مالي راپور — ${monthLabel}`,
      profitNoteMarkup:
        'دا ګټه د هغو پلورنو پر وصول شویو پیسو حساب شوې چې د اخیستلو بیه یې لیکل شوې ده.',
      profitNoteFallback:
        'هغه پلورنه چې د اخیستلو بیه یې نه وي لیکل شوې د ګټې په حساب کې نه راځي.',
      feedbackShared: 'د راپور انځور د لېږلو لپاره چمتو دی',
      feedbackDownloaded: 'د راپور انځور خوندي شو',
      periodThisMonth: 'دا میاشت',
      periodAllTime: 'ټول وخت',
      totalProfitBeforeExpensesLabel: 'ټوله ګټه (له لګښتونو مخکې)',
      totalSalesPeriodLabel: 'ټول پلور',
      totalPurchasesPeriodLabel: 'ټول اخیستل',
      salesWithoutCostAmountLine: (amount) =>
        `بې له لاګت پلور: ${amount} (په ګټه کې نه دي)`,
      noCostSalesPeriod: 'په دې موده کې د اخیستلو بیې والا پلور نشته',
    },

    stock: {
      title: 'سټاک / انوینټري',
      totalItems: (n) => `ټول جنسونه (${n})`,
      totalStockValue: 'د سټاک ټول ارزښت',
      tabAll: 'ټول جنسونه',
      tabLowStock: 'کم سټاک',
      tabLowStockCount: (n) => `کم سټاک (${n})`,
      searchPlaceholder: 'د توکي نوم، شرکت یا کټګورۍ وپلټئ...',
      addItemBtn: 'نوی جنس اضافه کړئ',
      editItemTitle: 'جنس سمول',
      addItemTitle: 'نوی جنس اضافه کړئ',
      nameLabel: 'د توکي نوم *',
      namePlaceholder: 'لکه: کاټن سوټ، شیمپو، وریجې',
      errNameRequired: 'مهرباني وکړئ د توکي نوم ولیکئ.',
      moreDetails: 'نور معلومات (شرکت، کټګوري، سایز)',
      lessDetails: 'لږ معلومات ښکاره کړئ',
      companyLabel: 'شرکت / نښه',
      companyPlaceholder: 'لکه: ګل احمد، یونی لیور',
      categoryLabel: 'کټګوري',
      categoryPlaceholder: 'کټګوري وټاکئ یا نوې ولیکئ',
      unitLabel: 'واحد',
      customUnitLabel: 'ځانګړی واحد',
      customUnitPlaceholder: 'لکه: متر، دانې او نور',
      sizeLabel: 'سایز / بسته',
      sizePlaceholder: 'لکه: XL، 1 کیلو، 500ml',
      openingQtyLabel: 'موجوده / پرانیستې شمېره',
      purchasePriceLabel: 'د پیرودلو بیه',
      salePriceLabel: 'د خرڅلاو بیه',
      lowStockLimitLabel: 'د کم سټاک خبرداري حد',
      lowStockLimitHint: 'له دې کم یا مساوي کې خبرداری (اصلي: 5)',
      soldQtyHint: (sold) => `په بلونو کې پلورل شوي: ${sold}`,
      purchasedQtyHint: (purchased) => `پیرود شوي: ${purchased}`,
      duplicateWarning: 'خبرداری: په همدې نوم، شرکت او سایز سره جنس دمخه شتون لري!',
      deleteItemConfirmTitle: 'جنس ړنګول؟',
      deleteItemConfirmMessage: (name) => `ایا تاسو ډاډه یاست چې "${name}" له سټاک څخه ړنګ کړئ؟`,
      itemSavedToast: 'جنس په بریالیتوب سره خوندي شو',
      itemDeletedToast: 'جنس له سټاک څخه ړنګ شو',
      emptyStockTitle: 'په سټاک کې هیڅ جنس نشته',
      emptyStockBody: 'د خپلو سوداګریزو توکو، نرخونو او موجود مقدار ثبتولو لپاره "نوی جنس اضافه کړئ" وټاکئ.',
      emptyLowStockTitle: 'هیڅ جنس کم سټاک نه دی',
      emptyLowStockBody: 'ماشاءالله ټول اجناس په مناسب مقدار کې شتون لري.',
      noSearchResults: (q) => `له "${q}" سره سمون خوري هیڅ جنس ونه موندل شو`,
      itemsCount: (n) => `${n} توکي`,
      statusNormal: 'سم',
      statusLow: 'کم سټاک',
      statusOut: 'ختم',
      expectedProfitBoxTitle: 'تمه کېدونکې ګټه که پاتې سټاک د خرڅلاو په بیه وپلورل شي',
      expectedProfitLabel: 'تمه کېدونکې ګټه',
      expectedLossLabel: 'تمه کېدونکی تاوان',
      stockValueAtSalePriceLabel: 'د خرڅلاو په بیه د سټاک ارزښت',
      expectedProfitSeparateNote: 'جلا اټکل — په اصلي ګټه کې نه جمع کېږي.',
      skippedMissingPriceNote: (count) =>
        `${count} توکي پریښودل شوي (د پیرودلو یا خرڅلاو بیه نشته)`,
      lossBadgeLabel: 'تاوان',
      lossPerItemNote: (amount) => `تمه کېدونکی تاوان: ${amount}`,
      lossItemsCountNote: (count) =>
        `د ${count} توکو د خرڅلاو بیه له پیرودلو کمه ده (تاوان شامل دی)`,
      noExpectedProfitItems: 'د تمه کېدونکې ګټې لپاره په توکو کې د پیرودلو او خرڅلاو بیې ولیکئ.',
      units: {
        pcs: 'Pieces (pcs)',
        suit: 'سوٹ (Suit)',
        meter: 'میتر (m)',
        than: 'تان (Than)',
        yards: 'ګز (yd)',
        kg: 'کیلوګرام (kg)',
        gm: 'ګرام (gm)',
        ltr: 'لیتر (ltr)',
        btl: 'بوتل (btl)',
        pkt: 'پاکټ (pkt)',
        box: 'بکس (Box)',
        dzn: 'درجن (dzn)',
        bdl: 'بنډل (bdl)',
        bags: 'بورۍ (Bags)',
        ctn: 'کارټن (ctn)',
        roll: 'رول (Roll)',
        lbs: 'پاونډ (lbs)',
      },
    },

    suppliers: {
      title: 'سوداګر او اخیستنې',
      totalPayableLabel: 'ټول باقي (ټول سوداګر)',
      totalPurchasesAllTimeLabel: 'ټول اخیستل (تر اوسه)',
      totalPurchasesMonthLabel: 'د دې میاشتې اخیستل',
      exportListPdfBtn: 'PDF جوړول',
      addNewBtn: 'نوی سوداګر',
      searchPlaceholder: 'د سوداګر نوم، تلیفون یا بازار ولټوئ...',
      filterAll: 'ټول',
      filterPayable: 'باقي لرونکي',
      emptyNone: 'تر اوسه سوداګر نه دی زیات شوی. لومړی سوداګر زیات کړئ.',
      emptyNoMatch: 'کوم سوداګر ونه موندل شو',
      addFromSearchBtn: (q) => `"${q}" د نوي سوداګر په توګه زیات کړئ`,
      settledLabel: 'خلاص',
      advanceLabel: 'پیشګي',
      youWillPay: 'ورکول دي',
      supplierAdvanceBadge: 'پیشګي',
      modalAddTitle: 'نوی سوداګر زیات کړئ',
      modalEditTitle: 'د سوداګر معلومات بدل کړئ',
      nameLabel: 'د سوداګر / عمده پلورونکي نوم',
      namePlaceholder: 'مثلاً: فیصل آباد کلات هول سیل',
      phoneLabel: 'تلیفون / واټس اپ (اختیاري)',
      phonePlaceholder: '0300-1234567',
      addressLabel: 'بازار / پته (اختیاري)',
      addressPlaceholder: 'مثلاً: اعظم مارکیټ، لاهور',
      notesLabel: 'یادښت (اختیاري)',
      notesPlaceholder: 'مثلاً: د لان او خدر جامې',
      errNameRequired: 'مهرباني وکړئ د سوداګر نوم ولیکئ.',
      totalPayableHeaderLabel: 'ټول باقي (تاسو یې ورکوئ)',
      totalPurchasedLabel: 'ټول اخیستل شوي',
      totalPaidLabel: 'ټول تادیه شوي',
      recordPurchaseBtn: 'اخیستنه ثبت کړئ',
      paySupplierBtn: 'سوداګر ته تادیه',
      purchaseSheetTitle: 'د مال اخیستنه ثبت کړئ',
      paymentSheetTitle: 'سوداګر ته تادیه ثبت کړئ',
      amountLabel: 'مقدار / پیسې (PKR)',
      amountPlaceholder: 'مثلاً: 50,000',
      notePurchaseLabel: 'د سامان / بل تفصیل (اختیاري)',
      notePurchasePlaceholder: 'مثلاً: ۴۰ جوړې جامې، بل نمبر 102',
      notePaymentLabel: 'یادښت / حواله (اختیاري)',
      notePaymentPlaceholder: 'مثلاً: بینک انتقال / نغد ورکړل شوي',
      methodLabel: 'د تادیې طریقه',
      dateLabel: 'نېټه',
      savePurchaseBtn: 'اخیستنه خوندي کړئ',
      savePaymentBtn: 'تادیه خوندي کړئ',
      errAmountRequired: 'مهرباني وکړئ له صفر زیات مقدار ولیکئ.',
      entryPurchase: 'مال اخیستل',
      entryPayment: 'سوداګر ته تادیه',
      colDate: 'نېټه',
      colDetail: 'تفصیل',
      colPurchase: 'اخیستل',
      colPaid: 'تادیه',
      colBalance: 'باقي',
      entriesHeading: (count) => `د سوداګر د کھاتې لیکې (${count})`,
      noEntries: 'تر اوسه هیڅ لیکه نشته. لاندې "اخیستنه ثبت کړئ" یا "سوداګر ته تادیه" کیکاږئ.',
      deleteSupplierLabel: 'سوداګر لیرې کړئ',
      deleteTitle: 'د سوداګر کھاتہ لیرې شي؟',
      deleteMessage: (name) =>
        `آیا ډاډه یاست چې "${name}" او د هغه ټولې لیکې د تل لپاره لیرې کړئ؟`,
      deleteConfirmBtn: 'هو، لیرې یې کړئ',
      deleteEntryTitle: 'دا لیکه لیرې شي؟',
      deleteEntryMessage: 'دا لیکه لیرې شي؟ باقي به بیا حساب شي.',
      editEntryTitle: 'لیکه بدله کړئ',
      whatsappSummaryBtn: 'د واټس اپ لنډیز',
      printSubtitle: 'د سوداګر کھاتہ بیان',
      pdfListTitle: 'د سوداګرو د باقي لیست',
      pdfColSupplier: 'سوداګر',
      pdfColPhone: 'تلیفون',
      pdfColPurchased: 'ټول اخیستل',
      pdfColPayable: 'باقي',
      totalPayableNowLabel: 'اوسنی ټول باقي',
      purchaseHeaderLiveTitle: (amount, name) => `له ${name} څخه Rs. ${amount} اخیستل`,
      paymentHeaderLiveTitle: (amount, name) => `تاسو ${name} ته Rs. ${amount} ورکړل`,
      addNotePrompt: 'د بل / توکي یادښت (اختیاري)',
    },

    calculator: {
      title: 'د بل او قسط کیلکولیټر',
      subtitle: 'پیشګي، ګټه، میاشتنۍ قسط او پوره مهالوېش پر یوه پاڼه حساب کړئ',
      customerLabel: 'پیرودونکی وټاکئ (اختیاري، کھاتې کې مستقیم خوندي کېدو لپاره)',
      noCustomerOption: 'یوازې کیلکولیټر (بې له پیرودونکي)',
      itemNoteLabel: 'د توکي / بل تفصیل',
      itemNotePlaceholder: 'مثلاً: ۵ جوړې جامې + د ګنډلو ماشین',
      itemAmountLabel: 'د نغدو بیه (PKR)',
      itemAmountPlaceholder: 'مثلاً: 30,000',
      downPaymentLabel: 'پیشګي (PKR)',
      downPaymentPlaceholder: 'مثلاً: 6,000',
      markupModeLabel: 'د ګټې حساب طریقه',
      modeFixedPkr: 'ثابتې روپۍ',
      modePercent: 'فیصدي (%)',
      modeTotalFinanced: 'ټول بل',
      markupPkrLabel: 'ګټه / اضافه (PKR)',
      markupPercentLabel: 'د ګټې فیصدي (%)',
      totalFinancedLabel: 'ټول د قسط بل (له پیشګي سره)',
      monthsLabel: 'د میاشتو شمېر',
      monthsPlaceholder: 'مثلاً: 6',
      firstDueDateLabel: 'لومړۍ نېټه',
      saleDateLabel: 'د پلور نېټه',
      monthlyInstallmentKpi: 'میاشتنۍ قسط',
      totalPayableKpi: 'ټول بل',
      totalMarkupKpi: 'ټوله ګټه',
      financedPrincipalKpi: 'په قسطونو پاتې',
      remainingAfterAdvanceLabel: 'له پیشګي وروسته',
      scheduleHeading: (months) => `د میاشتنیو قسطونو مهالوېش (${months} میاشتې)`,
      colNo: '#',
      colDueDate: 'نېټه',
      colAmount: 'مقدار',
      colRemaining: 'پاتې',
      emptyScheduleHint: 'د میاشتنۍ قسط او مهالوېش د کتلو لپاره بیه او میاشتې ولیکئ.',
      saveToCustomerBtn: 'د پیرودونکي په کھاتہ کې خوندي کړئ',
      selectCustomerToSaveHint: 'کھاتې کې د خوندي کولو لپاره پورته پیرودونکی وټاکئ.',
      printPdfBtn: 'پرنټ / PDF',
      shareImageBtn: 'انځور ولېږئ',
      shareWhatsAppBtn: 'پر واټس اپ ولېږئ',
      resetBtn: 'پاکول',
      errSelectCustomer: 'د دې پلور د خوندي کولو لپاره پیرودونکی وټاکئ.',
      errInvalidAmounts: 'مهرباني وکړئ سمه بیه ولیکئ.',
      errAdvanceTooHigh: 'پیشګي له ټول بل څخه زیاته نه شي کېدای.',
      errMonthsRequired: 'مهرباني وکړئ د میاشتو شمېر ولیکئ.',
      printSubtitle: 'د قسط بل او مهالوېش',
      feedbackShared: 'د مهالوېش انځور د لېږلو لپاره چمتو دی',
      feedbackDownloaded: 'د مهالوېش انځور خوندي شو',
      lastInstallmentNote: (lastAmt) => `وروستۍ قسط: ${lastAmt}`,
      customerBarLabel: 'پیرودونکی:',
      customerNone: 'پیرودونکی نه دی ټاکل شوی',
      selectCustomerBtn: 'وټاکئ',
      changeCustomerBtn: 'بدلول',
      clearCustomerBtn: 'پاکول',
      selectCustomerModalTitle: 'پیرودونکی وټاکئ',
      searchCustomerPlaceholder: 'نوم یا تلیفون ولټوئ...',
      monthlyInstallmentBig: 'میاشتنۍ قسط',
      totalBillShort: 'ټول بل',
      remainingShort: 'پاتې',
      monthsShort: 'میاشتې',
      myProfitShort: 'زما ګټه',
      costPriceRow: 'د سامان اصلي بیه',
      profitRow: 'ګټه',
      finalPriceRow: 'وروستۍ بیه',
      advanceRow: 'پیشګي (اختیاري)',
      monthlyRow: 'میاشتنۍ قسط',
      monthsRow: 'د میاشتو شمېر',
      switchRs: 'Rs.',
      switchPercent: '%',
      switchFinalPrice: 'وروستۍ بیه',
      calcByMonthsLink: 'د میاشتو پر حساب حسابول',
      calcByMonthlyLink: 'میاشتنۍ اندازه پخپله ولیکئ',
      breakdownEven: (months, monthly) => `${months} × ${monthly}`,
      breakdownWithLast: (reg, monthly, last) => `${reg} × ${monthly} + وروستۍ ${last}`,
      paidInFullLabel: 'پوره تادیه شو',
      noteCollapsedBtn: 'یادښت (اختیاري)',
      noteModalTitle: 'توکی / یادښت (اختیاري)',
      notePlaceholder: 'مثلاً: ۳ جوړې جامې',
      sendQuoteWhatsAppBtn: 'واټس اپ قیمت',
      saveToLedgerBtn: 'کھاتہ کې خوندي کړئ',
      keyNext: 'بل',
      keyClear: 'C',
      errCostOrTotal: 'لومړی اصلي بیه یا وروستۍ بیه ولیکئ.',
      errMonthlyOrMonths: 'میاشتنۍ قسط ولیکئ.',
      rsPrefix: 'Rs.',
      formulaTotalBill: 'ټول بل = اصلي بیه + ګټه',
      formulaRemaining: 'پاتې = ټول بل − پیشګي',
      formulaMonths: 'میاشتې = پاتې ÷ میاشتنۍ قسط',
      formulaMonthly: 'میاشتنۍ قسط = پاتې ÷ میاشتې',
      formulaMyProfit: 'زما ګټه = ټول بل − اصلي بیه',
      hideKeypadBtn: 'کیپډ پټ کړئ',
      showKeypadBtn: 'کیپډ وښايه',
    },

    settings: {
      title: 'ترتیبات او بیک اپ',
      subtitle: 'کاروبارونه، ژبه، Google Drive بیک اپ، CSV او پن لاک',
      sectionBackup: 'بیک اپ',
      sectionSecurity: 'امنیت',
      sectionApp: 'اپلیکېشن',
      sectionDangerZone: 'خطرناکه برخه',
      languageTitle: 'ژبه وټاکئ',
      languageDesc:
        'خپله خوښه ژبه وټاکئ. اردو او پښتو له ښي څخه چپ لوري ته (RTL) دي او Roman Urdu او English له چپ څخه ښي لوري ته (LTR).',
      urduFontTitle: 'د اردو فونټ',
      urduFontDesc:
        'د اردو لیکلو لپاره نستعلیق یا ساده فونټ وټاکئ. پښتو تل روښانه نسخ فونټ کاروي.',
      urduFontNastaliq: 'نستعلیق',
      urduFontSimple: 'ساده',
      colorThemeTitle: 'د رنګ تیم',
      colorThemeDesc: 'خپل خوښ رنګ وټاکئ. ناوخته سور، نننی زیړ او ترلاسه شوي شین پاتې کېږي.',
      themeMulticolor: 'څو رنګه',
      themeCalmBlue: 'ارام نیلي',
      themeSoftGreen: 'نرم شین',
      themeLocalOnlyNote: 'دا یوازې پر دې موبایل خوندي کېږي او Google Drive ته نه ځي.',
      driveTitle: 'Google Drive سنک او بیک اپ',
      signOutBtn: 'بندول',
      switchAccountBtn: 'بل Google اکاونټ',
      connectedAccountLabel: 'نښلول شوی Google اکاونټ:',
      notConnectedAccount: 'تر اوسه کوم Google اکاونټ نه دی نښلول شوی',
      driveDesc:
        'ستاسو ټول کاروبارونه او بټوه ستاسو د Google Drive پټې فولډر (drive.appdata) کې خوندي همغږي کېږي تر څو موبایل او کمپیوټر تازه پاتې شي.',
      clientIdMissingNote:
        'په دې نسخه کې Google Drive سنک نشته. مهرباني وکړئ CSV بیک اپ وکاروئ.',
      lastBackupLabel: 'وروستۍ همغږي:',
      entriesSinceLabel: 'له وروستي سنک وروسته بدلونونه:',
      persistentStorageLabel: 'خوندي حافظه:',
      storageGranted: 'خوندي ده (منظور شوې)',
      storageStandard: 'عادي',
      storageUnsupported: 'د براوزر تر ادارې لاندې',
      iosStorageWarningTitle: 'د آیفون د حافظې خبرداری',
      iosStorageWarningBody:
        'دا اپلیکېشن اوس په Safari براوزر کې خلاص دی. آیفون کېدای شي ځايي معلومات لیرې کړي، نو پر سکرین یې انسټال کړئ او بیک اپ اخلئ.',
      iosStandaloneDriveNote:
        'پر آیفون هوم سکرین کې Google سائن ان پوره صفحه پرانیزي او بیا بیرته راګرځي.',
      exportCsvShareHint:
        'Export یو CSV فایل ښکته کوي او "CSV ولېږئ" (یوازې موبایل) فایل شریکوي.',
      backupNowBtn: 'اوس سنک کړئ',
      restoreDriveBtn: 'له Drive څخه راوړل',
      syncStatusLabel: 'د سنک حالت:',
      syncStatusReady: 'سنک ته چمتو دی',
      remind20Label: 'له هرو ۲۰ بدلونونو وروسته د سنک یادونه وښايه',
      autoSyncLabel: 'اتومات سنک (Google Drive)',
      autoSyncDesc: 'کله چې چالان وي، د خلاصولو، انټرنیټ راتلو او له بدلون شاوخوا ۳۰ ثانیو وروسته اتومات سنک کېږي.',
      encryptionTitle: 'د بیک اپ پټ نوم (AES-GCM)',
      encryptionWarning:
        'مهم خبرداری: که د بیک اپ پټ نوم هېر کړئ، نو پټ شوی بیک اپ به هیڅکله خلاص نه شي. په خوندي ځای کې یې ولیکئ.',
      encryptionActive: 'د بیک اپ قفل فعال دی (AES-256-GCM + PBKDF2)',
      removePasswordBtn: 'د بیک اپ پټ نوم لیرې کړئ',
      newPasswordPlaceholder: 'نوی پټ نوم (لږ تر لږه ۴ توري)',
      confirmPasswordPlaceholder: 'پټ نوم بیا ولیکئ',
      savePasswordBtn: 'پټ نوم خوندي کړئ',
      csvTitle: 'Excel (CSV) بیک اپ — بې له Google',
      csvDesc:
        'ټول کاروبارونه، پیرودونکي او حسابونه د CSV فایل په توګه وباسئ یا بیرته راوړئ.',
      exportCsvBtn: 'CSV فایل وباسئ',
      shareCsvBtn: 'CSV ولېږئ',
      importCsvBtn: 'له CSV څخه راوړئ',
      pinTitle: '۴ عددي پن لاک',
      pinDesc: 'د اپلیکېشن خلاصولو پر مهال د ۴ عددي پن غوښتنه وکړئ.',
      pinActiveText: 'پن لاک اوس چالان دی.',
      disablePinBtn: 'پن لاک بند کړئ',
      pinPlaceholder: '۴ عددي پن',
      pinConfirmPlaceholder: 'پن بیا ولیکئ',
      enablePinBtn: 'پن لاک چالان کړئ',
      thermalOptionTitle: 'پر رسید د تھرمل پرنټر تڼۍ وښايه',
      thermalOptionDesc:
        'که بلوټوت یا USB تھرمل پرنټر کاروئ نو دا چالان کړئ. که بند وي، عادي پرنټ / PDF به بیا هم کار کوي.',
      thermalOptionOn: 'چالان دی',
      thermalOptionOff: 'پټ دی',
      pwaTitle: 'پر موبایل انسټال (PWA)',
      pwaDesc:
        'پرته له Play Store یا App Store مستقیم له براوزر انسټالېږي او بشپړ آفلاین کار کوي.',
      resetTitle: 'ټول معلومات پاکول / نوی پیل',
      resetDesc:
        'په دې موبایل کې ټول کاروبارونه، پیرودونکي، سوداګر او حسابونه پاکوي. ستاسو Google Drive بیک اپ نه لیرې کېږي.',
      resetBtn: 'ټول معلومات پاکول / نوی پیل',
      resetStep1Title: 'ټول ځايي معلومات پاک شي؟ (۱ له ۲)',
      resetStep1Body: (businesses, customers, suppliers) =>
        `په دې سره به ${businesses} کاروبارونه، ${customers} پیرودونکي، ${suppliers} سوداګر او ټول حسابونه له دې موبایل پاک شي. لومړی بیک اپ واخلئ.`,
      resetStep1ContinueBtn: 'دوام ورکړئ',
      resetStep2Title: 'وروستۍ تاییدي (۲ له ۲)',
      resetStep2Body:
        'آیا بشپړ ډاډه یاست چې ټول معلومات پاک کړئ او له سره پیل وکړئ؟ دا بیا نه شي راګرځېدای.',
      resetStep2TypePrompt: 'د تایید لپاره لاندې کټ مټ RESET ولیکئ:',
      resetStep2Placeholder: 'RESET ولیکئ',
      resetStep2ConfirmBtn: 'هو، ټول پاک کړئ',
      csvConfirmTitle: 'له CSV معلومات بیرته راوړئ؟',
      csvConfirmBody: (businesses, custs, entries) =>
        `په دې فایل کې ${businesses} کاروبارونه، ${custs} پیرودونکي او ${entries} لیکې دي. اوسني معلومات به بدل شي.`,
      csvConfirmBtn: 'هو، بیرته راوړئ',
      digiKhataTitle: 'د DigiKhata JSON راوړل',
      digiKhataDesc:
        'د DigiKhata له JSON فایل څخه پیرودونکي او سوداګر ستاسو اوسني کاروبار ته په خوندي ډول یوځای کوي.',
      digiKhataPickFileBtn: 'JSON فایل وټاکئ',
      digiKhataPasteBtn: 'JSON ولګوئ',
      digiKhataPasteTitle: 'د DigiKhata JSON دلته ولګوئ',
      digiKhataPastePlaceholder: 'پوره JSON دلته ولګوئ...',
      digiKhataParseBtn: 'وګورئ او تایید کړئ',
      digiKhataConfirmTitle: 'د DigiKhata معلومات یوځای شي؟',
      digiKhataTargetLabel: 'مطلوب کاروبار:',
      digiKhataCustomersLabel: 'پیرودونکي:',
      digiKhataDebitLabel: 'ټول ورکړي:',
      digiKhataCreditLabel: 'ټول ترلاسه شوي:',
      digiKhataReceivableLabel: 'خالص باقي:',
      digiKhataSuppliersLabel: 'سوداګر:',
      digiKhataPayableLabel: 'سوداګرو ته باقي:',
      digiKhataSettledNote: (custSettled, supSettled) =>
        `خلاص حسابونه شامل دي: ${custSettled} پیرودونکي، ${supSettled} سوداګر`,
      digiKhataMatchDiff: 'مهرباني وکړئ له یوځای کولو مخکې لاندې مجموعې وګورئ',
      digiKhataSafeNote:
        'خوندي یوځای کول: نور کاروبارونه او د بټوې معلومات نه بدلېږي او نه لیرې کېږي.',
      digiKhataNoTargetError:
        'هیڅ فعال کاروبار ونه موندل شو. لومړی یو کاروبار جوړ یا وټاکئ.',
      digiKhataConfirmBtn: 'هو، خوندي یوځای کړئ',
    },

    whatsappModal: {
      title: 'د واټس اپ پیغام ولېږئ',
      messageLangLabel: 'د پیغام ژبه وټاکئ:',
      messagePreviewLabel: 'پیغام (له لېږلو مخکې یې بدلولی شئ):',
      recipientLabel: 'اخیستونکی:',
      noPhonePickInWhatsApp: 'شمېره خوندي نه ده — په واټس اپ کې اړیکه وټاکئ',
      openWhatsAppBtn: 'په واټس اپ کې خلاص کړئ',
    },

    whatsappTemplates: {
      reminder: (p) => {
        const lines = [
          'السلام علیکم',
          p.customerName,
          '',
          p.isOverdue
            ? 'د تادیې یادونه - ستاسو قسط ناوخته شوی دی'
            : 'د حساب دوستانه یادونه',
          '',
        ];
        if (p.overdueAmount) {
          lines.push(
            p.overdueSinceDate
              ? `ناوخته: ${p.overdueAmount}، له ${p.overdueSinceDate} څخه`
              : `ناوخته: ${p.overdueAmount}`
          );
        }
        if (p.dueTodayAmount) {
          lines.push(`د نن قسط: ${p.dueTodayAmount}`);
        }
        lines.push(`ټول باقي: ${p.totalBalance}`);
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('مهرباني وکړئ پر وخت تادیه وکړئ. مننه');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      bill: (p) => {
        const lines = [
          'السلام علیکم',
          p.customerName,
          '',
          p.isCashSale
            ? 'د نغد پلور لنډیز'
            : p.thisSale
              ? 'د پلور / کھاتې بل'
              : 'د تادیې رسید',
          p.date,
        ];
        if (p.receiptNo) {
          lines.push(`د رسید شمېره: ${p.receiptNo}`);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('توکي:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        if (p.itemNote) {
          lines.push(`توکی: ${p.itemNote}`);
        }
        lines.push('');
        if (p.previousBalance !== undefined) {
          lines.push(`پخوانی باقي: ${p.previousBalance}`);
        }
        if (p.thisSale !== undefined) {
          lines.push(`دا پلور: ${p.thisSale}`);
        }
        if (p.paymentReceived !== undefined) {
          lines.push(`تادیه ترلاسه شوه: ${p.paymentReceived}`);
        }
        lines.push(
          p.isCredit
            ? `پیشګي / تاسو به ورکوئ: ${p.totalDueNow}`
            : `ټول باقي: ${p.totalDueNow}`
        );
        if (p.planLines && p.planLines.length > 0) {
          lines.push('');
          for (const planLine of p.planLines) {
            lines.push(planLine);
          }
        }
        if (p.nextPaymentLine) {
          lines.push('');
          lines.push(p.nextPaymentLine);
        }
        lines.push('');
        lines.push('مننه');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        if (p.shopAddress) lines.push(p.shopAddress);
        return lines.join('\n');
      },
      supplierSummary: (p) => {
        const lines = [
          'السلام علیکم',
          p.supplierName,
          '',
          'د سوداګر د کھاتې لنډیز',
          p.date,
          '',
          'ټول اخیستل شوي:',
          p.totalPurchased,
          'ټول تادیه شوي:',
          p.totalPaid,
          p.isAdvance ? 'پیشګي:' : 'اوسنی ټول باقي:',
          p.payableNow,
        ];
        if (p.lastEntryLine) {
          lines.push('');
          lines.push(p.lastEntryLine);
        }
        if (p.itemLines && p.itemLines.length > 0) {
          lines.push('توکي:');
          for (const itemLine of p.itemLines) {
            lines.push(itemLine);
          }
        }
        lines.push('');
        lines.push('مننه');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      schedule: (p) => {
        const lines = ['السلام علیکم'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('د قسط بل او مهالوېش');
        if (p.itemNote) {
          lines.push('توکی / یادښت:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('ټول بل:');
        lines.push(p.totalPayable);
        lines.push('پیشګي:');
        lines.push(p.advance);
        lines.push('میاشتنۍ قسط:');
        lines.push(p.monthlyInstallment);
        lines.push('ټولې میاشتې:');
        lines.push(String(p.months));
        if (p.lastInstallment) {
          lines.push('وروستۍ قسط:');
          lines.push(p.lastInstallment);
        }
        lines.push('لومړۍ نېټه:');
        lines.push(p.firstDueDate);
        lines.push('');
        lines.push('مننه');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
      monthlyReport: (p) => {
        const lines = [
          p.shopName,
          '',
          'میاشتنی مالي لنډیز',
          p.monthLabel,
          '',
          'د میاشتې ګټه:',
          p.monthlyProfit,
          'د میاشتې پلور:',
          p.monthSales,
          'د میاشتې اخیستل:',
          p.monthPurchases,
          'د میاشتې وصولي:',
          p.monthCollection,
          '',
          'ټول باقي (پیرودونکي):',
          p.totalReceivable,
          'سوداګرو ته باقي:',
          p.totalPayable,
          'ناوخته قسطونه:',
          p.overdueTotal,
        ];
        if (p.shopPhone) {
          lines.push('');
          lines.push(p.shopPhone);
        }
        return lines.join('\n');
      },
      calculatorQuote: (p) => {
        const lines = ['السلام علیکم'];
        if (p.customerName) lines.push(p.customerName);
        lines.push('');
        lines.push('د قسط قیمت');
        if (p.itemNote) {
          lines.push('توکی / یادښت:');
          lines.push(p.itemNote);
        }
        lines.push('');
        lines.push('ټول بل:');
        lines.push(p.totalBill);
        lines.push('پیشګي:');
        lines.push(p.advance);
        lines.push('میاشتنۍ قسط:');
        lines.push(p.monthlyInstallment);
        lines.push('میاشتې:');
        lines.push(p.monthsText);
        lines.push('');
        lines.push('مننه');
        lines.push(p.shopName);
        if (p.shopPhone) lines.push(p.shopPhone);
        return lines.join('\n');
      },
    },

    canvasReceipt: {
      subtitlePayment: (phone) => (phone ? `د تادیې رسید  ·  ${phone}` : 'د تادیې رسمي رسید'),
      subtitleBill: (phone) => (phone ? `د کھاتې بل  ·  ${phone}` : 'د پلور او کھاتې بل'),
      receiptNo: (no) => `د رسید شمېره: ${no}`,
      date: (d) => `نېټه: ${d}`,
      paidHeading: 'تادیه ترلاسه شوه',
      saleHeading: 'ما ورکړل (پلور)',
      cashSaleHeading: 'نغد پلور',
      customerName: 'د پیرودونکي نوم',
      phone: 'تلیفون',
      items: 'توکي',
      itemNote: 'توکی / یادښت',
      method: 'د تادیې طریقه',
      previousBalance: 'پخوانی باقي',
      thisSale: 'دا پلور',
      paymentReceived: 'تادیه ترلاسه شوه',
      totalDueNow: 'ټول باقي',
      customerCredit: 'پیشګي / تاسو به ورکوئ',
      monthlyInstallment: 'میاشتنۍ قسط',
      remainingMonths: 'پاتې میاشتې',
      installmentPlan: 'قسطونه',
      nextDueDate: 'راتلونکې نېټه',
      footer: 'ستاسو له باوره مننه — کمپیوټري رسید',
    },

    canvasLedger: {
      subtitle: 'د پیرودونکي د کھاتې بیان',
      date: (d) => `نېټه: ${d}`,
      phone: (p) => `تلیفون: ${p}`,
      monthlyPlan: (amt, due) =>
        due ? `میاشتنۍ: ${amt}  ·  راتلونکې نېټه: ${due}` : `میاشتنۍ: ${amt}`,
      colDate: 'نېټه',
      colDetail: 'تفصیل',
      colGave: 'اخیستل',
      colGot: 'تادیه',
      colBalance: 'باقي',
      entryPurchaseCash: 'نغد اخیستل (باقي بدل نه شو)',
      entryPurchaseInstallment: 'اخیستل (په قسط)',
      entryPurchaseUdhaar: 'اخیستل (پور)',
      entryPayment: 'تادیه',
      totalDueNow: 'ټول باقي',
      noEntries: 'تر اوسه هیڅ لیکه نشته.',
      moreEntriesNote: (count) => `پخوانۍ ${count} لیکې په PDF راپور کې وګورئ`,
    },

    modals: {
      restoreTitle: 'دا Drive فایل یوځای شي؟',
      latestFound: 'ټاکل شوی فایل:',
      dateLabel: 'نېټه:',
      sizeLabel: 'اندازه:',
      availableBackups: (count) => `شته سنک او بیک اپ فایلونه (${count}):`,
      overwriteWarning:
        'هوښیار یوځای کول: د Drive او دې موبایل معلومات د نوي بدلون له مخې یوځای کېږي (لیرې شوي شیان لیرې پاتې کېږي).',
      confirmRestoreBtn: 'هو، یوځای او سنک کړئ',
      restoringBtn: 'یوځای کېږي...',
      decryptTitle: 'د بیک اپ پټ نوم ولیکئ',
      decryptBody:
        'دا سنک / بیک اپ فایل په AES-GCM قفل شوی دی. د خلاصولو او یوځای کولو لپاره پټ نوم ولیکئ.',
      decryptPlaceholder: 'د بیک اپ پټ نوم',
      decryptSubmitBtn: 'خلاص او سنک کړئ',
      decryptingBtn: 'خلاصېږي...',
      pruneTitle: 'زاړه بیک اپ فایلونه لیرې شي؟',
      pruneBody: (count) =>
        `ستاسو وروستي ۵ بیک اپونه په Google Drive کې خوندي دي. ${count} زاړه فایلونه لیرې شي؟`,
      pruneConfirmBtn: 'هو، زاړه لیرې کړئ',
      pruneKeepBtn: 'پریږدئ یې',
      driveFallbackTitle: 'د Google سائن ان بشپړ نه شو',
      driveFallbackSuggestion:
        'پروا مه کوئ — تاسو همدا اوس بې له Google څخه د Excel (CSV) فایل بیک اپ اخیستلای شئ.',
      driveFallbackCsvBtn: 'اوس CSV بیک اپ واخلئ',
      driveFallbackOpenSettingsBtn: 'د بیک اپ ترتیبات خلاص کړئ',
      driveFallbackTryAgainBtn: 'له Google بیا هڅه وکړئ',
      driveFallbackIosHint:
        'د آیفون لارښوونه: که په هوم سکرین کې Google سائن ان خلاص نه شي، CSV بیک اپ وکاروئ.',
    },

    toasts: {
      dbLoadError: 'د ځايي ډیټابیس په خلاصولو کې تېروتنه.',
      businessCreated: 'نوی کاروبار زیات شو',
      businessUpdated: 'د کاروبار معلومات بدل شول',
      businessDeleted: 'کاروبار لیرې شو',
      businessSwitched: (name) => `${name} ته بدل شو`,
      customerAdded: 'نوی پیرودونکی زیات شو',
      customerUpdated: 'پیرودونکی تازه شو',
      customerDeleted: 'پیرودونکی او کھاتہ لیرې شول',
      entrySaved: 'لیکه خوندي شوه',
      entryUpdated: 'لیکه بدله شوه',
      entryDeleted: 'لیکه لیرې شوه',
      planUpdated: 'د قسط پلان تازه شو',
      allDataReset: 'ټول ځايي معلومات پاک شول — د نوي پیل لپاره چمتو دی',
      driveAccountConnected: (account) => `نښلول شوی Google اکاونټ: ${account}`,
      backupEncryptedSuccess: 'له Google Drive سره سنک شو (قفل شوی)!',
      backupSuccess: 'له Google Drive سره دوه اړخیزه سنک بشپړ شو!',
      backupError: 'سنک ناکام شو. مهرباني وکړئ بیا هڅه وکړئ.',
      syncSkippedUnreadableDuplicates: (count) =>
        `سنک بشپړ شو، خو ${count} فایلونه ونه لوستل شول او پرته له لیرې کولو خوندي پاتې شول.`,
      prunedSuccess: (count) => `${count} زاړه بیک اپونه لیرې شول (وروستي ۵ خوندي دي)`,
      pruneError: 'زاړه بیک اپونه لیرې نه شول.',
      noBackupFound: 'په Google Drive کې کوم سنک یا بیک اپ فایل ونه موندل شو.',
      driveConnectError: 'له Google Drive سره اړیکه ونه نیول شوه.',
      restoreSuccess: 'د Drive معلومات په بریالیتوب یوځای او سنک شول!',
      restoreError: 'د Drive معلومات یوځای نه شول.',
      wrongDecryptPassword: 'پټ نوم غلط دی',
      csvRestored: 'ټول معلومات له CSV څخه په بریالیتوب راغلل!',
      csvExported: 'فایل ښکته شو. خپل Downloads فولډر وګورئ.',
      csvShared: 'CSV بیک اپ د لېږلو یا خوندي کولو لپاره چمتو دی',
      csvReadError: 'د CSV فایل په لوستلو کې تېروتنه.',
      digiKhataImported: (bizName, custCount, receivable, supCount, payable) =>
        `په ${bizName} کې یوځای شول: ${custCount} پیرودونکي (${receivable} باقي)، ${supCount} سوداګر (${payable} سوداګرو ته).`,
      digiKhataError: 'د DigiKhata JSON لوستل یا یوځای کول ناکام شول.',
      pinMustBe4: 'مهرباني وکړئ کټ مټ ۴ عددونه (0-9) ولیکئ.',
      pinMismatch: 'دواړه پنونه یو شان نه دي.',
      pinEnabled: '۴ عددي پن لاک چالان شو',
      pinDisabled: 'پن لاک بند شو',
      passMin4: 'د بیک اپ پټ نوم باید لږ تر لږه ۴ توري وي.',
      passMismatch: 'دواړه پټ نومونه یو شان نه دي.',
      passSaved: 'د بیک اپ پټ نوم خوندي شو (AES-GCM)',
      passRemoved: 'د بیک اپ پټ نوم لیرې شو',
      driveSignedOut: 'له Google Drive څخه ووتل',
      languageSaved: 'ژبه بدله شوه',
      driveRedirectResume: 'Google سائن ان بشپړ شو — کار بشپړېږي...',
      supplierAdded: 'نوی سوداګر زیات شو',
      supplierUpdated: 'سوداګر تازه شو',
      supplierDeleted: 'سوداګر او کھاتہ لیرې شول',
      supplierEntrySaved: 'د سوداګر لیکه خوندي شوه',
      supplierEntryUpdated: 'د سوداګر لیکه بدله شوه',
      supplierEntryDeleted: 'د سوداګر لیکه لیرې شوه',
    },

    driveErrors: {
      offline: 'انټرنیټ نشته. د Google Drive سنک لپاره انټرنیټ اړین دی.',
      clientIdMissing:
        'په دې نسخه کې Google Drive بیک اپ نشته. مهرباني وکړئ CSV بیک اپ وکاروئ.',
      gisNotLoaded:
        'د Google سائن ان اسکریپټ خلاص نه شو. انټرنیټ وګورئ یا CSV بیک اپ وکاروئ.',
      signInFailed: 'Google سائن ان بشپړ نه شو. بیا هڅه وکړئ یا CSV بیک اپ وکاروئ.',
      popupClosed: 'د Google سائن ان کړکۍ بنده شوه.',
      popupBlocked:
        'په دې براوزر کې د Google سائن ان کړکۍ بنده شوې ده. CSV بیک اپ وکاروئ یا په Safari کې خلاص کړئ.',
      signInError: 'د Google سائن ان پر مهال تېروتنه وشوه. CSV بیک اپ وکاروئ.',
      redirectError: 'د Google سائن ان بشپړ نه شو. بیا هڅه وکړئ یا CSV بیک اپ وکاروئ.',
      sessionExpired: 'د Google ناسته پای ته رسېدلې ده. مهرباني وکړئ بیا سائن ان شئ.',
      listFailed: (status) => `د Drive فایلونو لیست ناکام شو (${status})`,
      uploadFailed: (status) => `د سنک فایل پورته کول ناکام شول (${status})`,
      downloadFailed: (status) => `د سنک فایل ښکته کول ناکام شول (${status})`,
      invalidFormat: 'دا د قسط کھاتہ سم سنک/بیک اپ فایل نه دی.',
      wrongPassword: 'غلط پټ نوم — معلومات نه شي خلاصېدای.',
      syncConflict: 'بل موبایل همدا اوس Drive تازه کړ. مهرباني وکړئ بیا "اوس سنک کړئ" کیکاږئ.',
      syncUnreadablePasswordRequired:
        'په Drive کې یو یا څو فایلونه په دې پټ نوم خلاص نه شول. سنک ودرول شو او هیڅ بدلون نه دی شوی. مهرباني وکړئ سم پټ نوم ولیکئ.',
      firstSyncBusinessConflict: (localName, remoteName) =>
        `لومړی سنک ودرول شو ځکه چې دا موبایل ("${localName}") او Drive ("${remoteName}") یو شان زوړ ID لري خو نومونه او معلومات جلا دي. هیڅ شی بدل نه شو.`,
      clockSkewWarning: (diffMinutes) =>
        `ستاسو د موبایل وخت د Google له وخت څخه ${diffMinutes} دقیقې توپیر لري. سنک ودرول شو. مهرباني وکړئ خپله نېټه او وخت سم کړئ.`,
      serverTimeUnavailable:
        'د Google Drive وخت ونه لوستل شو، نو سنک ودرول شو. هیڅ شی بدل نه شو.',
    },

    csvErrors: {
      emptyFile: 'دا CSV فایل تش یا غلط دی.',
      invalidFile: 'دا د قسط کھاتہ سم CSV بیک اپ فایل نه دی.',
    },

    wallet: {
      title: 'بټوه',
      subtitle: 'شخصي عاید او لګښتونه',
      totalMoney: 'ټولې پیسې',
      accountsTitle: 'اکاونټونه',
      addAccountBtn: '+ اکاونټ',
      editAccountTitle: 'اکاونټ بدل کړئ',
      addAccountTitle: 'نوی اکاونټ زیات کړئ',
      accountNameLabel: 'د اکاونټ نوم',
      accountNamePlaceholder: 'مثلاً: جیز کیش، میزان بینک',
      accountTypeLabel: 'د اکاونټ ډول',
      openingBalanceLabel: 'پیل باقي (اختیاري)',
      accountTypes: {
        cash: 'نغد',
        bank: 'بینک',
        mobile: 'موبایل والټ',
        other: 'نور',
      },
      defaultCashAccount: 'په لاس کې نغد',
      renameAccount: 'بدلول',
      deleteAccount: 'لیرې کول',
      deleteAccountTitle: 'اکاونټ لیرې شي؟',
      deleteAccountBody: (name) => `آیا ډاډه یاست چې "${name}" اکاونټ لیرې کړئ؟`,
      cannotDeleteAccountHasEntries:
        'په دې اکاونټ کې لیکې شته او نه شي لیرې کېدای.',
      cannotDeleteLastAccount: 'لږ تر لږه یو اکاونټ باید پاتې وي.',
      accountNameRequired: 'مهرباني وکړئ د اکاونټ نوم ولیکئ.',
      accountSaved: 'اکاونټ خوندي شو',
      accountDeleted: 'اکاونټ لیرې شو',
      moneyInBtn: '+ پیسې راغلې',
      moneyOutBtn: '- پیسې ووتلې',
      transferBtn: 'انتقال',
      incomeLabel: 'عاید',
      expenseLabel: 'لګښت',
      savedLabel: 'خالص بدلون',
      overspentLabel: 'زیات لګښت',
      incomeBySource: 'عاید د سرچینې له مخې',
      expenseByCategory: 'لګښت د کټګورۍ له مخې',
      noIncomeThisMonth: 'په دې میاشت کې عاید نه دی ثبت شوی.',
      noExpenseThisMonth: 'په دې میاشت کې لګښت نه دی ثبت شوی.',
      manageCategoriesBtn: 'کټګورۍ',
      manageCategoriesTitle: 'د کټګوریو ترتیب',
      inCategoriesTab: 'پیسې راغلې',
      outCategoriesTab: 'پیسې ووتلې',
      newCategoryPlaceholder: 'د نوې کټګورۍ نوم...',
      addCategoryBtn: 'زیاتول',
      defaultBadge: 'اصلي',
      categoryNameRequired: 'مهرباني وکړئ د کټګورۍ نوم ولیکئ.',
      categorySaved: 'کټګوري خوندي شوه',
      categoryDeleted: 'کټګوري لیرې شوه',
      cannotDeleteCategoryHasEntries:
        'په دې کټګورۍ کې لیکې شته او نه شي لیرې کېدای.',
      deleteCategoryTitle: 'کټګوري لیرې شي؟',
      deleteCategoryBody: (name) => `آیا ډاډه یاست چې "${name}" کټګوري لیرې کړئ؟`,
      entriesTitle: 'د میاشتې لیکې',
      filterAll: 'ټول',
      filterIn: 'راغلې',
      filterOut: 'وتلې',
      noEntriesThisMonth: 'په دې میاشت کې هیڅ لیکه نشته. پورته تڼۍ وکاروئ.',
      transferTag: 'انتقال',
      transferArrow: (from, to) => `${from} → ${to}`,
      entryTitleIn: (amountStr) => `پیسې راغلې Rs. ${amountStr}`,
      entryTitleOut: (amountStr) => `پیسې ووتلې Rs. ${amountStr}`,
      entryTitleTransfer: (amountStr) => `انتقال Rs. ${amountStr}`,
      editEntryTitleIn: 'راغلې پیسې بدلې کړئ',
      editEntryTitleOut: 'وتلې پیسې بدلې کړئ',
      editEntryTitleTransfer: 'انتقال بدل کړئ',
      amountLabel: 'مقدار / پیسې',
      categoryLabel: 'کټګوري',
      accountLabel: 'اکاونټ',
      fromAccountLabel: 'له اکاونټ څخه',
      toAccountLabel: 'اکاونټ ته',
      dateLabel: 'نېټه',
      noteLabel: 'یادښت (اختیاري)',
      notePlaceholder: 'لنډ یادښت ولیکئ...',
      saveEntryBtn: 'خوندي کول',
      updateEntryBtn: 'تازه کول',
      deleteEntryBtn: 'لیکه لیرې کړئ',
      deleteEntryTitle: 'لیکه لیرې شي؟',
      deleteEntryBody: 'آیا ډاډه یاست چې دا د بټوې لیکه لیرې کړئ؟',
      amountRequired: 'مهرباني وکړئ له صفر زیاتې پیسې ولیکئ.',
      categoryRequired: 'مهرباني وکړئ کټګوري وټاکئ.',
      accountRequired: 'مهرباني وکړئ اکاونټ وټاکئ.',
      accountsMustDiffer: 'دواړه اکاونټونه باید جلا وي.',
      needTwoAccountsForTransfer: 'د انتقال لپاره لږ تر لږه ۲ اکاونټونه زیات کړئ.',
      entrySaved: 'د بټوې لیکه خوندي شوه',
      entryUpdated: 'د بټوې لیکه بدله شوه',
      entryDeleted: 'د بټوې لیکه لیرې شوه',
      prevMonthAria: 'تېره میاشت',
      nextMonthAria: 'راتلونکې میاشت',
      saveFailed: 'خوندي نه شو. مهرباني وکړئ بیا هڅه وکړئ.',
      systemBadge: 'سیسټم',
      businessBadge: 'کاروبار',
      linkedEditHint: 'دا د پیرودونکي یا سوداګر له کھاتې بدل کړئ',
      sourceFilterAll: 'ټول',
      sourceFilterPersonal: 'شخصي',
      sourceFilterBusiness: 'کاروبار',
      businessLinkTitle: 'د کاروبار پیسو تړاو',
      linkBusinessToggle: 'د کاروبار پیسې له بټوې سره ونښلوئ',
      linkBusinessOffNote: 'بند دی — نوی پلور او تادیات بټوې ته نه ځي',
      defaultBusinessAccountLabel: 'د کاروبار پیسو اصلي اکاونټ',
      addShopAccountBtn: '+ نوی اکاونټ',
      shopCashPlaceholder: 'مثلاً: د دوکان نغد',
      walletAccountRowLabel: 'د بټوې اکاونټ',
      doNotAddToWallet: 'بټوې ته یې مه زیاتوئ',
      defaultCategories: {
        wcat_in_salary: 'معاش',
        wcat_in_gift: 'ډالۍ',
        wcat_in_prize: 'انعام',
        wcat_in_business_withdrawal: 'له کاروبار څخه ایستل',
        wcat_in_other: 'نور',
        wcat_sys_biz_collection: 'د کاروبار وصولي',
        wcat_out_food: 'خوراک',
        wcat_out_household: 'د کور لګښت',
        wcat_out_bills: 'بلونه',
        wcat_out_fuel: 'تیل / سفر',
        wcat_out_education: 'زده کړه',
        wcat_out_charity: 'خیرات / صدقه',
        wcat_out_medical: 'درملنه',
        wcat_out_other: 'نور',
        wcat_sys_biz_payment: 'د کاروبار اخیستل / سوداګر ته تادیه',
      },
    },
  },
};

export function getTranslations(lang: Language): TranslationStrings {
  return TRANSLATIONS[lang] || TRANSLATIONS.ur;
}
