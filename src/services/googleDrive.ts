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

export class OAuthRedirectInitiatedError extends Error {
  constructor() {
    super('OAUTH_REDIRECT_INITIATED');
    this.name = 'OAuthRedirectInitiatedError';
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
        walletLinkBusiness: snapshot.settings.walletLinkBusiness,
        walletDefaultBusinessAccountId: snapshot.settings.walletDefaultBusinessAccountId,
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
  if (payload.schemaVersion === 2 && 'ledgerEntries' in payload.data) {
    const businesses = payload.data.businesses || [];
    const fallbackBiz: Business = businesses[0] || {
      id: 'biz_restored_1',
      name: payload.data.settings?.shopName || 'قسط کھاتہ',
      phone: payload.data.settings?.shopPhone || '',
      createdAt: payload.exportedAt || new Date().toISOString(),
      updatedAt: payload.exportedAt || new Date().toISOString(),
    };
    const finalBusinesses = businesses.length > 0 ? businesses : [fallbackBiz];
    return {
      businesses: finalBusinesses,
      customers: (payload.data.customers || []).map((c) => ({
        ...c,
        businessId: c.businessId || fallbackBiz.id,
      })),
      ledgerEntries: (payload.data.ledgerEntries || []).map((e) => ({
        ...e,
        businessId: e.businessId || fallbackBiz.id,
      })),
      suppliers: (payload.data.suppliers || []).map((s) => ({
        ...s,
        businessId: s.businessId || fallbackBiz.id,
      })),
      supplierEntries: (payload.data.supplierEntries || []).map((se) => ({
        ...se,
        businessId: se.businessId || fallbackBiz.id,
      })),
      walletAccounts: (payload.data.walletAccounts || []).map((wa) => ({
        ...wa,
        openingBalance: Number.isFinite(Number(wa.openingBalance))
          ? Math.round(Number(wa.openingBalance))
          : 0,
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
      })),
      settingsPatch: {
        ...payload.data.settings,
        walletLinkBusiness: payload.data.settings?.walletLinkBusiness ?? true,
        walletDefaultBusinessAccountId: payload.data.settings?.walletDefaultBusinessAccountId,
        activeBusinessId:
          payload.data.settings?.activeBusinessId &&
          finalBusinesses.some((b) => b.id === payload.data.settings.activeBusinessId)
            ? payload.data.settings.activeBusinessId
            : finalBusinesses[0].id,
      },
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
    },
  };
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
      fields: 'files(id,name,createdTime,size)',
      orderBy: 'createdTime desc',
      pageSize: '20',
      q: "name contains 'qistkhata-backup-' and trashed = false",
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

  const json = (await res.json()) as {
    files?: Array<{ id: string; name: string; createdTime: string; size?: string }>;
  };

  return (json.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    createdTime: f.createdTime,
    size: Number(f.size || 0),
  }));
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
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',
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

  const created = (await uploadRes.json()) as {
    id: string;
    name: string;
    createdTime: string;
    size?: string;
  };

  const allBackups = await listDriveBackups(params.accessToken, params.lang);
  const olderFilesToPrune = allBackups.slice(MAX_DRIVE_BACKUPS);

  return {
    uploaded: {
      id: created.id,
      name: created.name,
      createdTime: created.createdTime || new Date().toISOString(),
      size: Number(created.size || new Blob([jsonContent]).size),
    },
    olderFilesToPrune,
    encrypted,
  };
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string,
  lang: Language
): Promise<
  | { encrypted: false; payload: BackupPayload }
  | { encrypted: true; envelope: EncryptedBackupEnvelope }
> {
  const errText = getTranslations(lang).driveErrors;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (res.status === 401) {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
    throw new Error(errText.sessionExpired);
  }

  if (!res.ok) {
    throw new Error(errText.downloadFailed(res.status));
  }

  const parsed: unknown = await res.json();

  if (isEncryptedEnvelope(parsed)) {
    return { encrypted: true, envelope: parsed };
  }

  const payload = parsed as BackupPayload;
  if (payload?.app !== 'qist-khata' || !payload?.data) {
    throw new Error(errText.invalidFormat);
  }

  return { encrypted: false, payload };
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
