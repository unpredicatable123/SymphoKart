/**
 * Encryption for merchants' payment gateway secrets (core rule 4).
 *
 * AES-256-GCM with a 32-byte key from GATEWAY_SECRETS_KEY (base64). Each
 * value is bound to its store and provider through the GCM additional data,
 * so a ciphertext copied into another store's row will not decrypt.
 *
 * Stored format: v1.<iv>.<ciphertext+tag>, both base64url.
 * Never log plaintext, never return it to a page.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';

const VERSION = 'v1';

function key(raw = env.GATEWAY_SECRETS_KEY): Buffer {
	if (!raw) {
		throw new Error(
			"GATEWAY_SECRETS_KEY is not set. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\""
		);
	}
	const k = Buffer.from(raw, 'base64');
	if (k.length !== 32) throw new Error('GATEWAY_SECRETS_KEY must be 32 bytes, base64-encoded.');
	return k;
}

/** Whether secrets can be stored: lets pages explain instead of crashing. */
export function secretsConfigured(): boolean {
	try {
		key();
		return true;
	} catch {
		return false;
	}
}

const aad = (storeId: string, purpose: string) => Buffer.from(`${storeId}:${purpose}`, 'utf8');

export function encryptSecret(
	plaintext: string,
	storeId: string,
	purpose: string,
	rawKey?: string
): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', key(rawKey), iv);
	cipher.setAAD(aad(storeId, purpose));
	const body = Buffer.concat([
		cipher.update(plaintext, 'utf8'),
		cipher.final(),
		cipher.getAuthTag()
	]);
	return `${VERSION}.${iv.toString('base64url')}.${body.toString('base64url')}`;
}

export function decryptSecret(
	stored: string,
	storeId: string,
	purpose: string,
	rawKey?: string
): string {
	const [version, ivPart, bodyPart] = stored.split('.');
	if (version !== VERSION || !ivPart || !bodyPart) throw new Error('Unknown secret format');
	const body = Buffer.from(bodyPart, 'base64url');
	const decipher = createDecipheriv('aes-256-gcm', key(rawKey), Buffer.from(ivPart, 'base64url'));
	decipher.setAAD(aad(storeId, purpose));
	decipher.setAuthTag(body.subarray(body.length - 16));
	return Buffer.concat([
		decipher.update(body.subarray(0, body.length - 16)),
		decipher.final()
	]).toString('utf8');
}
