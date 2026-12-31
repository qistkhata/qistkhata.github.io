import {
  GOOGLE_CLIENT_ID,
  GOOGLE_DRIVE_SCOPE,
  MAX_DRIVE_BACKUPS,
  isGoogleClientConfigured,
} from '../config';
import {
  WALLET_SYS_CAT_BIZ_COLLECTION,
  WALLET_SYS_CAT_BIZ_PAYMENT,
  consumePendingOAuthIntent,
  migrateLegacyV1Data,
  savePendingOAuthIntent,
} from '../db/indexedDb';
import { getTranslations } from '../i18n/translations';
import { normalizeLocalDateISO, toLocalDateISO } from '../utils/localDate';
import type {
  AppDataSnapshot,
  AppSettings,
  BackupPayload,
  BackupPayloadV1,
  BackupPayloadV2,
  Business,
  Customer,
  DriveBackupFile,
  EncryptedBackupEnvelope,
  Language,
  LedgerEntry,
  Supplier,
  SupplierEntry,
  StockItem,
  WalletAccount,
  WalletCategory,
  WalletEntry,
} from '../types/models';
import {
  decryptBackupEnvelope,
  encryptBackupPayload,
  isEncryptedEnvelope,
} from '../utils/crypto';
import { detectPlatform } from '../utils/platform';

let cachedAccessToken: string | null = null;
let cachedTokenExpiry = 0;

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

export const CANONICAL_SYNC_FILE = 'qistkhata-sync.json';
export const CANONICAL_SYNC_ENC_FILE = 'qistkhata-sync.enc.json';
export const CANONICAL_SYNC_FILE_PREFIX = 'qistkhata-sync-';
export const CLOCK_CHECK_FILE_PREFIX = '__clock-check-';

export function isClockCheckTempFileName(name?: string): boolean {
  return Boolean(name && name.startsWith(CLOCK_CHECK_FILE_PREFIX));
}

export function isCanonicalSyncFileName(name?: string): boolean {
  if (!name || isClockCheckTempFileName(name)) return false;
  if (name === CANONICAL_SYNC_FILE || name === CANONICAL_SYNC_ENC_FILE) {
    return true;
  }
  return name.startsWith(CANONICAL_SYNC_FILE_PREFIX) && name.endsWith('.json');
}

export function buildImmutableCanonicalSyncFileName(
  encrypted: boolean,
  deviceId?: string
): string {
  const safeDevice =
    (deviceId || 'device').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'device';
  const unique =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  const ext = encrypted ? '.enc.json' : '.json';
  return `${CANONICAL_SYNC_FILE_PREFIX}${safeDevice}-${Date.now()}-${unique}${ext}`;
}

export class OAuthRedirectInitiatedError extends Error {
  constructor() {
    super('OAUTH_REDIRECT_INITIATED');
    this.name = 'OAuthRedirectInitiatedError';
  }
}

export class DriveSyncConflictError extends Error {
  constructor() {
    super('DRIVE_SYNC_CONFLICT');
    this.name = 'DriveSyncConflictError';
  }
}

export class DriveFileNotFoundError extends Error {
  public readonly fileId: string;
  constructor(fileId: string, message: string) {
    super(message);
    this.name = 'DriveFileNotFoundError';
    this.fileId = fileId;
  }
}

export function clearDriveSession(): void {
  if (cachedAccessToken && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(cachedAccessToken);
    } catch {
      // ignore revoke errors when offline
    }
  }
  cachedAccessToken = null;
  cachedTokenExpiry = 0;
}

export function hasActiveDriveToken(): boolean {
  return Boolean(cachedAccessToken && Date.now() < cachedTokenExpiry - 30_000);
}

export function getActiveDriveToken(): string | null {
  return hasActiveDriveToken() ? cachedAccessToken : null;
}

export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export type DriveClockCheckResult =
  | { ok: true; serverTimeMs: number; skewMs: number }
  | {
      ok: false;
      reason: 'clock_skew' | 'server_time_unavailable';
      serverTimeMs?: number;
      skewMs?: number;
      errorMessage: string;
    };

/**
 * Validates the device clock against Google Drive's HTTP Date response header.
 * Never guesses when the server time header is missing or unparseable.
 */
export function verifyDriveServerClock(
  serverDateHeader: string | null | undefined,
  lang: Language,
  localNowMs: number = Date.now()
): DriveClockCheckResult {
  const errText = getTranslations(lang).driveErrors;
  if (!serverDateHeader || !serverDateHeader.trim()) {
    return {
      ok: false,
      reason: 'server_time_unavailable',
      errorMessage: errText.serverTimeUnavailable,
    };
  }
  const serverTimeMs = Date.parse(serverDateHeader);
  if (!Number.isFinite(serverTimeMs)) {
    return {
      ok: false,
      reason: 'server_time_unavailable',
      errorMessage: errText.serverTimeUnavailable,
    };
  }
  const skewMs = Math.abs(localNowMs - serverTimeMs);
  if (skewMs > MAX_CLOCK_SKEW_MS) {
    const diffMinutes = Math.max(1, Math.round(skewMs / 60_000));
    return {
      ok: false,
      reason: 'clock_skew',
      serverTimeMs,
      skewMs,
      errorMessage: errText.clockSkewWarning(diffMinutes),
    };
  }
  return { ok: true, serverTimeMs, skewMs };
}

