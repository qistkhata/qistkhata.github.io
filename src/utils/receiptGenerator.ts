import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Customer, Language, Supplier } from '../types/models';
import {
  type BillSummaryParams,
  type ComputedLedgerEntry,
  type ComputedSupplierEntry,
  type FinancialSummary,
  type InstallmentScheduleRow,
  calculateBalancePlan,
  formatDate,
  formatDecimalNumber,
  formatExactPKR,
  formatItemLine,
  formatMonthLabel,
  formatNumber,
  formatPKR,
  getTodayISO,
} from './formatters';
import { type ShareOrDownloadOutcome, shareOrDownloadFile } from './shareFile';
import {
  type ReceiptPaperSize,
  renderThermalReceiptCanvas,
} from './thermalPrinter';

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Image generation failed'));
    }, 'image/png');
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const SIMPLE_UI_FONT =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Arabic', 'Noto Naskh Arabic', Tahoma, Arial, sans-serif";
const NASKH_UI_FONT = `'Noto Naskh Arabic', ${SIMPLE_UI_FONT}`;
const NASTALIQ_UI_FONT = `'Noto Nastaliq Urdu', ${SIMPLE_UI_FONT}`;
const SYSTEM_NUM_FONT =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

function isNastaliqEnabled(): boolean {
  if (typeof document === 'undefined') return true;
  return document.documentElement.dataset.urduFont !== 'simple';
}

function getCanvasUiFont(lang?: Language): string {
  if (lang === 'ps') return NASKH_UI_FONT;
  return isNastaliqEnabled() ? NASTALIQ_UI_FONT : SIMPLE_UI_FONT;
}

/**
 * Ensures locally bundled Urdu (Noto Nastaliq Urdu) or Pashto (Noto Naskh Arabic)
 * font weights 400 & 700 are loaded before drawing any receipt/statement canvas
 * or triggering browser PDF print.
 */
export async function ensureUrduFontsLoaded(lang?: Language): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    if (lang === 'ps') {
      await Promise.allSettled([
        document.fonts.load('400 20px "Noto Naskh Arabic"', 'قسط کھاتہ ټ ډ ړ ږ ښ ځ څ ڼ ۍ ې'),
        document.fonts.load('700 24px "Noto Naskh Arabic"', 'قسط کھاتہ ټ ډ ړ ږ ښ ځ څ ڼ ۍ ې'),
      ]);
      await document.fonts.ready;
      return;
    }
    if (!isNastaliqEnabled()) {
      await document.fonts.ready;
      return;
    }
    await Promise.allSettled([
      document.fonts.load('400 20px "Noto Nastaliq Urdu"', 'قسط کھاتہ'),
      document.fonts.load('700 24px "Noto Nastaliq Urdu"', 'قسط کھاتہ'),
    ]);
    await document.fonts.ready;
  } catch {
    // fallback gracefully if browser rejects font loading
  }
}

/**
 * Generates a crisp PNG receipt or bill image showing:
 * Previous balance / This sale / Payment received / Total due now.
 */
