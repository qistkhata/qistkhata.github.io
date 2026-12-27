import { PUBLIC_KEY } from '../config/license';
import { readLicenseMetaValue, writeLicenseMetaValue } from '../db/indexedDb';

const DEVICE_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const DEVICE_CODE_LENGTH = 12;
const DEVICE_CODE_REGEX = /^[A-Z0-9]{12}$/;
const RAW_ECDSA_P256_SIG_BYTES = 64;

export const LICENSE_MESSAGE_PREFIX = 'QK1:';
export const LICENSE_DEVICE_CODE_META_KEY = 'license_device_code';
export const LICENSE_ACTIVATION_CODE_META_KEY = 'license_activation_code';
export const LICENSE_DEVICE_CODE_LS_KEY = 'qk_license_device_code';
export const LICENSE_ACTIVATION_CODE_LS_KEY = 'qk_license_activation_code';

export function isLicenseLockEnabled(publicKey: string = PUBLIC_KEY): boolean {
  return publicKey.trim().length > 0;
}

/** Strips all spaces, tabs, and line breaks from pasted keys/codes. */
export function normalizeActivationInput(raw: string): string {
  return (raw || '').replace(/\s+/g, '');
}

/** Checks whether a string is a valid 12-character uppercase A-Z0-9 device code. */
export function isValidDeviceCode(code: string | null | undefined): code is string {
  return typeof code === 'string' && DEVICE_CODE_REGEX.test(code);
}

/**
 * Generates a 12-character random device code from A-Z and 0-9 using
 * cryptographically secure randomness with rejection sampling (no modulo bias).
 */
export function generateDeviceCode(): string {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Secure random generator is unavailable');
  }
  const alphabetLen = DEVICE_CODE_ALPHABET.length; // 36
  const maxUnbiased = Math.floor(256 / alphabetLen) * alphabetLen; // 252
  const buf = new Uint8Array(32);
  let out = '';

  while (out.length < DEVICE_CODE_LENGTH) {
    cryptoObj.getRandomValues(buf);
    for (let i = 0; i < buf.length && out.length < DEVICE_CODE_LENGTH; i++) {
      const byte = buf[i];
      if (byte < maxUnbiased) {
        out += DEVICE_CODE_ALPHABET[byte % alphabetLen];
      }
    }
  }
  return out;
}