function buildClockCheckTempFileName(): string {
  const uniquePart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${CLOCK_CHECK_FILE_PREFIX}${uniquePart}.tmp`;
}

/**
 * Fallback server-time probe when CORS hides the HTTP Date header:
 * creates a tiny metadata-only temp file in appDataFolder with a unique
 * __clock-check- name, reads its Google-assigned createdTime, then deletes
 * ONLY that exact returned file id. Even if delete fails, its prefix ensures
 * it is never treated as a sync or backup file.
 */
export async function fetchDriveServerTimeViaTempFile(
  accessToken: string,
  lang: Language
): Promise<string | null> {
  const errText = getTranslations(lang).driveErrors;
  const tempName = buildClockCheckTempFileName();
  let createdId: string | null = null;
  let createdTime: string | null = null;

  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/files?fields=id,name,createdTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: tempName,
          parents: ['appDataFolder'],
          mimeType: 'application/octet-stream',
        }),
      }
    );

    if (res.status === 401) {
      cachedAccessToken = null;
      cachedTokenExpiry = 0;
      throw new Error(errText.sessionExpired);
    }

    if (!res.ok) {
      return null;
    }

    const json = (await res.json()) as {
      id?: string;
      name?: string;
      createdTime?: string;
    };

    if (typeof json?.id === 'string' && json.id.trim()) {
      createdId = json.id.trim();
    }

    if (
      typeof json?.createdTime === 'string' &&
      Number.isFinite(Date.parse(json.createdTime))
    ) {
      createdTime = json.createdTime;
    }
  } catch (err) {
    if (err instanceof Error && err.message === errText.sessionExpired) {
      throw err;
    }
    return null;
  } finally {
    if (createdId) {
      try {
        await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(createdId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
      } catch {
        // Ignore cleanup failure; the __clock-check- prefix keeps this file
        // isolated from all sync and backup listings.
      }
    }
  }

  return createdTime;
}

export type DriveClockCheckWithSourceResult = DriveClockCheckResult & {
  source: 'header' | 'temp_file' | 'none';
};

/**
 * Checks device clock against Google Drive server time.
 * Uses the HTTP Date header when readable; otherwise falls back to reading
 * createdTime from a short-lived temporary file in appDataFolder.
 * Stops safely with server_time_unavailable if neither method returns a valid time.
 */
export async function verifyDriveServerClockWithFallback(params: {
  serverDateHeader: string | null | undefined;
  accessToken: string;
  lang: Language;
  localNowMs?: number;
}): Promise<DriveClockCheckWithSourceResult> {
  const headerResult = verifyDriveServerClock(
    params.serverDateHeader,
    params.lang,
    params.localNowMs ?? Date.now()
  );

  if (headerResult.ok || headerResult.reason === 'clock_skew') {
    return { ...headerResult, source: 'header' };
  }

  const tempCreatedTime = await fetchDriveServerTimeViaTempFile(
    params.accessToken,
    params.lang
  );
  if (!tempCreatedTime) {
    return {
      ...verifyDriveServerClock(null, params.lang, params.localNowMs ?? Date.now()),
      source: 'none',
    };
  }

  const tempResult = verifyDriveServerClock(
    tempCreatedTime,
    params.lang,
    params.localNowMs ?? Date.now()
  );
  return { ...tempResult, source: 'temp_file' };
}

export interface DriveAccountInfo {
  email?: string;
  name?: string;
}

/**
 * Reads the signed-in Google account's display name and email from Drive API v3
 * using only the existing drive.appdata OAuth token (no extra profile/email scopes needed).
 */
export async function fetchDriveAccountInfo(
  accessToken: string
): Promise<DriveAccountInfo | null> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      user?: { displayName?: string; emailAddress?: string };
    };
    const email = json.user?.emailAddress?.trim() || undefined;
    const name = json.user?.displayName?.trim() || undefined;
    if (!email && !name) return null;
    return { email, name };
  } catch {
    return null;
  }
}

function generateOAuthNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

async function startRedirectOAuthFlow(action: 'backup' | 'restore'): Promise<never> {
  const nonce = generateOAuthNonce();
  await savePendingOAuthIntent({
    action,
    nonce,
    createdAt: Date.now(),
  });

  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const state = `qk_${action}_${nonce}`;
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: GOOGLE_DRIVE_SCOPE,
    include_granted_scopes: 'true',
    prompt: 'select_account',
    state,
  });

  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  throw new OAuthRedirectInitiatedError();
}

export async function checkOAuthRedirectCallback(lang: Language): Promise<
  | { status: 'none' }
  | { status: 'success'; action: 'backup' | 'restore'; accessToken: string }
  | { status: 'error'; message: string }
> {
  if (typeof window === 'undefined' || !window.location.hash) {
    return { status: 'none' };
  }

  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash.includes('access_token=') && !rawHash.includes('error=')) {
    return { status: 'none' };
  }

  const params = new URLSearchParams(rawHash);
  const accessToken = params.get('access_token');
  const expiresIn = Number(params.get('expires_in') || 3500);
  const state = params.get('state') || '';
  const error = params.get('error');

  try {
    window.history.replaceState(
      null,
      document.title,
      window.location.pathname + window.location.search
    );
  } catch {
    // ignore history restriction
  }

  const intent = await consumePendingOAuthIntent();
  const errText = getTranslations(lang).driveErrors;

  if (error || !accessToken) {
    return {
      status: 'error',
      message: error === 'access_denied' ? errText.popupClosed : errText.redirectError,
    };
  }

  if (
    !intent ||
    Date.now() - intent.createdAt > 15 * 60 * 1000 ||
    state !== `qk_${intent.action}_${intent.nonce}`
  ) {
    return {
      status: 'error',
      message: errText.redirectError,
    };
  }

  cachedAccessToken = accessToken;
  cachedTokenExpiry = Date.now() + expiresIn * 1000;
  return {
    status: 'success',
    action: intent.action,
    accessToken,
  };
}

export async function requestDriveAccessToken(
  lang: Language,
  options: {
    forcePrompt?: boolean;
    hasKnownAccount?: boolean;
    action?: 'backup' | 'restore';
  } = {}
): Promise<string> {
  const { forcePrompt = false, hasKnownAccount = false, action = 'backup' } = options;
  const errText = getTranslations(lang).driveErrors;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(errText.offline);
  }

  if (!isGoogleClientConfigured()) {
    throw new Error(errText.clientIdMissing);
  }

  if (!forcePrompt && hasActiveDriveToken() && cachedAccessToken) {
    return cachedAccessToken;
  }

  const platform = detectPlatform();
  if (platform.isIOS && platform.isStandalone) {
    return startRedirectOAuthFlow(action);
  }

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    if (platform.isIOS) {
      return startRedirectOAuthFlow(action);
    }
    throw new Error(errText.gisNotLoaded);
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      fn();
    };

    const timeoutId = window.setTimeout(() => {
      finish(() => reject(new Error(errText.popupBlocked)));
    }, 90_000);

    try {
      const client = oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: GOOGLE_DRIVE_SCOPE,
        callback: (resp) => {
          finish(() => {
            if (resp.error || !resp.access_token) {
              reject(
                new Error(resp.error_description || resp.error || errText.signInFailed)
              );
              return;
            }
            cachedAccessToken = resp.access_token;
            cachedTokenExpiry = Date.now() + (resp.expires_in || 3500) * 1000;
            resolve(resp.access_token);
          });
        },
        error_callback: (err) => {
          finish(() => {
            if (err?.type === 'popup_failed_to_open') {
              reject(new Error(errText.popupBlocked));
            } else if (err?.type === 'popup_closed') {
              reject(new Error(errText.popupClosed));
            } else {
              reject(new Error(err?.message || errText.signInError));
            }
          });
        },
      });

      const shouldPickAccount = forcePrompt || !hasKnownAccount;
      client.requestAccessToken({ prompt: shouldPickAccount ? 'select_account' : '' });
    } catch {
      finish(() => reject(new Error(errText.signInError)));
    }
  });
}

export function buildBackupPayload(snapshot: AppDataSnapshot): BackupPayloadV2 {
  return {
    app: 'qist-khata',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    data: {
      businesses: snapshot.businesses,
      customers: snapshot.customers,
      ledgerEntries: snapshot.ledgerEntries,
      suppliers: snapshot.suppliers || [],
      supplierEntries: snapshot.supplierEntries || [],
      stockItems: snapshot.stockItems || [],
      walletAccounts: snapshot.walletAccounts || [],
      walletCategories: snapshot.walletCategories || [],
      walletEntries: snapshot.walletEntries || [],
      settings: {
        shopName: snapshot.settings.shopName,
        shopPhone: snapshot.settings.shopPhone,
        activeBusinessId: snapshot.settings.activeBusinessId,
        language: snapshot.settings.language,
        urduFont: snapshot.settings.urduFont || 'nastaliq',
        remindEvery20Entries: snapshot.settings.remindEvery20Entries,
        nextReceiptSeq: snapshot.settings.nextReceiptSeq,
        deviceReceiptSeqs: snapshot.settings.deviceReceiptSeqs,
        walletLinkBusiness: snapshot.settings.walletLinkBusiness,
        walletDefaultBusinessAccountId: snapshot.settings.walletDefaultBusinessAccountId,
        updatedAt: snapshot.settings.updatedAt,
        deletedAt: snapshot.settings.deletedAt ?? null,
      },
    },
  };
}

/**
 * Normalizes both v2 and legacy v1 Google Drive backup payloads into the v2 multi-business ledger model.
 */
export function normalizeBackupPayload(payload: BackupPayload): {
  businesses: Business[];
  customers: Customer[];
  ledgerEntries: LedgerEntry[];
  suppliers: Supplier[];
  supplierEntries: SupplierEntry[];
  stockItems: StockItem[];
  walletAccounts: WalletAccount[];
  walletCategories: WalletCategory[];
  walletEntries: WalletEntry[];
  settingsPatch: Partial<AppSettings>;
} {
  const fallbackNow = payload.exportedAt || new Date().toISOString();

  if (payload.schemaVersion === 2 && 'ledgerEntries' in payload.data) {
    const businesses: Business[] = (payload.data.businesses || []).map((b) => ({
      ...b,
      updatedAt: b.updatedAt || b.createdAt || fallbackNow,
      deletedAt: b.deletedAt === undefined ? null : b.deletedAt,
    }));
    const hasBusinessScopedOrphans =
      businesses.length === 0 &&
      ((payload.data.customers || []).length > 0 ||
        (payload.data.ledgerEntries || []).length > 0 ||
        (payload.data.suppliers || []).length > 0 ||
        (payload.data.supplierEntries || []).length > 0 ||
        (payload.data.stockItems || []).length > 0);
    const fallbackBiz: Business | undefined =
      businesses.find((b) => !b.deletedAt) ||
      businesses[0] ||
      (hasBusinessScopedOrphans
        ? {
            id: 'biz_restored_1',
            name: payload.data.settings?.shopName || 'قسط کھاتہ',
            phone: payload.data.settings?.shopPhone || '',
            createdAt: fallbackNow,
            updatedAt: fallbackNow,
            deletedAt: null,
          }
        : undefined);
    const finalBusinesses =
      businesses.length > 0 ? businesses : fallbackBiz ? [fallbackBiz] : [];
    const activeBusinesses = finalBusinesses.filter((b) => !b.deletedAt);
    const defaultActiveBizId = (activeBusinesses[0] || fallbackBiz)?.id || '';

    return {
      businesses: finalBusinesses,
      customers: (payload.data.customers || []).map((c) => ({
        ...c,
        businessId: c.businessId || defaultActiveBizId,
        updatedAt: c.updatedAt || c.createdAt || fallbackNow,
        deletedAt: c.deletedAt === undefined ? null : c.deletedAt,
      })),
      ledgerEntries: (payload.data.ledgerEntries || []).map((e) => ({
        ...e,
        businessId: e.businessId || defaultActiveBizId,
        updatedAt: e.updatedAt || e.createdAt || fallbackNow,
        deletedAt: e.deletedAt === undefined ? null : e.deletedAt,
      })),
      suppliers: (payload.data.suppliers || []).map((s) => ({
        ...s,
        businessId: s.businessId || defaultActiveBizId,
        updatedAt: s.updatedAt || s.createdAt || fallbackNow,
        deletedAt: s.deletedAt === undefined ? null : s.deletedAt,
      })),
      supplierEntries: (payload.data.supplierEntries || []).map((se) => ({
        ...se,
        businessId: se.businessId || defaultActiveBizId,
        updatedAt: se.updatedAt || se.createdAt || fallbackNow,
        deletedAt: se.deletedAt === undefined ? null : se.deletedAt,
      })),
      stockItems: (payload.data.stockItems || []).map((st) => ({
        ...st,
        businessId: st.businessId || defaultActiveBizId,
        updatedAt: st.updatedAt || st.createdAt || fallbackNow,
        deletedAt: st.deletedAt === undefined ? null : st.deletedAt,
      })),
      walletAccounts: (payload.data.walletAccounts || []).map((wa) => ({
        ...wa,
        openingBalance: Number.isFinite(Number(wa.openingBalance))
          ? Math.round(Number(wa.openingBalance))
          : 0,
        updatedAt: wa.updatedAt || wa.createdAt || fallbackNow,
        deletedAt: wa.deletedAt === undefined ? null : wa.deletedAt,
      })),
      walletCategories: (payload.data.walletCategories || []).map((wc) => {
        const isSystem =
          Boolean(wc.isSystem) ||
          wc.id === WALLET_SYS_CAT_BIZ_COLLECTION ||
          wc.id === WALLET_SYS_CAT_BIZ_PAYMENT;
        return {
          ...wc,
          isDefault: Boolean(wc.isDefault) || isSystem,
          isSystem: isSystem || undefined,
          updatedAt: wc.updatedAt || fallbackNow,
          deletedAt: wc.deletedAt === undefined ? null : wc.deletedAt,
        };
      }),
      walletEntries: (payload.data.walletEntries || []).map((we) => ({
        ...we,
        amount: Math.max(0, Math.round(Number(we.amount || 0))),
        date: normalizeLocalDateISO(we.date),
        source: we.source === 'business' ? 'business' : 'manual',
        linkedType:
          we.linkedType === 'ledgerEntry' ||
          we.linkedType === 'purchase' ||
          we.linkedType === 'supplierPayment'
            ? we.linkedType
            : undefined,
        linkedId: we.linkedId || undefined,
        businessId: we.businessId || undefined,
        updatedAt: we.updatedAt || we.createdAt || fallbackNow,
        deletedAt: we.deletedAt === undefined ? null : we.deletedAt,
      })),
      settingsPatch: (() => {
        const rawSettings = payload.data.settings as Partial<AppSettings> | undefined;
        const { deviceId: _remoteDeviceId, ...restSettings } = rawSettings || {};
        return {
          ...restSettings,
          walletLinkBusiness: rawSettings?.walletLinkBusiness ?? true,
          walletDefaultBusinessAccountId: rawSettings?.walletDefaultBusinessAccountId,
          activeBusinessId:
            rawSettings?.activeBusinessId &&
            activeBusinesses.some((b) => b.id === rawSettings.activeBusinessId)
              ? rawSettings.activeBusinessId
              : defaultActiveBizId,
          updatedAt: rawSettings?.updatedAt || fallbackNow,
          deletedAt: rawSettings?.deletedAt === undefined ? null : rawSettings.deletedAt,
        };
      })(),
    };
  }

  // Legacy v1 backup -> auto-migrate into Business 1 + unified ledgerEntries
  const legacyPayload = payload as BackupPayloadV1;
  const migrated = migrateLegacyV1Data({
    rawCustomers: legacyPayload.data.customers || [],
    sales: legacyPayload.data.sales || [],
    installments: legacyPayload.data.installments || [],
    payments: legacyPayload.data.payments || [],
    shopName: legacyPayload.data.settings?.shopName,
    shopPhone: legacyPayload.data.settings?.shopPhone,
  });

  return {
    businesses: migrated.businesses,
    customers: migrated.customers,
    ledgerEntries: migrated.ledgerEntries,
    suppliers: [],
    supplierEntries: [],
    stockItems: [],
    walletAccounts: [],
    walletCategories: [],
    walletEntries: [],
    settingsPatch: {
      ...legacyPayload.data.settings,
      activeBusinessId: migrated.primaryBusinessId,
      updatedAt: fallbackNow,
      deletedAt: null,
    },
  };
}

interface DriveRawFile {
  id: string;
  name: string;
  createdTime: string;
  modifiedTime?: string;
  size?: string;
  version?: string;
  headRevisionId?: string;
}

function mapDriveRawFile(f: DriveRawFile, etag?: string): DriveBackupFile {
  return {
    id: f.id,
    name: f.name,
    createdTime: f.createdTime,
    modifiedTime: f.modifiedTime,
    size: Number(f.size || 0),
    version: f.version,
    headRevisionId: f.headRevisionId,
    etag,
    isCanonical: isCanonicalSyncFileName(f.name),
  };
}

export function sortCanonicalFilesOldestFirst(files: DriveBackupFile[]): DriveBackupFile[] {
  return [...files].sort((a, b) => {
    const aMs = Date.parse(a.createdTime || '');
    const bMs = Date.parse(b.createdTime || '');
    const aValid = Number.isFinite(aMs);
    const bValid = Number.isFinite(bMs);
    if (aValid && bValid && aMs !== bMs) return aMs - bMs;
    if (aValid !== bValid) return aValid ? -1 : 1;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
}

export async function findCanonicalSyncFilesWithServerTime(
  accessToken: string,
  lang: Language
): Promise<{ files: DriveBackupFile[]; serverDateHeader: string | null }> {
  const errText = getTranslations(lang).driveErrors;
  const collected: DriveRawFile[] = [];
  let pageToken: string | undefined;
  let serverDateHeader: string | null = null;

  do {
    const params = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken,files(id,name,createdTime,modifiedTime,size,version,headRevisionId)',
      orderBy: 'createdTime asc',
      pageSize: '100',
      q: `(name = '${CANONICAL_SYNC_FILE}' or name = '${CANONICAL_SYNC_ENC_FILE}' or name contains '${CANONICAL_SYNC_FILE_PREFIX}') and trashed = false`,
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (res.status === 401) {
      cachedAccessToken = null;
      cachedTokenExpiry = 0;
      throw new Error(errText.sessionExpired);
    }

    if (!res.ok) {
      throw new Error(errText.listFailed(res.status));
    }

    const dateHdr = res.headers.get('date');
    if (dateHdr && !serverDateHeader) {
      serverDateHeader = dateHdr;
    }

    const json = (await res.json()) as { files?: DriveRawFile[]; nextPageToken?: string };
    if (json.files && json.files.length > 0) {
      collected.push(...json.files);
    }
    pageToken = json.nextPageToken || undefined;
  } while (pageToken);

  return {
    files: sortCanonicalFilesOldestFirst(
      collected
        .filter((f) => isCanonicalSyncFileName(f.name))
        .map((f) => mapDriveRawFile(f))
    ),
    serverDateHeader,
  };
}

export async function findCanonicalSyncFiles(
  accessToken: string,
  lang: Language
): Promise<DriveBackupFile[]> {
  const { files } = await findCanonicalSyncFilesWithServerTime(accessToken, lang);
  return files;
}

export type ReadAllCanonicalResult =
  | {
      ok: true;
      primaryFile: DriveBackupFile;
      primaryRevision: {
        etag?: string;
        headRevisionId?: string;
        version?: string;
        modifiedTime?: string;
      };
      primaryPayload: BackupPayload;
      extraFiles: DriveBackupFile[];
      extraPayloads: BackupPayload[];
      adoptedPassword?: string;
    }
  | {
      ok: false;
      reason: 'password_required' | 'decrypt_failed';
      failedFile: DriveBackupFile;
      envelope: EncryptedBackupEnvelope;
      errorMessage: string;
    };

/**
 * Downloads and decrypts EVERY canonical sync file before any merge, upload,
 * or delete occurs. Stops immediately if any file cannot be read or decrypted
 * with the current password so no data is ever overwritten or removed.
 */
export async function readAllCanonicalSyncFiles(params: {
  accessToken: string;
  canonicalFiles: DriveBackupFile[];
  lang: Language;
  candidatePassword?: string;
  hasLocalPasswordEnabled: boolean;
}): Promise<ReadAllCanonicalResult> {
  const errText = getTranslations(params.lang).driveErrors;
  const hasCandidatePassword = Boolean(params.candidatePassword && params.candidatePassword.trim());
  const maxRelistAttempts = 2;
  let currentFiles = params.canonicalFiles;

  for (let attempt = 0; attempt <= maxRelistAttempts; attempt++) {
    const sorted = sortCanonicalFilesOldestFirst(currentFiles);
    const primaryFile = sorted[0];
    const extraFiles = sorted.slice(1);

    let primaryPayload: BackupPayload | null = null;
    let primaryRevision: {
      etag?: string;
      headRevisionId?: string;
      version?: string;
      modifiedTime?: string;
    } = {};
    const extraPayloads: BackupPayload[] = [];
    let adoptedPassword: string | undefined;
    let missingFileError: DriveFileNotFoundError | null = null;

    for (let i = 0; i < sorted.length; i++) {
      const file = sorted[i];
      let downloaded: Awaited<ReturnType<typeof downloadDriveBackup>>;
      try {
        downloaded = await downloadDriveBackup(params.accessToken, file.id, params.lang);
      } catch (err) {
        if (err instanceof DriveFileNotFoundError && attempt < maxRelistAttempts) {
          missingFileError = err;
          break;
        }
        throw err;
      }

      let payload: BackupPayload;
      if (downloaded.encrypted) {
        if (!hasCandidatePassword) {
          return {
            ok: false,
            reason: 'password_required',
            failedFile: file,
            envelope: downloaded.envelope,
            errorMessage: errText.syncUnreadablePasswordRequired,
          };
        }
        try {
          payload = await unlockEncryptedBackup(
            downloaded.envelope,
            params.candidatePassword!,
            params.lang
          );
          if (!params.hasLocalPasswordEnabled && !adoptedPassword) {
            adoptedPassword = params.candidatePassword;
          }
        } catch {
          return {
            ok: false,
            reason: 'decrypt_failed',
            failedFile: file,
            envelope: downloaded.envelope,
            errorMessage: errText.syncUnreadablePasswordRequired,
          };
        }
      } else {
        payload = downloaded.payload;
      }

      if (i === 0) {
        primaryPayload = payload;
        primaryRevision = downloaded.revision;
      } else {
        extraPayloads.push(payload);
      }
    }

    if (missingFileError) {
      const refreshed = await findCanonicalSyncFilesWithServerTime(
        params.accessToken,
        params.lang
      );
      if (refreshed.files.length === 0) {
        throw missingFileError;
      }
      currentFiles = refreshed.files;
      continue;
    }

    return {
      ok: true,
      primaryFile,
      primaryRevision,
      primaryPayload: primaryPayload!,
      extraFiles,
      extraPayloads,
      adoptedPassword,
    };
  }

  throw new Error(errText.downloadFailed(404));
}

export async function listDriveBackups(
  accessToken: string,
  lang: Language
): Promise<DriveBackupFile[]> {
  const errText = getTranslations(lang).driveErrors;
  const url =
    'https://www.googleapis.com/drive/v3/files?' +
    new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'files(id,name,createdTime,modifiedTime,size,version,headRevisionId)',
      orderBy: 'modifiedTime desc',
      pageSize: '100',
      q: `(name = '${CANONICAL_SYNC_FILE}' or name = '${CANONICAL_SYNC_ENC_FILE}' or name contains '${CANONICAL_SYNC_FILE_PREFIX}' or name contains 'qistkhata-backup-') and trashed = false`,
    }).toString();

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
    throw new Error(errText.sessionExpired);
  }

  if (!res.ok) {
    throw new Error(errText.listFailed(res.status));
  }

  const json = (await res.json()) as { files?: DriveRawFile[] };
  return (json.files || [])
    .filter(
      (f) =>
        !isClockCheckTempFileName(f.name) &&
        (isCanonicalSyncFileName(f.name) || Boolean(f.name && f.name.includes('qistkhata-backup-')))
    )
    .map((f) => mapDriveRawFile(f));
}

export async function deleteDriveBackupFiles(
  accessToken: string,
  fileIds: string[]
): Promise<void> {
  for (const id of fileIds) {
    await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }
}

export async function upsertCanonicalSyncFile(params: {
  accessToken: string;
  snapshot: AppDataSnapshot;
  lang: Language;
  encryptionPassword?: string;
  deviceId?: string;
  mergedSourceIds?: string[];
  /** @deprecated Kept optional for backwards compatibility; use mergedSourceIds. */
  obsoleteCanonicalIds?: string[];
}): Promise<{
  uploaded: DriveBackupFile;
  encrypted: boolean;
}> {
  const errText = getTranslations(params.lang).driveErrors;
  const payload = buildBackupPayload(params.snapshot);
  let bodyObject: BackupPayload | EncryptedBackupEnvelope = payload;
  let encrypted = false;

  if (params.encryptionPassword && params.encryptionPassword.trim().length > 0) {
    bodyObject = await encryptBackupPayload(payload, params.encryptionPassword);
    encrypted = true;
  }

  // Always create a new uniquely named immutable sync file inside appDataFolder.
  // Drive API v3 does not enforce If-Match on uploads, so PATCH would risk silent overwrites.
  const fileName = buildImmutableCanonicalSyncFileName(
    encrypted,
    params.deviceId || params.snapshot.settings.deviceId
  );
  const jsonContent = JSON.stringify(bodyObject);
  const boundary = `qistkhata_sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const createMetadata = {
    name: fileName,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  };
  const multipartCreateBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(createMetadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,version,headRevisionId',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartCreateBody,
    }
  );

  if (uploadRes.status === 401) {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
    throw new Error(errText.sessionExpired);
  }

  if (!uploadRes.ok) {
    throw new Error(errText.uploadFailed(uploadRes.status));
  }

  const createdRaw = (await uploadRes.json()) as DriveRawFile;
  const uploaded = mapDriveRawFile(
    {
      ...createdRaw,
      size: createdRaw.size || String(new Blob([jsonContent]).size),
    },
    uploadRes.headers.get('etag') || undefined
  );

  // Download back and verify the newly created file before deleting any merged source IDs.
  const verified = await verifyUploadedCanonicalFile({
    accessToken: params.accessToken,
    fileId: uploaded.id,
    expectedPayload: payload,
    encrypted,
    encryptionPassword: params.encryptionPassword,
    lang: params.lang,
  });
  if (!verified) {
    throw new Error(errText.uploadFailed(500));
  }

  const rawIds =
    params.mergedSourceIds !== undefined
      ? params.mergedSourceIds
      : params.obsoleteCanonicalIds || [];
  const idsToDelete = Array.from(
    new Set(rawIds.filter((id) => Boolean(id) && id !== uploaded.id))
  );
  if (idsToDelete.length > 0) {
    await deleteDriveBackupFiles(params.accessToken, idsToDelete);
  }

  return { uploaded, encrypted };
}