export async function generateBillReceiptImage(
  params: BillSummaryParams & { lang: Language; paperSize?: ReceiptPaperSize }
): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  if (params.paperSize === '80mm' || params.paperSize === '58mm') {
    const thermalCanvas = renderThermalReceiptCanvas(params, params.paperSize);
    const blob = await canvasToBlob(thermalCanvas);
    return { blob, dataUrl: thermalCanvas.toDataURL('image/png') };
  }
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const tr = t.canvasReceipt;
  const isRtl = getLanguageDir(params.lang) === 'rtl';

  const showPrev =
    params.showPreviousBalanceBreakdown ||
    params.previousBalance !== 0 ||
    (params.thisSale !== undefined && (params.paymentReceived || 0) > 0);

  const isCredit = params.totalDueNow < 0;
  const displayShopName = params.shopName?.trim() || t.appDefaultName;
  const plan =
    params.totalDueNow > 0 && params.monthlyInstallment && params.monthlyInstallment > 0
      ? calculateBalancePlan(params.totalDueNow, params.monthlyInstallment)
      : null;

  const rows: Array<{
    label: string;
    value: string;
    isNumericLtr?: boolean;
    highlight?: boolean;
    valueColor?: string;
  }> = [
    { label: tr.customerName, value: params.customerName },
  ];

  if (params.customerPhone) {
    rows.push({ label: tr.phone, value: params.customerPhone, isNumericLtr: true });
  }
  if (params.itemNote) {
    rows.push({ label: tr.itemNote, value: params.itemNote });
  }
  if (params.method) {
    rows.push({ label: tr.method, value: t.paymentMethods[params.method] });
  }
  if (showPrev) {
    rows.push({
      label: tr.previousBalance,
      value: formatPKR(params.previousBalance),
      isNumericLtr: true,
    });
  }
  if (params.thisSale !== undefined) {
    rows.push({
      label: tr.thisSale,
      value: formatExactPKR(params.thisSale),
      isNumericLtr: true,
      valueColor: '#B91C1C',
    });
  }
  if (params.paymentReceived !== undefined && params.paymentReceived > 0) {
    rows.push({
      label: tr.paymentReceived,
      value: formatPKR(params.paymentReceived),
      isNumericLtr: true,
      valueColor: '#0B6B4F',
    });
  }
  rows.push({
    label: isCredit ? tr.customerCredit : tr.totalDueNow,
    value: formatPKR(Math.abs(params.totalDueNow)),
    isNumericLtr: true,
    highlight: true,
    valueColor: params.totalDueNow > 0 ? '#B91C1C' : '#0B6B4F',
  });

  if (params.totalDueNow > 0 && params.activePlans && params.activePlans.length > 0) {
    for (const p of params.activePlans) {
      const title = p.isSavedPlan
        ? t.ledger.savedPlanLabel
        : p.isUdhaar
          ? p.label
            ? `${t.ledger.udhaarLabel} — ${p.label}`
            : t.ledger.udhaarLabel
          : p.label ||
            (p.saleDate
              ? formatDate(p.saleDate, params.lang)
              : tr.monthlyInstallment);
      rows.push({
        label: title,
        value: formatPKR(p.remainingAmount),
        isNumericLtr: true,
      });
      const rightDate = p.nextFutureDueDate
        ? formatDate(p.nextFutureDueDate, params.lang)
        : '';
      rows.push({
        label: p.isUdhaar
          ? t.ledger.udhaarSingleLabel
          : `${formatPKR(p.monthlyAmount)} · ${t.ledger.planMonthsLeft(p.monthsLeft)}`,
        value: rightDate,
      });
      if (p.overdueAmount > 0 && p.overdueSinceDate) {
        rows.push({
          label: t.ledger.overdueSinceLine(
            formatPKR(p.overdueAmount),
            formatDate(p.overdueSinceDate, params.lang)
          ),
          value: '',
          valueColor: '#B91C1C',
        });
      }
      if (p.dueTodayAmount > 0) {
        rows.push({
          label: t.ledger.dueTodayAmountLine(formatPKR(p.dueTodayAmount)),
          value: '',
          valueColor: '#B45309',
        });
      }
    }
  } else {
    if (params.totalDueNow > 0 && params.monthlyInstallment && params.monthlyInstallment > 0) {
      rows.push({
        label: tr.monthlyInstallment,
        value: formatPKR(params.monthlyInstallment),
        isNumericLtr: true,
      });
    }
    if (plan && plan.months > 0) {
      rows.push({
        label: tr.remainingMonths,
        value: t.billModal.remainingMonthsCount(plan.months),
      });
      rows.push({
        label: tr.installmentPlan,
        value: t.billModal.remainingMonthsBreakdown(
          plan.regularCount,
          formatPKR(plan.regularAmount),
          plan.months,
          plan.hasDifferentLast ? formatPKR(plan.lastInstallment) : undefined
        ),
        isNumericLtr: true,
      });
    }
    if (params.totalDueNow > 0 && params.nextDueDate && params.nextDueDate > getTodayISO()) {
      rows.push({
        label: tr.nextDueDate,
        value: formatDate(params.nextDueDate, params.lang),
      });
    }
  }

  const validItems =
    params.items && params.items.length > 0
      ? params.items.filter((it) => (it.name || '').trim().length > 0 || it.total > 0)
      : [];
  const itemLineStep = isRtl && isNastaliqEnabled() ? 46 : 38;
  const itemsBlockHeight =
    validItems.length > 0 ? 58 + validItems.length * itemLineStep + 26 : 0;

  const hasShopAddress = Boolean(params.shopAddress?.trim());
  const rowStep = isRtl && isNastaliqEnabled() ? 66 : 58;
  const headerHeight = hasShopAddress ? 190 : 158;
  const width = 760;
  const height =
    476 + (hasShopAddress ? 30 : 0) + itemsBlockHeight + rows.length * rowStep + 96;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 84 : 84;
  const endX = isRtl ? 84 : width - 84;
  const metaStartX = isRtl ? width - 72 : 72;
  const metaEndX = isRtl ? 72 : width - 72;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  const headerColor = params.isSale ? '#991B1B' : '#0B6B4F';
  const heroBg = params.isSale ? '#FEF2F2' : '#ECFDF5';
  const heroBorder = params.isSale ? '#FECACA' : '#A7F3D0';
  const heroText = params.isSale ? '#991B1B' : '#0B6B4F';

  ctx.fillStyle = '#F7F9F8';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D5DFDA';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, 32, 32, width - 64, headerHeight, 24);
  ctx.fillStyle = headerColor;
  ctx.fill();
  ctx.fillRect(32, 32 + headerHeight - 32, width - 64, 32);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 34px ${SYSTEM_UI_FONT}`;
  ctx.fillText(displayShopName, width / 2, 94, width - 110);

  ctx.font = `500 20px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = params.isSale ? '#FEE2E2' : '#D1FAE5';
  ctx.fillText(
    params.isSale
      ? tr.subtitleBill(params.shopPhone)
      : tr.subtitlePayment(params.shopPhone),
    width / 2,
    138,
    width - 110
  );

  if (hasShopAddress) {
    ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
    ctx.fillStyle = params.isSale ? '#FECACA' : '#A7F3D0';
    ctx.fillText(params.shopAddress!.trim(), width / 2, 172, width - 110);
  }

  // Meta row
  let y = 32 + headerHeight + 52;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#4A5D56';
  ctx.font = `500 18px ${SYSTEM_UI_FONT}`;
  ctx.textAlign = startAlign;
  ctx.fillText(
    params.receiptNo ? tr.receiptNo(params.receiptNo) : tr.date(formatDate(params.date, params.lang)),
    metaStartX,
    y
  );
  if (params.receiptNo) {
    ctx.textAlign = endAlign;
    ctx.fillText(tr.date(formatDate(params.date, params.lang)), metaEndX, y);
  }

  // Hero amount box
  y += 28;
  drawRoundedRect(ctx, 68, y, width - 136, 132, 16);
  ctx.fillStyle = heroBg;
  ctx.fill();
  ctx.strokeStyle = heroBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const heroHeading = params.isCashSale
    ? tr.cashSaleHeading
    : params.isSale
      ? tr.saleHeading
      : tr.paidHeading;
  const heroAmount = params.isSale
    ? params.thisSale || 0
    : params.paymentReceived || 0;

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = heroText;
  ctx.font = `600 21px ${SYSTEM_UI_FONT}`;
  ctx.fillText(heroHeading, width / 2, y + 42);

  ctx.direction = 'ltr';
  ctx.fillStyle = heroText;
  ctx.font = `700 44px ${SYSTEM_NUM_FONT}`;
  ctx.fillText(formatPKR(heroAmount), width / 2, y + 102);

  // Optional structured itemized table (Item | Qty x Rate | Total)
  if (validItems.length > 0) {
    y += 154;
    const boxH = itemsBlockHeight - 20;
    drawRoundedRect(ctx, 68, y, width - 136, boxH, 14);
    ctx.fillStyle = '#F7F9F8';
    ctx.fill();
    ctx.strokeStyle = '#E5ECE9';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const colNameX = startX;
    const colQtyX = isRtl ? 255 : width - 255;
    const colTotalX = endX;

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = startAlign;
    ctx.fillStyle = '#4A5D56';
    ctx.font = `700 17px ${SYSTEM_UI_FONT}`;
    ctx.fillText(tr.items, colNameX, y + 32, 260);
    ctx.textAlign = 'center';
    ctx.fillText(`${t.itemsSheet.qtyLabel} × ${t.itemsSheet.unitPriceLabel}`, colQtyX, y + 32, 170);
    ctx.textAlign = endAlign;
    ctx.fillText(t.itemsSheet.lineTotalLabel, colTotalX, y + 32, 140);

    ctx.strokeStyle = '#DDE5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(84, y + 46);
    ctx.lineTo(width - 84, y + 46);
    ctx.stroke();

    let itemY = y + 76;
    for (const it of validItems) {
      const itemName = (it.name || '').trim() || 'Item';
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = startAlign;
      ctx.fillStyle = '#0F1F1A';
      ctx.font = `600 18px ${SYSTEM_UI_FONT}`;
      ctx.fillText(itemName, colNameX, itemY, 270);

      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4A5D56';
      ctx.font = `500 16px ${SYSTEM_NUM_FONT}`;
      ctx.fillText(
        `${formatDecimalNumber(it.qty)} × ${formatExactPKR(it.unitPrice)}`,
        colQtyX,
        itemY,
        165
      );

      ctx.textAlign = endAlign;
      ctx.fillStyle = '#0F1F1A';
      ctx.font = `700 18px ${SYSTEM_NUM_FONT}`;
      ctx.fillText(formatExactPKR(it.total), colTotalX, itemY, 150);

      itemY += itemLineStep;
    }

    y += boxH + 46;
  } else {
    // Detail rows start
    y += 180;
  }

  for (const row of rows) {
    if (row.highlight) {
      drawRoundedRect(ctx, 68, y - 34, width - 136, 56, 12);
      ctx.fillStyle = params.totalDueNow > 0 ? '#FEF2F2' : '#ECFDF5';
      ctx.fill();
    }

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = startAlign;
    ctx.fillStyle = row.highlight ? '#0F1F1A' : '#4A5D56';
    ctx.font = `${row.highlight ? '700' : '500'} 21px ${SYSTEM_UI_FONT}`;
    ctx.fillText(row.label, startX, y);

    ctx.direction = row.isNumericLtr ? 'ltr' : isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = endAlign;
    ctx.fillStyle = row.valueColor || '#0F1F1A';
    ctx.font = `${row.highlight ? '700 25px' : '600 21px'} ${
      row.isNumericLtr ? SYSTEM_NUM_FONT : SYSTEM_UI_FONT
    }`;
    ctx.fillText(row.value, endX, y, 360);

    if (!row.highlight) {
      ctx.strokeStyle = '#E5ECE9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(72, y + 18);
      ctx.lineTo(width - 72, y + 18);
      ctx.stroke();
    }

    y += rowStep;
  }

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
  ctx.fillText(tr.footer, width / 2, height - 62);

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

