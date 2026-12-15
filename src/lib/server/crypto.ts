/**
 * Encryption for secrets kept in the database (two-step login secrets now,
 * merchants' payment gateway keys later: README core rule 4).
 *
 * AES-256-GCM with a random 12-byte IV. The key comes from ENCRYPTION_KEY
 * (32 random bytes, base64) and is never logged or sent to the browser.
 * Stored form: "v1:<iv>:<tag>:<ciphertext>", base64url parts. The "v1"
 * prefix leaves room for rotating to a new key later.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';

export class MissingEncryptionKeyError extends Error {
	constructor() {
		super(
			"ENCRYPTION_KEY is not set. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\""
		);
	}
}

function key(): Buffer {
	const raw = env.ENCRYPTION_KEY;
	if (!raw) throw new MissingEncryptionKeyError();
	const buf = Buffer.from(raw, 'base64');
	if (buf.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes, base64 encoded.');
	return buf;
}

export function hasEncryptionKey(): boolean {
	return !!env.ENCRYPTION_KEY;
}

export function encrypt(plain: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', key(), iv);
	const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
	const tag = cipher.getAuthTag();
	return ['v1', iv, tag, data]
		.map((p) => (typeof p === 'string' ? p : p.toString('base64url')))
		.join(':');
}

export function decrypt(stored: string): string {
	const [version, iv, tag, data] = stored.split(':');
	if (version !== 'v1' || !iv || !tag || !data) throw new Error('Unknown encrypted value format');
	const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
	decipher.setAuthTag(Buffer.from(tag, 'base64url'));
	return Buffer.concat([
		decipher.update(Buffer.from(data, 'base64url')),
		decipher.final()
	]).toString('utf8');
}

/**
 * Keyed hash for short secrets such as backup codes. Unlike a plain SHA-256,
 * a stolen database alone is not enough to guess them offline.
 */
export function keyedHash(value: string, purpose: string): string {
	return createHmac('sha256', key()).update(`${purpose}:${value}`).digest('hex');
}