function canonicalizeForVerify(value: unknown): string {
  const sortValue = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      return v.map(sortValue);
    }
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const sorted: Record<string, unknown> = {};
      for (const key of Object.keys(obj).sort()) {
        if (obj[key] !== undefined) {
          sorted[key] = sortValue(obj[key]);
        }
      }
      return sorted;
    }
    return v;
  };
  return JSON.stringify(sortValue(value));
}

function collectionsMatchExactly(
  expected: unknown[] | undefined,
  actual: unknown[] | undefined
): boolean {
  const expList = expected || [];
  if (actual === undefined) {
    return expList.length === 0;
  }
  if (!Array.isArray(actual) || actual.length !== expList.length) {
    return false;
  }

  const expById = new Map<
    string,
    { updatedAt: unknown; deletedAt: unknown; canonical: string }
  >();
  for (const item of expList) {
    if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') {
      return false;
    }
    const rec = item as Record<string, unknown>;
    const id = rec.id as string;
    if (expById.has(id)) {
      return false;
    }
    expById.set(id, {
      updatedAt: rec.updatedAt ?? null,
      deletedAt: rec.deletedAt ?? null,
      canonical: canonicalizeForVerify(rec),
    });
  }

  const seenActualIds = new Set<string>();
  for (const item of actual) {
    if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') {
      return false;
    }
    const rec = item as Record<string, unknown>;
    const id = rec.id as string;
    if (seenActualIds.has(id)) {
      return false;
    }
    seenActualIds.add(id);

    const expectedEntry = expById.get(id);
    if (!expectedEntry) {
      return false;
    }
    if ((rec.updatedAt ?? null) !== expectedEntry.updatedAt) {
      return false;
    }
    if ((rec.deletedAt ?? null) !== expectedEntry.deletedAt) {
      return false;
    }
    if (canonicalizeForVerify(rec) !== expectedEntry.canonical) {
      return false;
    }
  }

  return seenActualIds.size === expById.size;
}