/**
 * Generates a shareable Customer Ledger Statement PNG with running balances
 * and a bold "Total due now" footer row.
 */
export async function generateLedgerStatementImage(params: {
  lang: Language;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  customer: Customer;
  entriesAsc: ComputedLedgerEntry[];
  totalBalance: number;
}): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const tl = t.canvasLedger;
  const isRtl = getLanguageDir(params.lang) === 'rtl';

  const maxRows = 24;
  const hiddenCount = Math.max(0, params.entriesAsc.length - maxRows);
  const visibleEntries =
    hiddenCount > 0 ? params.entriesAsc.slice(-maxRows) : params.entriesAsc;

  const width = 880;
  const extraItemsHeight = visibleEntries.reduce(
    (sum, e) => sum + (e.items && e.items.length > 0 ? e.items.length * 22 + 6 : 0),
    0
  );
  const height = Math.max(
    660,
    410 + visibleEntries.length * 46 + extraItemsHeight + (hiddenCount > 0 ? 36 : 0)
  );
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 44 : 44;
  const endX = isRtl ? 44 : width - 44;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = '#0B6B4F';
  ctx.fillRect(0, 0, width, 118);

  const headerSub = [tl.subtitle, params.shopPhone, params.shopAddress]
    .filter(Boolean)
    .join(' · ');

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 30px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.shopName?.trim() || t.appDefaultName, startX, 54);
  ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = '#D1FAE5';
  ctx.fillText(headerSub, startX, 90);

  ctx.textAlign = endAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
  ctx.fillText(tl.date(formatDate(getTodayISO(), params.lang)), endX, 62);

  // Customer info
  let y = 162;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#0F1F1A';
  ctx.font = `700 26px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.customer.name, startX, y);

  y += 30;
  ctx.fillStyle = '#4A5D56';
  ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
  const subParts = [
    params.customer.phone ? tl.phone(params.customer.phone) : '',
    params.customer.monthlyInstallment
      ? tl.monthlyPlan(
          formatPKR(params.customer.monthlyInstallment),
          params.customer.nextDueDate && params.customer.nextDueDate > getTodayISO()
            ? formatDate(params.customer.nextDueDate, params.lang)
            : undefined
        )
      : '',
  ].filter(Boolean);
  if (subParts.length > 0) {
    ctx.fillText(subParts.join('   ·   '), startX, y);
  }

  // Table header
  y += 34;
  ctx.fillStyle = '#F1F5F3';
  ctx.fillRect(36, y - 24, width - 72, 38);

  const cols = isRtl
    ? { date: width - 48, detail: width - 190, gave: 340, got: 205, bal: 48 }
    : { date: 48, detail: 190, gave: 540, got: 675, bal: width - 48 };

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#334155';
  ctx.font = `700 15px ${SYSTEM_UI_FONT}`;
  ctx.textAlign = startAlign;
  ctx.fillText(tl.colDate, cols.date, y);
  ctx.fillText(tl.colDetail, cols.detail, y);
  ctx.textAlign = 'center';
  ctx.fillText(tl.colGave, cols.gave, y);
  ctx.fillText(tl.colGot, cols.got, y);
  ctx.textAlign = endAlign;
  ctx.fillText(tl.colBalance, cols.bal, y);

  y += 32;
  if (hiddenCount > 0) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${SYSTEM_UI_FONT}`;
    ctx.fillText(tl.moreEntriesNote(hiddenCount), width / 2, y);
    y += 32;
  }

  if (visibleEntries.length === 0) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
    ctx.fillText(tl.noEntries, width / 2, y + 20);
    y += 56;
  } else {
    for (const e of visibleEntries) {
      const detailLabel =
        e.note ||
        (e.type === 'gave_cash'
          ? tl.entryPurchaseCash
          : e.type === 'gave_installment'
            ? e.isUdhaar
              ? tl.entryPurchaseUdhaar
              : tl.entryPurchaseInstallment
            : e.isAdvance
              ? t.ledger.entryAdvance
              : tl.entryPayment);
      const shortDetail =
        detailLabel.length > 26 ? `${detailLabel.slice(0, 25)}…` : detailLabel;

      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = startAlign;
      ctx.fillStyle = '#4A5D56';
      ctx.font = `500 14px ${SYSTEM_UI_FONT}`;
      ctx.fillText(formatDate(e.date, params.lang), cols.date, y);

      ctx.fillStyle = '#0F1F1A';
      ctx.font = `600 15px ${SYSTEM_UI_FONT}`;
      ctx.fillText(shortDetail, cols.detail, y);

      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.font = `700 15px ${SYSTEM_NUM_FONT}`;
      if (e.type === 'gave_installment' || e.type === 'gave_cash') {
        ctx.fillStyle = e.type === 'gave_cash' ? '#475569' : '#B91C1C';
        ctx.fillText(formatPKR(e.amount), cols.gave, y);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('—', cols.gave, y);
      }

      if (e.type === 'got') {
        ctx.fillStyle = '#0B6B4F';
        ctx.fillText(formatPKR(e.amount), cols.got, y);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('—', cols.got, y);
      }

      ctx.textAlign = endAlign;
      ctx.fillStyle = e.runningBalance > 0 ? '#0F1F1A' : '#0B6B4F';
      ctx.font = `700 15px ${SYSTEM_NUM_FONT}`;
      ctx.fillText(
        e.runningBalance < -0.001
          ? `${formatPKR(Math.abs(e.runningBalance))} (${t.ledger.advanceBadge})`
          : formatPKR(e.runningBalance),
        cols.bal,
        y
      );

      let extraY = 0;
      if (e.items && e.items.length > 0) {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = startAlign;
        ctx.fillStyle = '#4A5D56';
        ctx.font = `500 13px ${SYSTEM_UI_FONT}`;
        for (const it of e.items) {
          extraY += 22;
          ctx.fillText(formatItemLine(it), cols.detail, y + extraY, 320);
        }
        extraY += 6;
      }

      ctx.strokeStyle = '#EBF0EE';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(36, y + extraY + 14);
      ctx.lineTo(width - 36, y + extraY + 14);
      ctx.stroke();

      y += 44 + extraY;
    }
  }

  // Final Total Due Now bar
  y += 14;
  drawRoundedRect(ctx, 36, y - 28, width - 72, 62, 14);
  ctx.fillStyle = params.totalBalance > 0 ? '#FEF2F2' : '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = params.totalBalance > 0 ? '#FECACA' : '#A7F3D0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const isCreditFinal = params.totalBalance < 0;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#0F1F1A';
  ctx.font = `700 22px ${SYSTEM_UI_FONT}`;
  ctx.fillText(
    isCreditFinal ? t.canvasReceipt.customerCredit : tl.totalDueNow,
    startX + (isRtl ? -8 : 8),
    y + 10
  );

  ctx.direction = 'ltr';
  ctx.textAlign = endAlign;
  ctx.fillStyle = params.totalBalance > 0 ? '#B91C1C' : '#0B6B4F';
  ctx.font = `700 26px ${SYSTEM_NUM_FONT}`;
  ctx.fillText(formatPKR(Math.abs(params.totalBalance)), endX + (isRtl ? 8 : -8), y + 10);

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

