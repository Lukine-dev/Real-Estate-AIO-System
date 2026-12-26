import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const CURRENT_VERSION = 'v1';
const ENCRYPTED_PREFIX = `enc:${CURRENT_VERSION}:`;
const VERSIONED_REGEX = /^enc:(v\d+):([A-Za-z0-9+/=_-]+):([A-Za-z0-9+/=_-]+):([A-Za-z0-9+/=_-]+)$/;

/**
 * Parses a 32-byte encryption key from 64-char hex or 44-char base64.
 */
export function parseEncryptionKey(rawKey: string): Buffer {
  const trimmed = rawKey.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === 32) {
    return b64;
  }
  throw new Error(
    'FIELD_ENCRYPTION_KEY must be a 32-byte key encoded as 64 hex characters or base64',
  );
}

function getPrimaryKey(): Buffer {
  if (env.FIELD_ENCRYPTION_KEY) {
    return parseEncryptionKey(env.FIELD_ENCRYPTION_KEY);
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('FIELD_ENCRYPTION_KEY is required in production');
  }
  // Ephemeral deterministic dev fallback so local prototyping works without manual key setup
  return createHash('sha256')
    .update(`dev-only-field-key:${env.SUPABASE_URL}`)
    .digest();
}

function getDecryptionKeyRing(): Buffer[] {
  const keys: Buffer[] = [getPrimaryKey()];
  if (env.FIELD_ENCRYPTION_PREVIOUS_KEY) {
    keys.push(parseEncryptionKey(env.FIELD_ENCRYPTION_PREVIOUS_KEY));
  }
  return keys;
}

export function isEncryptedValue(value: string | null | undefined): boolean {
  return typeof value === 'string' && VERSIONED_REGEX.test(value);
}

/**
 * Encrypts a sensitive readable string using AES-256-GCM.
 * Output format: `enc:v1:<iv_b64url>:<authTag_b64url>:<ciphertext_b64url>`.
 * Preserves null/undefined and avoids double-encrypting already encrypted payloads.
 */
export function encryptField(plaintext: string | null | undefined): string | null {
  if (plaintext === null || plaintext === undefined) return null;
  if (plaintext === '') return '';
  if (isEncryptedValue(plaintext)) return plaintext;

  const key = getPrimaryKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Decrypts an `enc:v1:...` AES-256-GCM payload.
 * Degrades gracefully on unencrypted legacy/seeded plaintext rows.
 * Supports key rotation via FIELD_ENCRYPTION_PREVIOUS_KEY.
 */
export function decryptField(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (value === '') return '';

  const match = VERSIONED_REGEX.exec(value);
  if (!match) {
    // Legacy or seeded plaintext value — degrade gracefully on read
    return value;
  }

  const [, , ivB64, tagB64, cipherB64] = match;
  if (!ivB64 || !tagB64 || !cipherB64) return value;

  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(cipherB64, 'base64url');

  const keyRing = getDecryptionKeyRing();
  for (const key of keyRing) {
    try {
      const decipher = createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      // Try next key in rotation ring
    }
  }

  throw new Error('Failed to decrypt sensitive field with active or previous encryption keys');
}

/**
 * Key-rotation helper: decrypts using current or previous key and re-encrypts
 * with the active primary FIELD_ENCRYPTION_KEY.
 */
export function rotateEncryptedField(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return value ?? null;
  const plaintext = decryptField(value);
  if (plaintext === null) return null;
  if (isEncryptedValue(plaintext)) return plaintext;

  const key = getPrimaryKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENCRYPTED_PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Convenience helper to encrypt or decrypt a named subset of object fields.
 */
export function transformSensitiveFields<T extends Record<string, unknown>>(
  record: T,
  fields: readonly (keyof T)[],
  mode: 'encrypt' | 'decrypt',
): T {
  const copy = { ...record };
  for (const field of fields) {
    const raw = copy[field];
    if (typeof raw === 'string') {
      copy[field] = (mode === 'encrypt' ? encryptField(raw) : decryptField(raw)) as T[keyof T];
    }
  }
  return copy;
}