async function verifyUploadedCanonicalFile(params: {
  accessToken: string;
  fileId: string;
  expectedPayload: BackupPayloadV2;
  encrypted: boolean;
  encryptionPassword?: string;
  lang: Language;
}): Promise<boolean> {
  const downloaded = await downloadDriveBackup(
    params.accessToken,
    params.fileId,
    params.lang
  );
  let verifiedPayload: BackupPayload;
  if (params.encrypted) {
    if (!downloaded.encrypted || !params.encryptionPassword?.trim()) {
      return false;
    }
    verifiedPayload = await unlockEncryptedBackup(
      downloaded.envelope,
      params.encryptionPassword,
      params.lang
    );
  } else {
    if (downloaded.encrypted) {
      return false;
    }
    verifiedPayload = downloaded.payload;
  }

  if (
    verifiedPayload?.schemaVersion !== 2 ||
    !verifiedPayload.data ||
    !('ledgerEntries' in verifiedPayload.data)
  ) {
    return false;
  }

  const exp = params.expectedPayload.data;
  const got = verifiedPayload.data;
  if (!Array.isArray(got.customers) || !Array.isArray(got.ledgerEntries)) {
    return false;
  }

  return (
    collectionsMatchExactly(exp.businesses, got.businesses) &&
    collectionsMatchExactly(exp.customers, got.customers) &&
    collectionsMatchExactly(exp.ledgerEntries, got.ledgerEntries) &&
    collectionsMatchExactly(exp.suppliers, got.suppliers) &&
    collectionsMatchExactly(exp.supplierEntries, got.supplierEntries) &&
    collectionsMatchExactly(exp.walletAccounts, got.walletAccounts) &&
    collectionsMatchExactly(exp.walletCategories, got.walletCategories) &&
    collectionsMatchExactly(exp.walletEntries, got.walletEntries)
  );
}

