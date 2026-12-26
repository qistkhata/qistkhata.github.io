import { getLanguageDir, getTranslations } from '../i18n/translations';
import type { Language } from '../types/models';
import {
  type BillSummaryParams,
  calculateBalancePlan,
  formatDate,
  formatDecimalNumber,
  formatExactPKR,
  formatNumber,
  formatPKR,
  getTodayISO,
} from './formatters';

export type ReceiptPaperSize = 'a4' | '80mm' | '58mm';

const PAPER_SIZE_STORAGE_KEY = 'qk_receipt_paper_size';

export function loadSavedPaperSize(): ReceiptPaperSize {
  if (typeof window === 'undefined') return 'a4';
  try {
    const raw = window.localStorage.getItem(PAPER_SIZE_STORAGE_KEY);
    if (raw === '80mm' || raw === '58mm' || raw === 'a4') return raw;
  } catch {
    // ignore storage errors
  }
  return 'a4';
}

export function savePaperSizePreference(size: ReceiptPaperSize): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PAPER_SIZE_STORAGE_KEY, size);
  } catch {
    // ignore storage errors
  }
}

const THERMAL_OPTION_STORAGE_KEY = 'qk_thermal_printer_enabled';

export function loadThermalPrinterOptionEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(THERMAL_OPTION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveThermalPrinterOptionEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THERMAL_OPTION_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export interface ThermalPrintCapabilities {
  bluetooth: boolean;
  serial: boolean;
  anyDirectPrinter: boolean;
}

export function getThermalPrintCapabilities(): ThermalPrintCapabilities {
  if (typeof navigator === 'undefined') {
    return { bluetooth: false, serial: false, anyDirectPrinter: false };
  }
  const nav = navigator as unknown as {
    bluetooth?: { requestDevice?: unknown };
    serial?: { requestPort?: unknown };
  };
  const bluetooth = Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
  const serial = Boolean(nav.serial && typeof nav.serial.requestPort === 'function');
  return {
    bluetooth,
    serial,
    anyDirectPrinter: bluetooth || serial,
  };
}

export type ThermalConnectionKind = 'bluetooth' | 'serial';

export interface ThermalPrinterConnection {
  kind: ThermalConnectionKind;
  name: string;
}

interface BleCharacteristicLike {
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
  writeValue?: (data: BufferSource) => Promise<void>;
}

interface BleServiceLike {
  getCharacteristics: () => Promise<BleCharacteristicLike[]>;
}

interface BleServerLike {
  connected?: boolean;
  getPrimaryServices: () => Promise<BleServiceLike[]>;
  disconnect?: () => void;
}

interface BleDeviceLike {
  id?: string;
  name?: string;
  gatt?: {
    connected?: boolean;
    connect: () => Promise<BleServerLike>;
    disconnect?: () => void;
  };
  addEventListener?: (event: string, cb: () => void) => void;
}

interface SerialPortLike {
  readable?: unknown;
  writable?: WritableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

let activeBleDevice: BleDeviceLike | null = null;
let activeBleChar: BleCharacteristicLike | null = null;
let activeSerialPort: SerialPortLike | null = null;
let activeConnection: ThermalPrinterConnection | null = null;
const connectionListeners = new Set<(conn: ThermalPrinterConnection | null) => void>();

function notifyListeners(): void {
  for (const listener of connectionListeners) {
    try {
      listener(activeConnection);
    } catch {
      // ignore listener errors
    }
  }
}

export function getActiveThermalPrinter(): ThermalPrinterConnection | null {
  if (activeConnection?.kind === 'bluetooth') {
    if (!activeBleDevice?.gatt?.connected || !activeBleChar) {
      activeBleDevice = null;
      activeBleChar = null;
      activeConnection = null;
    }
  }
  return activeConnection;
}

export function subscribeThermalPrinter(
  listener: (conn: ThermalPrinterConnection | null) => void
): () => void {
  connectionListeners.add(listener);
  return () => {
    connectionListeners.delete(listener);
  };
}

export async function disconnectThermalPrinter(): Promise<void> {
  try {
    if (activeBleDevice?.gatt?.connected) {
      activeBleDevice.gatt.disconnect?.();
    }
  } catch {
    // ignore BLE disconnect errors
  }
  try {
    if (activeSerialPort) {
      await activeSerialPort.close();
    }
  } catch {
    // ignore serial close errors
  }
  activeBleDevice = null;
  activeBleChar = null;
  activeSerialPort = null;
  activeConnection = null;
  notifyListeners();
}

const COMMON_ESC_POS_BLE_SERVICES = [
  0x18f0,
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
];

export type PrinterConnectOutcome =
  | { status: 'connected'; connection: ThermalPrinterConnection }
  | { status: 'cancelled' }
  | { status: 'unsupported' }
  | { status: 'no_writable_service' }
  | { status: 'failed'; message?: string };

export async function connectBluetoothThermalPrinter(
  fallbackName = 'Bluetooth Printer'
): Promise<PrinterConnectOutcome> {
  const caps = getThermalPrintCapabilities();
  if (!caps.bluetooth) return { status: 'unsupported' };

  const nav = navigator as unknown as {
    bluetooth: {
      requestDevice: (options: {
        acceptAllDevices: boolean;
        optionalServices: Array<number | string>;
      }) => Promise<BleDeviceLike>;
    };
  };

  try {
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: COMMON_ESC_POS_BLE_SERVICES,
    });

    if (!device.gatt) {
      return { status: 'no_writable_service' };
    }

    await disconnectThermalPrinter();

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    let writableChar: BleCharacteristicLike | null = null;

    for (const service of services) {
      try {
        const chars = await service.getCharacteristics();
        for (const ch of chars) {
          if (ch.properties?.writeWithoutResponse || ch.properties?.write) {
            writableChar = ch;
            break;
          }
        }
        if (writableChar) break;
      } catch {
        // skip inaccessible characteristics
      }
    }

    if (!writableChar) {
      device.gatt.disconnect?.();
      return { status: 'no_writable_service' };
    }

    activeBleDevice = device;
    activeBleChar = writableChar;
    activeConnection = {
      kind: 'bluetooth',
      name: (device.name || '').trim() || fallbackName,
    };

    device.addEventListener?.('gattserverdisconnected', () => {
      if (activeBleDevice === device) {
        activeBleDevice = null;
        activeBleChar = null;
        activeConnection = null;
        notifyListeners();
      }
    });

    notifyListeners();
    return { status: 'connected', connection: activeConnection };
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'NotFoundError' || errName === 'AbortError') {
      return { status: 'cancelled' };
    }
    return {
      status: 'failed',
      message: err instanceof Error ? err.message : undefined,
    };
  }
}

