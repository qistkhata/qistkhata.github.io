import type { BackupPayload, EncryptedBackupEnvelope } from '../types/models';

const PBKDF2_ITERATIONS = 100_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a JSON backup payload with AES-256-GCM using a PBKDF2-derived key.
 */
export async function encryptBackupPayload(
  payload: BackupPayload,
  password: string
): Promise<EncryptedBackupEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);

  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext
  );

  return {
    app: 'qist-khata',
    encrypted: true,
    algorithm: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAt: payload.exportedAt,
  };
}

/**
 * Decrypts an AES-256-GCM encrypted backup envelope using the user's password.
 */
export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<BackupPayload> {
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveAesKey(password, salt);

  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );

  const json = new TextDecoder().decode(plainBuffer);
  const parsed = JSON.parse(json) as BackupPayload;
  if (parsed.app !== 'qist-khata' || !parsed.data) {
    throw new Error('INVALID_BACKUP_FORMAT');
  }
  return parsed;
}

export function isEncryptedEnvelope(obj: unknown): obj is EncryptedBackupEnvelope {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'encrypted' in obj &&
    (obj as EncryptedBackupEnvelope).encrypted === true &&
    'ciphertext' in obj
  );
}

/**
 * Hashes a 4-digit PIN using salted SHA-256 via Web Crypto API.
 */
export async function hashPin(pin: string, existingSalt?: string): Promise<{ hash: string; salt: string }> {
  const salt = existingSalt || bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  const data = new TextEncoder().encode(`${salt}:${pin}:qist-khata-pin`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return {
    hash: bytesToBase64(new Uint8Array(digest)),
    salt,
  };
}

export async function verifyPin(pin: string, expectedHash: string, salt: string): Promise<boolean> {
  const { hash } = await hashPin(pin, salt);
  return hash === expectedHash;
}