/**
 * Fallback PNG export for the whole Customer List on devices without window.print().
 */
export async function generateCustomerListImage(params: {
  lang: Language;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  totalReceivable: number;
  rows: Array<{ name: string; phone: string; nextDueDate?: string; balance: number }>;
}): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const tc = t.customers;
  const isRtl = getLanguageDir(params.lang) === 'rtl';

  const visible = params.rows.slice(0, 45);
  const width = 820;
  const height = Math.max(460, 290 + visible.length * 42);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 44 : 44;
  const endX = isRtl ? 44 : width - 44;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0B6B4F';
  ctx.fillRect(0, 0, width, 114);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.shopName?.trim() || t.appDefaultName, startX, 52);
  ctx.font = `500 16px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = '#D1FAE5';
  const listSub = [tc.pdfListTitle, params.shopPhone, params.shopAddress]
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(listSub, startX, 86);

  ctx.direction = 'ltr';
  ctx.textAlign = endAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 22px ${SYSTEM_NUM_FONT}`;
  ctx.fillText(formatPKR(params.totalReceivable), endX, 64);

  let y = 162;
  ctx.fillStyle = '#F1F5F3';
  ctx.fillRect(36, y - 24, width - 72, 36);
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#334155';
  ctx.font = `700 15px ${SYSTEM_UI_FONT}`;
  ctx.textAlign = startAlign;
  ctx.fillText(tc.pdfColCustomer, startX, y);
  ctx.textAlign = 'center';
  ctx.fillText(tc.pdfColPhone, width / 2, y);
  ctx.textAlign = endAlign;
  ctx.fillText(tc.pdfColBalance, endX, y);

  y += 32;
  for (const r of visible) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = startAlign;
    ctx.fillStyle = '#0F1F1A';
    ctx.font = `600 16px ${SYSTEM_UI_FONT}`;
    ctx.fillText(r.name, startX, y);

    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4A5D56';
    ctx.font = `500 15px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(r.phone || t.noneDash, width / 2, y);

    ctx.textAlign = endAlign;
    ctx.fillStyle = r.balance > 0 ? '#B91C1C' : '#0B6B4F';
    ctx.font = `700 16px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(
      r.balance < -0.001
        ? `${formatPKR(Math.abs(r.balance))} (${t.ledger.advanceBadge})`
        : formatPKR(r.balance),
      endX,
      y
    );

    ctx.strokeStyle = '#EBF0EE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, y + 14);
    ctx.lineTo(width - 36, y + 14);
    ctx.stroke();

    y += 40;
  }

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

