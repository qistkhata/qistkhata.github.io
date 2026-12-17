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

export function isCanonicalSyncFileName(name?: string): boolean {
  return name === CANONICAL_SYNC_FILE || name === CANONICAL_SYNC_ENC_FILE;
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
        (payload.data.supplierEntries || []).length > 0);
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

export async function findCanonicalSyncFiles(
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
      pageSize: '10',
      q: `(name = '${CANONICAL_SYNC_FILE}' or name = '${CANONICAL_SYNC_ENC_FILE}') and trashed = false`,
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
  return (json.files || []).map((f) => mapDriveRawFile(f));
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
      pageSize: '25',
      q: `(name = '${CANONICAL_SYNC_FILE}' or name = '${CANONICAL_SYNC_ENC_FILE}' or name contains 'qistkhata-backup-') and trashed = false`,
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
  return (json.files || []).map((f) => mapDriveRawFile(f));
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
  existingFileId?: string;
  expectedEtag?: string;
  expectedHeadRevisionId?: string;
  expectedVersion?: string;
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

  const fileName = encrypted ? CANONICAL_SYNC_ENC_FILE : CANONICAL_SYNC_FILE;
  const jsonContent = JSON.stringify(bodyObject);
  const boundary = `qistkhata_sync_${Date.now()}`;

  if (params.existingFileId) {
    // Optimistic concurrency check before PATCH if ETag was unavailable from CORS headers
    if (!params.expectedEtag && (params.expectedHeadRevisionId || params.expectedVersion)) {
      const checkRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          params.existingFileId
        )}?fields=headRevisionId,version`,
        {
          headers: { Authorization: `Bearer ${params.accessToken}` },
        }
      );
      if (checkRes.status === 401) {
        cachedAccessToken = null;
        cachedTokenExpiry = 0;
        throw new Error(errText.sessionExpired);
      }
      if (checkRes.status === 404) {
        throw new DriveSyncConflictError();
      }
      if (checkRes.ok) {
        const latestMeta = (await checkRes.json()) as {
          headRevisionId?: string;
          version?: string;
        };
        if (
          (params.expectedHeadRevisionId &&
            latestMeta.headRevisionId &&
            latestMeta.headRevisionId !== params.expectedHeadRevisionId) ||
          (params.expectedVersion &&
            latestMeta.version &&
            latestMeta.version !== params.expectedVersion)
        ) {
          throw new DriveSyncConflictError();
        }
      }
    }

    const patchMetadata = {
      name: fileName,
      mimeType: 'application/json',
    };
    const multipartPatchBody =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(patchMetadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${jsonContent}\r\n` +
      `--${boundary}--`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    };
    if (params.expectedEtag) {
      headers['If-Match'] = params.expectedEtag;
    }

    const patchRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        params.existingFileId
      )}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size,version,headRevisionId`,
      {
        method: 'PATCH',
        headers,
        body: multipartPatchBody,
      }
    );

    if (patchRes.status === 401) {
      cachedAccessToken = null;
      cachedTokenExpiry = 0;
      throw new Error(errText.sessionExpired);
    }

    if (patchRes.status === 412 || patchRes.status === 404) {
      throw new DriveSyncConflictError();
    }

    if (!patchRes.ok) {
      throw new Error(errText.uploadFailed(patchRes.status));
    }

    const updatedRaw = (await patchRes.json()) as DriveRawFile;
    const uploaded = mapDriveRawFile(
      {
        ...updatedRaw,
        size: updatedRaw.size || String(new Blob([jsonContent]).size),
      },
      patchRes.headers.get('etag') || undefined
    );

    const extraIds = (params.obsoleteCanonicalIds || []).filter(
      (id) => id && id !== uploaded.id
    );
    if (extraIds.length > 0) {
      try {
        await deleteDriveBackupFiles(params.accessToken, extraIds);
      } catch {
        // Non-fatal cleanup
      }
    }

    return { uploaded, encrypted };
  }

  // Create initial canonical sync file inside appDataFolder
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

  const extraIds = (params.obsoleteCanonicalIds || []).filter(
    (id) => id && id !== uploaded.id
  );
  if (extraIds.length > 0) {
    try {
      await deleteDriveBackupFiles(params.accessToken, extraIds);
    } catch {
      // Non-fatal cleanup
    }
  }

  return { uploaded, encrypted };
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
    (f) => !isCanonicalSyncFileName(f.name)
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