export async function uploadBackupToDrive(params: {
  accessToken: string;
  snapshot: AppDataSnapshot;
  lang: Language;
  encryptionPassword?: string;
}): Promise<{
  uploaded: DriveBackupFile;
  olderFilesToPrune: DriveBackupFile[];
  encrypted: boolean;
}> {
  const errText = getTranslations(params.lang).driveErrors;
  const payload = buildBackupPayload(params.snapshot);
  let bodyObject: BackupPayload | EncryptedBackupEnvelope = payload;
  let encrypted = false;

  if (params.encryptionPassword && params.encryptionPassword.trim().length > 0) {
    bodyObject = await encryptBackupPayload(payload, params.encryptionPassword);
    encrypted = true;
  }

  const now = new Date();
  const stamp = `${toLocalDateISO(now)}_${String(now.getHours()).padStart(2, '0')}-${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const fileName = `qistkhata-backup-${stamp}${encrypted ? '.enc' : ''}.json`;

  const metadata = {
    name: fileName,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  };

  const boundary = 'qistkhata_boundary_' + Date.now();
  const jsonContent = JSON.stringify(bodyObject);
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,version,headRevisionId',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (uploadRes.status === 401) {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
    throw new Error(errText.sessionExpired);
  }

  if (!uploadRes.ok) {
    throw new Error(errText.uploadFailed(uploadRes.status));
  }

  const created = (await uploadRes.json()) as DriveRawFile;
  const allLegacyBackups = (await listDriveBackups(params.accessToken, params.lang)).filter(
    (f) => !isCanonicalSyncFileName(f.name) && !isClockCheckTempFileName(f.name)
  );
  const olderFilesToPrune = allLegacyBackups.slice(MAX_DRIVE_BACKUPS);

  return {
    uploaded: mapDriveRawFile({
      ...created,
      size: created.size || String(new Blob([jsonContent]).size),
    }),
    olderFilesToPrune,
    encrypted,
  };
}

export interface DriveDownloadRevision {
  etag?: string;
  headRevisionId?: string;
  version?: string;
  modifiedTime?: string;
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string,
  lang: Language
): Promise<
  | { encrypted: false; payload: BackupPayload; revision: DriveDownloadRevision }
  | {
      encrypted: true;
      envelope: EncryptedBackupEnvelope;
      revision: DriveDownloadRevision;
    }
> {
  const errText = getTranslations(lang).driveErrors;
  const encodedId = encodeURIComponent(fileId);
  const [metaRes, mediaRes] = await Promise.all([
    fetch(
      `https://www.googleapis.com/drive/v3/files/${encodedId}?fields=id,name,createdTime,modifiedTime,size,version,headRevisionId`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    ),
    fetch(`https://www.googleapis.com/drive/v3/files/${encodedId}?alt=media`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  ]);

  if (metaRes.status === 401 || mediaRes.status === 401) {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
    throw new Error(errText.sessionExpired);
  }

  if (!mediaRes.ok) {
    if (mediaRes.status === 404) {
      throw new DriveFileNotFoundError(fileId, errText.downloadFailed(404));
    }
    throw new Error(errText.downloadFailed(mediaRes.status));
  }

  let revision: DriveDownloadRevision = {
    etag: metaRes.headers.get('etag') || undefined,
  };
  if (metaRes.ok) {
    try {
      const metaJson = (await metaRes.json()) as DriveRawFile;
      revision = {
        etag: metaRes.headers.get('etag') || undefined,
        headRevisionId: metaJson.headRevisionId,
        version: metaJson.version,
        modifiedTime: metaJson.modifiedTime || metaJson.createdTime,
      };
    } catch {
      // ignore non-critical metadata parse error
    }
  }

  const parsed: unknown = await mediaRes.json();

  if (isEncryptedEnvelope(parsed)) {
    return { encrypted: true, envelope: parsed, revision };
  }

  const payload = parsed as BackupPayload;
  if (payload?.app !== 'qist-khata' || !payload?.data) {
    throw new Error(errText.invalidFormat);
  }

  return { encrypted: false, payload, revision };
}

export async function unlockEncryptedBackup(
  envelope: EncryptedBackupEnvelope,
  password: string,
  lang: Language
): Promise<BackupPayload> {
  try {
    return await decryptBackupEnvelope(envelope, password);
  } catch {
    throw new Error(getTranslations(lang).driveErrors.wrongPassword);
  }
}