export async function generateSupplierStatementImage(params: {
  lang: Language;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  supplier: Supplier;
  entriesAsc: ComputedSupplierEntry[];
  totalBalance: number;
}): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const ts = t.suppliers;
  const isRtl = getLanguageDir(params.lang) === 'rtl';

  const maxRows = 24;
  const hiddenCount = Math.max(0, params.entriesAsc.length - maxRows);
  const visibleEntries =
    hiddenCount > 0 ? params.entriesAsc.slice(-maxRows) : params.entriesAsc;

  const width = 880;
  const extraItemsHeight = visibleEntries.reduce(
    (sum, e) => sum + (e.items && e.items.length > 0 ? e.items.length * 22 + 6 : 0),
    0
  );
  const height = Math.max(
    640,
    410 + visibleEntries.length * 46 + extraItemsHeight + (hiddenCount > 0 ? 36 : 0)
  );
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 44 : 44;
  const endX = isRtl ? 44 : width - 44;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#B45309';
  ctx.fillRect(0, 0, width, 118);

  const headerSub = [ts.printSubtitle, params.shopPhone, params.shopAddress]
    .filter(Boolean)
    .join(' · ');

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 30px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.shopName?.trim() || t.appDefaultName, startX, 54, width - 240);
  ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = '#FEF3C7';
  ctx.fillText(headerSub, startX, 90, width - 240);

  ctx.textAlign = endAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
  ctx.fillText(formatDate(getTodayISO(), params.lang), endX, 62);

  let y = 162;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#0F1F1A';
  ctx.font = `700 26px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.supplier.name, startX, y, width - 100);

  y += 28;
  ctx.fillStyle = '#4A5D56';
  ctx.font = `500 16px ${SYSTEM_UI_FONT}`;
  const subParts = [params.supplier.phone, params.supplier.address].filter(Boolean);
  if (subParts.length > 0) {
    ctx.fillText(subParts.join(' · '), startX, y, width - 100);
  }

  y += 34;
  ctx.fillStyle = '#F1F5F3';
  ctx.fillRect(36, y - 24, width - 72, 38);

  const cols = isRtl
    ? { date: width - 48, detail: width - 190, purchase: 340, paid: 205, bal: 48 }
    : { date: 48, detail: 190, purchase: 540, paid: 675, bal: width - 48 };

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#334155';
  ctx.font = `700 15px ${SYSTEM_UI_FONT}`;
  ctx.textAlign = startAlign;
  ctx.fillText(ts.colDate, cols.date, y);
  ctx.fillText(ts.colDetail, cols.detail, y);
  ctx.textAlign = 'center';
  ctx.fillText(ts.colPurchase, cols.purchase, y);
  ctx.fillText(ts.colPaid, cols.paid, y);
  ctx.textAlign = endAlign;
  ctx.fillText(ts.colBalance, cols.bal, y);

  y += 32;
  if (visibleEntries.length === 0) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 17px ${SYSTEM_UI_FONT}`;
    ctx.fillText(ts.noEntries, width / 2, y + 20);
    y += 56;
  } else {
    for (const e of visibleEntries) {
      const detailLabel =
        e.note || (e.type === 'purchase' ? ts.entryPurchase : ts.entryPayment);
      const shortDetail =
        detailLabel.length > 26 ? `${detailLabel.slice(0, 25)}…` : detailLabel;

      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = startAlign;
      ctx.fillStyle = '#4A5D56';
      ctx.font = `500 14px ${SYSTEM_UI_FONT}`;
      ctx.fillText(formatDate(e.date, params.lang), cols.date, y);

      ctx.fillStyle = '#0F1F1A';
      ctx.font = `600 15px ${SYSTEM_UI_FONT}`;
      ctx.fillText(shortDetail, cols.detail, y);

      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.font = `700 15px ${SYSTEM_NUM_FONT}`;
      if (e.type === 'purchase') {
        ctx.fillStyle = '#B45309';
        ctx.fillText(formatPKR(e.amount), cols.purchase, y);
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('—', cols.paid, y);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('—', cols.purchase, y);
        ctx.fillStyle = '#0B6B4F';
        ctx.fillText(formatPKR(e.amount), cols.paid, y);
      }

      ctx.textAlign = endAlign;
      ctx.fillStyle = e.runningBalance > 0 ? '#B45309' : '#0B6B4F';
      ctx.font = `700 15px ${SYSTEM_NUM_FONT}`;
      ctx.fillText(formatPKR(e.runningBalance), cols.bal, y);

      let extraY = 0;
      if (e.items && e.items.length > 0) {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = startAlign;
        ctx.fillStyle = '#4A5D56';
        ctx.font = `500 13px ${SYSTEM_UI_FONT}`;
        for (const it of e.items) {
          extraY += 22;
          ctx.fillText(formatItemLine(it), cols.detail, y + extraY, 320);
        }
        extraY += 6;
      }

      ctx.strokeStyle = '#EBF0EE';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(36, y + extraY + 14);
      ctx.lineTo(width - 36, y + extraY + 14);
      ctx.stroke();

      y += 44 + extraY;
    }
  }

  y += 14;
  drawRoundedRect(ctx, 36, y - 28, width - 72, 62, 14);
  ctx.fillStyle = params.totalBalance > 0 ? '#FFFBEB' : '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = params.totalBalance > 0 ? '#FCD34D' : '#A7F3D0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#0F1F1A';
  ctx.font = `700 22px ${SYSTEM_UI_FONT}`;
  ctx.fillText(
    params.totalBalance < 0 ? ts.advanceLabel : ts.totalPayableNowLabel,
    startX + (isRtl ? -8 : 8),
    y + 10
  );

  ctx.direction = 'ltr';
  ctx.textAlign = endAlign;
  ctx.fillStyle = params.totalBalance > 0 ? '#B45309' : '#0B6B4F';
  ctx.font = `700 26px ${SYSTEM_NUM_FONT}`;
  ctx.fillText(formatPKR(Math.abs(params.totalBalance)), endX + (isRtl ? 8 : -8), y + 10);

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