export async function connectSerialThermalPrinter(
  fallbackName = 'USB / Serial Printer'
): Promise<PrinterConnectOutcome> {
  const caps = getThermalPrintCapabilities();
  if (!caps.serial) return { status: 'unsupported' };

  const nav = navigator as unknown as {
    serial: {
      requestPort: () => Promise<SerialPortLike>;
    };
  };

  try {
    const port = await nav.serial.requestPort();
    await disconnectThermalPrinter();
    await port.open({ baudRate: 9600 });

    activeSerialPort = port;
    const info = port.getInfo?.();
    const label = info?.usbVendorId
      ? `${fallbackName} (${info.usbVendorId.toString(16).toUpperCase()})`
      : fallbackName;

    activeConnection = {
      kind: 'serial',
      name: label,
    };
    notifyListeners();
    return { status: 'connected', connection: activeConnection };
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'NotFoundError' || errName === 'AbortError') {
      return { status: 'cancelled' };
    }
    return {
      status: 'failed',
      message: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * Converts a monochrome/high-contrast canvas into ESC/POS GS v 0 raster slices.
 * Splitting tall receipts into 200px vertical bands keeps thermal printer buffers safe.
 */
export function canvasToEscPosRaster(canvas: HTMLCanvasElement): Uint8Array {
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8Array(0);

  const width = canvas.width;
  const height = canvas.height;
  const widthBytes = Math.ceil(width / 8);
  const imgData = ctx.getImageData(0, 0, width, height).data;

  const chunks: number[] = [0x1b, 0x40]; // ESC @ initialize printer
  const bandHeight = 200;

  for (let startY = 0; startY < height; startY += bandHeight) {
    const sliceH = Math.min(bandHeight, height - startY);
    const xL = widthBytes & 0xff;
    const xH = (widthBytes >> 8) & 0xff;
    const yL = sliceH & 0xff;
    const yH = (sliceH >> 8) & 0xff;

    // GS v 0 0 xL xH yL yH
    chunks.push(0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH);

    for (let y = startY; y < startY + sliceH; y++) {
      for (let byteX = 0; byteX < widthBytes; byteX++) {
        let b = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = byteX * 8 + bit;
          if (x < width) {
            const idx = (y * width + x) * 4;
            const alpha = imgData[idx + 3];
            const lum =
              alpha < 128
                ? 255
                : 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
            if (lum < 165) {
              b |= 1 << (7 - bit);
            }
          }
        }
        chunks.push(b);
      }
    }
  }

  // Feed 4 lines + partial cut (ignored cleanly by portable printers without cutter)
  chunks.push(0x1b, 0x64, 0x04, 0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(chunks);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function printCanvasToThermalPrinter(
  canvas: HTMLCanvasElement
): Promise<'printed' | 'not_connected' | 'failed'> {
  const current = getActiveThermalPrinter();
  if (!current) return 'not_connected';

  const payload = canvasToEscPosRaster(canvas);
  if (payload.length === 0) return 'failed';

  try {
    if (current.kind === 'bluetooth' && activeBleChar) {
      const chunkSize = 96;
      for (let offset = 0; offset < payload.length; offset += chunkSize) {
        const slice = payload.slice(offset, offset + chunkSize);
        if (
          activeBleChar.properties?.writeWithoutResponse &&
          typeof activeBleChar.writeValueWithoutResponse === 'function'
        ) {
          await activeBleChar.writeValueWithoutResponse(slice);
        } else if (typeof activeBleChar.writeValue === 'function') {
          await activeBleChar.writeValue(slice);
        } else {
          return 'failed';
        }
        await sleep(16);
      }
      return 'printed';
    }

    if (current.kind === 'serial' && activeSerialPort?.writable) {
      const writer = activeSerialPort.writable.getWriter();
      try {
        const chunkSize = 1024;
        for (let offset = 0; offset < payload.length; offset += chunkSize) {
          await writer.write(payload.slice(offset, offset + chunkSize));
          await sleep(10);
        }
      } finally {
        writer.releaseLock();
      }
      return 'printed';
    }

    return 'not_connected';
  } catch {
    return 'failed';
  }
}

const SIMPLE_UI_FONT =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Arabic', 'Noto Naskh Arabic', Tahoma, Arial, sans-serif";
const NASKH_UI_FONT = `'Noto Naskh Arabic', ${SIMPLE_UI_FONT}`;
const NASTALIQ_UI_FONT = `'Noto Nastaliq Urdu', ${SIMPLE_UI_FONT}`;
const SYSTEM_NUM_FONT =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

function getThermalUiFont(lang?: Language): string {
  if (lang === 'ps') return NASKH_UI_FONT;
  if (typeof document !== 'undefined' && document.documentElement.dataset.urduFont === 'simple') {
    return SIMPLE_UI_FONT;
  }
  return NASTALIQ_UI_FONT;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

/**
 * Renders a crisp, monochrome high-contrast thermal receipt canvas at exact 203 DPI
 * dot widths (`384px` for 58mm roll, `576px` for 80mm roll).
 * Used both as the PNG preview when thermal format is selected and for ESC/POS raster printing.
 */
export function renderThermalReceiptCanvas(
  params: BillSummaryParams & { lang: Language },
  paperWidth: '80mm' | '58mm'
): HTMLCanvasElement {
  const is58 = paperWidth === '58mm';
  const width = is58 ? 384 : 576;
  const padX = is58 ? 14 : 22;
  const innerWidth = width - padX * 2;
  const uiFont = getThermalUiFont(params.lang);
  const t = getTranslations(params.lang);
  const tr = t.canvasReceipt;
  const tb = t.billModal;
  const isRtl = getLanguageDir(params.lang) === 'rtl';
  const nastaliq =
    params.lang !== 'ps' &&
    (typeof document === 'undefined' || document.documentElement.dataset.urduFont !== 'simple');

  const startX = isRtl ? width - padX : padX;
  const endX = isRtl ? padX : width - padX;
  const startAlign: CanvasTextAlign = isRtl ? 'right' : 'left';
  const endAlign: CanvasTextAlign = isRtl ? 'left' : 'right';

  const displayShopName = params.shopName?.trim() || t.appDefaultName;
  const showPrev =
    params.showPreviousBalanceBreakdown ||
    params.previousBalance !== 0 ||
    (params.thisSale !== undefined && (params.paymentReceived || 0) > 0);
  const isCredit = params.totalDueNow < 0;
  const plan =
    params.totalDueNow > 0 && params.monthlyInstallment && params.monthlyInstallment > 0
      ? calculateBalancePlan(params.totalDueNow, params.monthlyInstallment)
      : null;

  const baseSize = is58 ? 17 : 21;
  const smallSize = is58 ? 14 : 17;
  const titleSize = is58 ? 24 : 30;
  const rowStep = is58 ? (isRtl && nastaliq ? 36 : 30) : isRtl && nastaliq ? 44 : 36;
  const smallStep = is58 ? (isRtl && nastaliq ? 30 : 24) : isRtl && nastaliq ? 36 : 28;

  type DrawCommand = (ctx: CanvasRenderingContext2D) => void;
  const commands: DrawCommand[] = [];
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;

  let y = is58 ? 28 : 36;

  // Header: Shop Name + Phone + Address + Document Type
  mCtx.font = `700 ${titleSize}px ${uiFont}`;
  const shopLines = wrapTextLines(mCtx, displayShopName, innerWidth);
  for (const line of shopLines) {
    const lineY = y;
    commands.push((ctx) => {
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.font = `700 ${titleSize}px ${uiFont}`;
      ctx.fillText(line, width / 2, lineY, innerWidth);
    });
    y += is58 ? (isRtl && nastaliq ? 40 : 30) : isRtl && nastaliq ? 48 : 36;
  }

  if (params.shopPhone) {
    const lineY = y;
    const phone = params.shopPhone.trim();
    commands.push((ctx) => {
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.font = `600 ${smallSize}px ${SYSTEM_NUM_FONT}`;
      ctx.fillText(phone, width / 2, lineY, innerWidth);
    });
    y += smallStep;
  }

  if (params.shopAddress?.trim()) {
    mCtx.font = `500 ${smallSize - 1}px ${uiFont}`;
    const addrLines = wrapTextLines(mCtx, params.shopAddress.trim(), innerWidth);
    for (const line of addrLines) {
      const lineY = y;
      commands.push((ctx) => {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.font = `500 ${smallSize - 1}px ${uiFont}`;
        ctx.fillText(line, width / 2, lineY, innerWidth);
      });
      y += smallStep - 2;
    }
  }

  // Document type badge
  y += 4;
  const docTitle = params.isSale ? tb.titleSale : tb.titlePayment;
  const badgeH = is58 ? 30 : 36;
  const badgeY = y;
  commands.push((ctx) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(padX, badgeY, innerWidth, badgeH);
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${smallSize}px ${uiFont}`;
    ctx.fillText(docTitle, width / 2, badgeY + badgeH - (is58 ? 8 : 10), innerWidth - 12);
  });
  y += badgeH + 18;

  const pushDashedRule = (gapAfter = 18) => {
    const ruleY = y - 6;
    commands.push((ctx) => {
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(padX, ruleY);
      ctx.lineTo(width - padX, ruleY);
      ctx.stroke();
      ctx.restore();
    });
    y += gapAfter;
  };

  const pushSolidRule = (gapAfter = 18) => {
    const ruleY = y - 6;
    commands.push((ctx) => {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(padX, ruleY);
      ctx.lineTo(width - padX, ruleY);
      ctx.stroke();
    });
    y += gapAfter;
  };

  const pushKeyValueRow = (
    label: string,
    value: string,
    opts?: { isNum?: boolean; bold?: boolean; big?: boolean }
  ) => {
    const fontSize = opts?.big ? baseSize + 3 : baseSize;
    const weight = opts?.bold || opts?.big ? '700' : '500';
    mCtx.font = `${weight} ${fontSize}px ${opts?.isNum ? SYSTEM_NUM_FONT : uiFont}`;
    const valW = mCtx.measureText(value).width;
    mCtx.font = `${weight} ${fontSize}px ${uiFont}`;
    const lblW = mCtx.measureText(label).width;

    // Stack on narrow thermal rolls when label + value would collide
    if (lblW + valW + 14 > innerWidth) {
      const ly = y;
      commands.push((ctx) => {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = startAlign;
        ctx.fillStyle = '#000000';
        ctx.font = `${weight} ${fontSize}px ${uiFont}`;
        ctx.fillText(label, startX, ly, innerWidth);
      });
      y += smallStep;
      const vy = y;
      commands.push((ctx) => {
        ctx.direction = opts?.isNum ? 'ltr' : isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = endAlign;
        ctx.fillStyle = '#000000';
        ctx.font = `700 ${fontSize}px ${opts?.isNum ? SYSTEM_NUM_FONT : uiFont}`;
        ctx.fillText(value, endX, vy, innerWidth);
      });
      y += rowStep;
    } else {
      const ry = y;
      commands.push((ctx) => {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = startAlign;
        ctx.fillStyle = '#000000';
        ctx.font = `${weight} ${fontSize}px ${uiFont}`;
        ctx.fillText(label, startX, ry, innerWidth * 0.58);

        ctx.direction = opts?.isNum ? 'ltr' : isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = endAlign;
        ctx.font = `700 ${fontSize}px ${opts?.isNum ? SYSTEM_NUM_FONT : uiFont}`;
        ctx.fillText(value, endX, ry, innerWidth * 0.52);
      });
      y += rowStep;
    }
  };

  // Receipt No & Date
  if (params.receiptNo) {
    pushKeyValueRow(tr.receiptNo('').replace(/[:：]\s*$/, ''), params.receiptNo, {
      isNum: true,
      bold: true,
    });
  }
  pushKeyValueRow(tr.date('').replace(/[:：]\s*$/, ''), formatDate(params.date, params.lang));
  if (params.method) {
    pushKeyValueRow(tr.method, t.paymentMethods[params.method]);
  }
  pushDashedRule();

  // Customer info
  pushKeyValueRow(tr.customerName, params.customerName, { bold: true });
  if (params.customerPhone) {
    pushKeyValueRow(tr.phone, params.customerPhone, { isNum: true });
  }
  pushDashedRule();

  // Items table (when present)
  if (params.items && params.items.length > 0) {
    const validItems = params.items.filter(
      (it) => (it.name || '').trim().length > 0 || it.total > 0
    );
    if (validItems.length > 0) {
      const headY = y;
      commands.push((ctx) => {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = startAlign;
        ctx.fillStyle = '#000000';
        ctx.font = `700 ${smallSize}px ${uiFont}`;
        ctx.fillText(tr.items, startX, headY, innerWidth * 0.6);
        ctx.textAlign = endAlign;
        ctx.fillText(t.itemsSheet.lineTotalLabel, endX, headY, innerWidth * 0.4);
      });
      y += smallStep;

      for (const it of validItems) {
        const itemName = (it.name || '').trim() || 'Item';
        const qtyRate = `${formatDecimalNumber(it.qty)} × ${formatExactPKR(it.unitPrice)}`;
        const lineTotal = formatExactPKR(it.total);

        const ny = y;
        commands.push((ctx) => {
          ctx.direction = isRtl ? 'rtl' : 'ltr';
          ctx.textAlign = startAlign;
          ctx.fillStyle = '#000000';
          ctx.font = `700 ${smallSize}px ${uiFont}`;
          ctx.fillText(itemName, startX, ny, innerWidth);
        });
        y += smallStep - 2;

        const qy = y;
        commands.push((ctx) => {
          ctx.direction = 'ltr';
          ctx.textAlign = startAlign;
          ctx.fillStyle = '#000000';
          ctx.font = `500 ${smallSize - 1}px ${SYSTEM_NUM_FONT}`;
          ctx.fillText(qtyRate, startX, qy, innerWidth * 0.52);

          ctx.textAlign = endAlign;
          ctx.font = `700 ${smallSize}px ${SYSTEM_NUM_FONT}`;
          ctx.fillText(lineTotal, endX, qy, innerWidth * 0.46);
        });
        y += smallStep + 4;
      }
      pushDashedRule();
    }
  }

  if (params.itemNote) {
    mCtx.font = `600 ${smallSize}px ${uiFont}`;
    const noteLines = wrapTextLines(mCtx, `${tr.itemNote}: ${params.itemNote}`, innerWidth);
    for (const line of noteLines) {
      const ly = y;
      commands.push((ctx) => {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = startAlign;
        ctx.fillStyle = '#000000';
        ctx.font = `600 ${smallSize}px ${uiFont}`;
        ctx.fillText(line, startX, ly, innerWidth);
      });
      y += smallStep;
    }
    pushDashedRule();
  }

  // Amounts Breakdown
  if (showPrev) {
    pushKeyValueRow(tr.previousBalance, formatPKR(params.previousBalance), { isNum: true });
  }
  if (params.thisSale !== undefined) {
    pushKeyValueRow(tr.thisSale, formatExactPKR(params.thisSale), { isNum: true, bold: true });
  }
  if (params.paymentReceived !== undefined && params.paymentReceived > 0) {
    pushKeyValueRow(tr.paymentReceived, formatPKR(params.paymentReceived), {
      isNum: true,
      bold: true,
    });
  }

  pushSolidRule(18);
  pushKeyValueRow(
    isCredit ? tr.customerCredit : tr.totalDueNow,
    formatPKR(Math.abs(params.totalDueNow)),
    { isNum: true, bold: true, big: true }
  );
  pushSolidRule(16);

  // Installment info when balance > 0
  if (
    params.totalDueNow > 0 &&
    ((params.activePlans && params.activePlans.length > 0) ||
      (params.monthlyInstallment && params.monthlyInstallment > 0) ||
      params.nextDueDate)
  ) {
    if (params.activePlans && params.activePlans.length > 0) {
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
        pushKeyValueRow(title, formatPKR(p.remainingAmount), {
          isNum: true,
          bold: true,
        });
        pushKeyValueRow(
          p.isUdhaar
            ? t.ledger.udhaarSingleLabel
            : `${formatPKR(p.monthlyAmount)} · ${t.ledger.planMonthsLeft(p.monthsLeft)}`,
          p.nextFutureDueDate ? formatDate(p.nextFutureDueDate, params.lang) : ''
        );
        if (p.overdueAmount > 0 && p.overdueSinceDate) {
          pushKeyValueRow(
            t.ledger.overdueSinceLine(
              formatPKR(p.overdueAmount),
              formatDate(p.overdueSinceDate, params.lang)
            ),
            '',
            { bold: true }
          );
        }
        if (p.dueTodayAmount > 0) {
          pushKeyValueRow(
            t.ledger.dueTodayAmountLine(formatPKR(p.dueTodayAmount)),
            '',
            { bold: true }
          );
        }
      }
    } else {
      if (params.monthlyInstallment && params.monthlyInstallment > 0) {
        pushKeyValueRow(tr.monthlyInstallment, formatPKR(params.monthlyInstallment), {
          isNum: true,
          bold: true,
        });
      }
      if (plan && plan.months > 0) {
        pushKeyValueRow(tr.remainingMonths, tb.remainingMonthsCount(plan.months), { bold: true });
        pushKeyValueRow(
          tr.installmentPlan,
          tb.remainingMonthsBreakdown(
            plan.regularCount,
            formatPKR(plan.regularAmount),
            plan.months,
            plan.hasDifferentLast ? formatPKR(plan.lastInstallment) : undefined
          ),
          { isNum: true }
        );
      }
      if (params.nextDueDate && params.nextDueDate > getTodayISO()) {
        pushKeyValueRow(tr.nextDueDate, formatDate(params.nextDueDate, params.lang), {
          bold: true,
        });
      }
    }
    pushDashedRule();
  }

  if (params.isCashSale) {
    mCtx.font = `600 ${smallSize - 1}px ${uiFont}`;
    const cashLines = wrapTextLines(mCtx, tb.cashSaleNoBalanceChange, innerWidth);
    for (const line of cashLines) {
      const ly = y;
      commands.push((ctx) => {
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.font = `600 ${smallSize - 1}px ${uiFont}`;
        ctx.fillText(line, width / 2, ly, innerWidth);
      });
      y += smallStep;
    }
  }

  // Footer
  y += 6;
  mCtx.font = `500 ${smallSize - 2}px ${uiFont}`;
  const footerLines = wrapTextLines(mCtx, tr.footer, innerWidth);
  for (const line of footerLines) {
    const ly = y;
    commands.push((ctx) => {
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.font = `500 ${smallSize - 2}px ${uiFont}`;
      ctx.fillText(line, width / 2, ly, innerWidth);
    });
    y += smallStep - 2;
  }

  const totalHeight = Math.max(240, y + 18);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalHeight);

  for (const cmd of commands) {
    cmd(ctx);
  }

  return canvas;
}
