import * as crypto from 'crypto';

// AES-256-GCM: authenticated encryption — protects both confidentiality and integrity.
// Output format: base64( IV(12) + AuthTag(16) + Ciphertext )
// Version prefix "g1:" distinguishes GCM records from legacy CBC records.
const GCM_VERSION   = 'g1';
const IV_LENGTH     = 12;  // 96-bit IV recommended for GCM
const TAG_LENGTH    = 16;  // 128-bit auth tag

function getKey(): Buffer {
  const key = process.env['ENCRYPTION_KEY'];
  if (!key || key.length !== 64 || !/^[0-9a-fA-F]+$/.test(key)) {
    throw new Error('ENCRYPTION_KEY must be exactly 64-character hex string');
  }
  return Buffer.from(key, 'hex');
}

export interface EncryptedData {
  ciphertext: string; // base64-encoded: IV + AuthTag + Ciphertext (GCM) or raw (CBC legacy)
  iv: string;         // kept for API compat with existing CBC records stored in DB
}

/** Encrypt with AES-256-GCM. Returns a single base64 blob prefixed with version. */
export function encrypt(plaintext: string): EncryptedData {
  const key = getKey();
  const iv  = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv) as crypto.CipherGCM;

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag   = cipher.getAuthTag();

  // Pack: version:base64(iv + authTag + ciphertext)
  const packed = Buffer.concat([iv, authTag, encrypted]);
  return {
    ciphertext: `${GCM_VERSION}:${packed.toString('base64')}`,
    iv: '',  // iv is embedded in ciphertext blob; field kept for schema compat
  };
}

/** Decrypt — handles both GCM (new) and CBC (legacy) records transparently. */
export function decrypt(ciphertext: string, iv: string): string {
  const key = getKey();

  // ── GCM path (new records) ──────────────────────────────────────────────
  if (ciphertext.startsWith(`${GCM_VERSION}:`)) {
    const packed   = Buffer.from(ciphertext.slice(3), 'base64');
    const ivBuf    = packed.subarray(0, IV_LENGTH);
    const authTag  = packed.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const ctBuf    = packed.subarray(IV_LENGTH + TAG_LENGTH);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, ivBuf) as crypto.DecipherGCM;
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ctBuf), decipher.final()]).toString('utf8');
  }

  // ── CBC path (legacy records written before this migration) ─────────────
  const ivBuffer  = Buffer.from(iv, 'base64');
  const ctBuffer  = Buffer.from(ciphertext, 'base64');
  const decipher  = crypto.createDecipheriv('aes-256-cbc', key, ivBuffer);
  return Buffer.concat([decipher.update(ctBuffer), decipher.final()]).toString('utf8');
}

export function encryptJson<T>(data: T): EncryptedData {
  return encrypt(JSON.stringify(data));
}

export function decryptJson<T>(ciphertext: string, iv: string): T {
  return JSON.parse(decrypt(ciphertext, iv)) as T;
}

export function hashSha256(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}