export async function generateSupplierListImage(params: {
  lang: Language;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  totalPayable: number;
  rows: Array<{ name: string; phone: string; purchased: number; payable: number }>;
}): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const ts = t.suppliers;
  const isRtl = getLanguageDir(params.lang) === 'rtl';

  const visible = params.rows.slice(0, 45);
  const width = 820;
  const height = Math.max(460, 290 + visible.length * 42);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 44 : 44;
  const endX = isRtl ? 44 : width - 44;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#B45309';
  ctx.fillRect(0, 0, width, 114);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.shopName?.trim() || t.appDefaultName, startX, 52, width - 240);
  ctx.font = `500 16px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = '#FEF3C7';
  const listSub = [ts.pdfListTitle, params.shopPhone, params.shopAddress]
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(listSub, startX, 86, width - 240);

  ctx.direction = 'ltr';
  ctx.textAlign = endAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 22px ${SYSTEM_NUM_FONT}`;
  ctx.fillText(formatPKR(params.totalPayable), endX, 64);

  let y = 162;
  ctx.fillStyle = '#F1F5F3';
  ctx.fillRect(36, y - 24, width - 72, 36);
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#334155';
  ctx.font = `700 15px ${SYSTEM_UI_FONT}`;
  ctx.textAlign = startAlign;
  ctx.fillText(ts.pdfColSupplier, startX, y);
  ctx.textAlign = 'center';
  ctx.fillText(ts.pdfColPurchased, width / 2, y);
  ctx.textAlign = endAlign;
  ctx.fillText(ts.pdfColPayable, endX, y);

  y += 32;
  for (const r of visible) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = startAlign;
    ctx.fillStyle = '#0F1F1A';
    ctx.font = `600 16px ${SYSTEM_UI_FONT}`;
    ctx.fillText(r.name, startX, y, 280);

    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4A5D56';
    ctx.font = `600 15px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(formatPKR(r.purchased), width / 2, y);

    ctx.textAlign = endAlign;
    ctx.fillStyle = r.payable > 0 ? '#B45309' : '#0B6B4F';
    ctx.font = `700 16px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(formatPKR(r.payable), endX, y);

    ctx.strokeStyle = '#EBF0EE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, y + 14);
    ctx.lineTo(width - 36, y + 14);
    ctx.stroke();

    y += 40;
  }

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

