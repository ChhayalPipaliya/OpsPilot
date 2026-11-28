import crypto from 'crypto';
const env = require('../config/env');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const VERSION_PREFIX = 'v1';

export function resolveEncryptionKey(keyOverride?: string | null): Buffer {
    const rawKey = keyOverride !== undefined && keyOverride !== null ? keyOverride : (process.env.GATEWAY_ENCRYPTION_KEY || env.GATEWAY_ENCRYPTION_KEY);

    if (!rawKey || typeof rawKey !== 'string') {
        throw new Error('GATEWAY_ENCRYPTION_KEY is required but was not provided or configured.');
    }

    const trimmed = rawKey.trim();
    let keyBuffer: Buffer;

    if (trimmed.length === 64 && /^[0-9a-fA-F]{64}$/.test(trimmed)) {
        keyBuffer = Buffer.from(trimmed, 'hex');
    } else {
        keyBuffer = Buffer.from(trimmed, 'base64');
    }

    if (keyBuffer.length !== 32) {
        throw new Error(
            `GATEWAY_ENCRYPTION_KEY must be exactly 32 bytes (256 bits). Received ${keyBuffer.length} bytes.`
        );
    }

    return keyBuffer;
}

export function encryptGatewaySecret(plaintext: string, keyOverride?: string | null): string {
    if (!plaintext || typeof plaintext !== 'string') {
        throw new Error('Cannot encrypt empty or non-string secret.');
    }

    const key = resolveEncryptionKey(keyOverride);
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const ciphertext = Buffer.concat([
        cipher.update(Buffer.from(plaintext, 'utf8')),
        cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return `${VERSION_PREFIX}:${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptGatewaySecret(encryptedString: string, keyOverride?: string | null): string {
    if (!encryptedString || typeof encryptedString !== 'string') {
        throw new Error('Cannot decrypt empty or non-string credential.');
    }

    const parts = encryptedString.split(':');
    if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
        throw new Error('Invalid encrypted credential format. Expected v1:<iv>:<tag>:<ciphertext>.');
    }

    const [, ivBase64, authTagBase64, ciphertextBase64] = parts;
    const iv = Buffer.from(ivBase64, 'base64');
    const authTag = Buffer.from(authTagBase64, 'base64');
    const ciphertext = Buffer.from(ciphertextBase64, 'base64');

    if (iv.length !== IV_LENGTH) {
        throw new Error(`Invalid IV length: expected ${IV_LENGTH} bytes, got ${iv.length} bytes.`);
    }

    if (authTag.length !== AUTH_TAG_LENGTH) {
        throw new Error(`Invalid Auth Tag length: expected ${AUTH_TAG_LENGTH} bytes, got ${authTag.length} bytes.`);
    }

    const key = resolveEncryptionKey(keyOverride);
    try {
        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(authTag);

        const plaintext = Buffer.concat([
            decipher.update(ciphertext),
            decipher.final(),
        ]).toString('utf8');

        return plaintext;
    } catch {
        throw new Error('Failed to decrypt gateway secret: Authentication tag verification failed or ciphertext was tampered with.');
    }
}

export const encryptCredential = encryptGatewaySecret;
export const decryptCredential = decryptGatewaySecret;
export const getGatewayEncryptionKey = resolveEncryptionKey;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        encryptGatewaySecret,
        decryptGatewaySecret,
        resolveEncryptionKey,
        encryptCredential,
        decryptCredential,
        getGatewayEncryptionKey,
    };
}