/** Decodes a base64url string (ignoring whitespace) into raw bytes. Returns null if malformed. */
export function decodeBase64Url(input: string): Uint8Array<ArrayBuffer> | null {
  const cleaned = normalizeActivationInput(input);
  if (!cleaned) return null;
  // Allow standard unpadded base64url (and optional trailing '=' padding)
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(cleaned)) {
    return null;
  }
  const base64 = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const padded =
    base64.endsWith('=') || base64.length % 4 === 0
      ? base64
      : base64 + '='.repeat(4 - (base64.length % 4));
  if (padded.length % 4 !== 0) return null;

  try {
    let binary = '';
    if (typeof atob === 'function') {
      binary = atob(padded);
    } else if (typeof Buffer !== 'undefined') {
      binary = Buffer.from(padded, 'base64').toString('binary');
    } else {
      return null;
    }
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/** Builds the exact UTF-8 payload signed for a device code: "QK1:" + deviceCode. */
export function buildLicenseSignedMessage(deviceCode: string): Uint8Array<ArrayBuffer> {
  const text = `${LICENSE_MESSAGE_PREFIX}${deviceCode}`;
  const encoded = new TextEncoder().encode(text);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const out = new Uint8Array(buffer);
  out.set(encoded);
  return out;
}

/**
 * Verifies an offline activation code against a device code using WebCrypto
 * ECDSA P-256 with SHA-256.
 *
 * - publicKeyB64Url: SPKI public key encoded in base64url
 * - activationCodeB64Url: raw 64-byte IEEE P1363 signature in base64url
 * - Spaces and line breaks in either value are ignored
 * - Signed message is "QK1:" + deviceCode
 */
export async function verifyActivationCode(
  deviceCode: string,
  activationCodeB64Url: string,
  publicKeyB64Url: string = PUBLIC_KEY
): Promise<boolean> {
  try {
    if (!isValidDeviceCode(deviceCode)) return false;
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return false;

    const spkiBytes = decodeBase64Url(publicKeyB64Url);
    if (!spkiBytes || spkiBytes.byteLength === 0) return false;

    const sigBytes = decodeBase64Url(activationCodeB64Url);
    if (!sigBytes || sigBytes.byteLength !== RAW_ECDSA_P256_SIG_BYTES) return false;

    const cryptoKey = await subtle.importKey(
      'spki',
      spkiBytes,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const messageBytes = buildLicenseSignedMessage(deviceCode);
    return await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      sigBytes,
      messageBytes
    );
  } catch {
    return false;
  }
}

function readLocalStorageSafe(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorageSafe(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    // ignore storage quota/privacy errors
  }
}

/**
 * Loads or creates the per-device 12-character code, mirroring it across
 * IndexedDB and localStorage so it persists reliably on this device.
 * Never synced and never included in backups.
 */
export async function getOrCreateLicenseDeviceCode(): Promise<string> {
  let idbCode: string | null = null;
  try {
    idbCode = await readLicenseMetaValue(LICENSE_DEVICE_CODE_META_KEY);
  } catch {
    idbCode = null;
  }
  const lsCode = readLocalStorageSafe(LICENSE_DEVICE_CODE_LS_KEY);

  if (isValidDeviceCode(idbCode)) {
    if (lsCode !== idbCode) {
      writeLocalStorageSafe(LICENSE_DEVICE_CODE_LS_KEY, idbCode);
    }
    return idbCode;
  }

  if (isValidDeviceCode(lsCode)) {
    try {
      await writeLicenseMetaValue(LICENSE_DEVICE_CODE_META_KEY, lsCode);
    } catch {
      // ignore IDB write error
    }
    return lsCode;
  }

  const created = generateDeviceCode();
  writeLocalStorageSafe(LICENSE_DEVICE_CODE_LS_KEY, created);
  try {
    await writeLicenseMetaValue(LICENSE_DEVICE_CODE_META_KEY, created);
  } catch {
    // ignore IDB write error
  }
  return created;
}

/** Reads the stored activation code from IndexedDB (falling back to localStorage). */
export async function getStoredActivationCode(): Promise<string | null> {
  let idbVal: string | null = null;
  try {
    idbVal = await readLicenseMetaValue(LICENSE_ACTIVATION_CODE_META_KEY);
  } catch {
    idbVal = null;
  }
  const cleanedIdb = idbVal ? normalizeActivationInput(idbVal) : '';
  if (cleanedIdb) {
    if (readLocalStorageSafe(LICENSE_ACTIVATION_CODE_LS_KEY) !== cleanedIdb) {
      writeLocalStorageSafe(LICENSE_ACTIVATION_CODE_LS_KEY, cleanedIdb);
    }
    return cleanedIdb;
  }

  const lsVal = readLocalStorageSafe(LICENSE_ACTIVATION_CODE_LS_KEY);
  const cleanedLs = lsVal ? normalizeActivationInput(lsVal) : '';
  if (cleanedLs) {
    try {
      await writeLicenseMetaValue(LICENSE_ACTIVATION_CODE_META_KEY, cleanedLs);
    } catch {
      // ignore IDB write error
    }
    return cleanedLs;
  }

  return null;
}

/** Saves a verified activation code to both IndexedDB and localStorage. */
export async function saveActivationCode(activationCode: string): Promise<void> {
  const cleaned = normalizeActivationInput(activationCode);
  writeLocalStorageSafe(LICENSE_ACTIVATION_CODE_LS_KEY, cleaned);
  try {
    await writeLicenseMetaValue(LICENSE_ACTIVATION_CODE_META_KEY, cleaned);
  } catch {
    // ignore IDB write error
  }
}

export interface LicenseStartupState {
  enabled: boolean;
  activated: boolean;
  deviceCode: string;
}

/**
 * Checks per-device activation on every app start (fully offline).
 * When PUBLIC_KEY is empty, returns `{ enabled: false, activated: true, deviceCode: '' }`
 * so the lock is completely off.
 */
export async function checkDeviceLicenseOnStartup(
  publicKey: string = PUBLIC_KEY
): Promise<LicenseStartupState> {
  if (!isLicenseLockEnabled(publicKey)) {
    return { enabled: false, activated: true, deviceCode: '' };
  }
  const deviceCode = await getOrCreateLicenseDeviceCode();
  const storedCode = await getStoredActivationCode();
  if (!storedCode) {
    return { enabled: true, activated: false, deviceCode };
  }
  const ok = await verifyActivationCode(deviceCode, storedCode, publicKey);
  return { enabled: true, activated: ok, deviceCode };
}