export async function generateScheduleImage(params: {
  lang: Language;
  shopName: string;
  shopPhone?: string;
  customerName?: string;
  itemNote?: string;
  totalPayable: number;
  advance: number;
  markup: number;
  monthlyInstallment: number;
  rows: InstallmentScheduleRow[];
}): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const tc = t.calculator;
  const isRtl = getLanguageDir(params.lang) === 'rtl';

  const visibleRows = params.rows.slice(0, 36);
  const width = 820;
  const height = Math.max(540, 340 + visibleRows.length * 38);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 44 : 44;
  const endX = isRtl ? 44 : width - 44;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0B6B4F';
  ctx.fillRect(0, 0, width, 114);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.shopName?.trim() || t.appDefaultName, startX, 52, width - 220);
  ctx.font = `500 16px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = '#D1FAE5';
  ctx.fillText(
    [tc.printSubtitle, params.shopPhone].filter(Boolean).join(' · '),
    startX,
    86,
    width - 220
  );

  ctx.direction = 'ltr';
  ctx.textAlign = endAlign;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 22px ${SYSTEM_NUM_FONT}`;
  ctx.fillText(formatPKR(params.monthlyInstallment), endX, 64);

  let y = 152;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = startAlign;
  ctx.fillStyle = '#0F1F1A';
  ctx.font = `700 22px ${SYSTEM_UI_FONT}`;
  const headline = [params.customerName, params.itemNote].filter(Boolean).join(' — ');
  if (headline) {
    ctx.fillText(headline, startX, y, width - 88);
    y += 30;
  }

  ctx.fillStyle = '#4A5D56';
  ctx.font = `600 15px ${SYSTEM_UI_FONT}`;
  ctx.fillText(
    `${tc.totalPayableKpi}: ${formatPKR(params.totalPayable)}  ·  ${tc.downPaymentLabel.split(' ')[0]}: ${formatPKR(params.advance)}  ·  ${tc.monthlyInstallmentKpi}: ${formatPKR(params.monthlyInstallment)}`,
    startX,
    y,
    width - 88
  );

  y += 38;
  ctx.fillStyle = '#F1F5F3';
  ctx.fillRect(36, y - 24, width - 72, 36);

  const cols = isRtl
    ? { no: width - 56, due: width - 170, amt: 260, rem: 48 }
    : { no: 56, due: 170, amt: 560, rem: width - 48 };

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillStyle = '#334155';
  ctx.font = `700 15px ${SYSTEM_UI_FONT}`;
  ctx.textAlign = startAlign;
  ctx.fillText(tc.colNo, cols.no, y);
  ctx.fillText(tc.colDueDate, cols.due, y);
  ctx.textAlign = 'center';
  ctx.fillText(tc.colAmount, cols.amt, y);
  ctx.textAlign = endAlign;
  ctx.fillText(tc.colRemaining, cols.rem, y);

  y += 30;
  for (const r of visibleRows) {
    ctx.direction = 'ltr';
    ctx.textAlign = startAlign;
    ctx.fillStyle = '#4A5D56';
    ctx.font = `700 14px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(`#${r.installmentNo}`, cols.no, y);

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.fillStyle = '#0F1F1A';
    ctx.font = `600 14px ${SYSTEM_UI_FONT}`;
    ctx.fillText(formatDate(r.dueDate, params.lang), cols.due, y);

    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0B6B4F';
    ctx.font = `700 15px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(formatPKR(r.amount), cols.amt, y);

    ctx.textAlign = endAlign;
    ctx.fillStyle = '#334155';
    ctx.font = `600 14px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(formatPKR(r.remainingAfter), cols.rem, y);

    ctx.strokeStyle = '#EBF0EE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, y + 12);
    ctx.lineTo(width - 36, y + 12);
    ctx.stroke();

    y += 36;
  }

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

export async function generateMonthlySummaryImage(params: {
  lang: Language;
  shopName: string;
  shopPhone?: string;
  selectedMonth: string;
  summary: FinancialSummary;
}): Promise<{ blob: Blob; dataUrl: string }> {
  await ensureUrduFontsLoaded(params.lang);
  const SYSTEM_UI_FONT = getCanvasUiFont(params.lang);
  const t = getTranslations(params.lang);
  const tr = t.reports;
  const isRtl = getLanguageDir(params.lang) === 'rtl';
  const showProfitNumber = params.summary.salesWithCostInMonth > 0;

  const rows: Array<{ label: string; value: string; color?: string }> = [
    {
      label: tr.monthlyProfitLabel,
      value: showProfitNumber ? formatPKR(params.summary.monthlyProfit) : '—',
      color: showProfitNumber
        ? params.summary.monthlyProfit >= 0
          ? '#0B6B4F'
          : '#B91C1C'
        : '#64748B',
    },
    { label: tr.monthSalesLabel, value: formatPKR(params.summary.monthSales) },
    { label: tr.monthPurchasesLabel, value: formatPKR(params.summary.monthPurchases) },
    {
      label: tr.collectedLabel,
      value: formatPKR(params.summary.monthCollection),
      color: '#0B6B4F',
    },
    {
      label: tr.totalReceivableLabel,
      value: formatPKR(params.summary.totalReceivable),
      color: '#DC2626',
    },
    {
      label: tr.totalPayableLabel,
      value: formatPKR(params.summary.totalPayable),
      color: '#B45309',
    },
    {
      label: tr.monthlyDueOverdueLabel,
      value: formatPKR(params.summary.overdueTotal),
      color: '#B91C1C',
    },
    { label: tr.totalSalesAllTimeLabel, value: formatPKR(params.summary.allTimeSales) },
    {
      label: tr.totalPurchasesAllTimeLabel,
      value: formatPKR(params.summary.allTimePurchases),
    },
  ];

  const width = 760;
  const height = 250 + rows.length * 56;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const startX = isRtl ? width - 56 : 56;
  const endX = isRtl ? 56 : width - 56;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0B6B4F';
  ctx.fillRect(0, 0, width, 124);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 30px ${SYSTEM_UI_FONT}`;
  ctx.fillText(params.shopName?.trim() || t.appDefaultName, width / 2, 54, width - 80);
  ctx.font = `600 18px ${SYSTEM_UI_FONT}`;
  ctx.fillStyle = '#D1FAE5';
  ctx.fillText(
    tr.printMonthlyTitle(formatMonthLabel(params.selectedMonth, params.lang)),
    width / 2,
    94,
    width - 80
  );

  let y = 180;
  for (const r of rows) {
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = startAlign;
    ctx.fillStyle = '#334155';
    ctx.font = `600 20px ${SYSTEM_UI_FONT}`;
    ctx.fillText(r.label, startX, y, 400);

    ctx.direction = 'ltr';
    ctx.textAlign = endAlign;
    ctx.fillStyle = r.color || '#0F1F1A';
    ctx.font = `700 22px ${SYSTEM_NUM_FONT}`;
    ctx.fillText(r.value, endX, y);

    ctx.strokeStyle = '#EBF0EE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(44, y + 18);
    ctx.lineTo(width - 44, y + 18);
    ctx.stroke();

    y += 56;
  }

  const blob = await canvasToBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png') };
}

export async function shareOrDownloadImage(
  blob: Blob,
  filename: string,
  title: string
): Promise<ShareOrDownloadOutcome> {
  return shareOrDownloadFile({
    blob,
    filename,
    mimeType: 'image/png',
    title,
  });
}
