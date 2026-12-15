import { hkdfSync } from 'node:crypto';
import { env } from '$env/dynamic/private';

/**
 * A 32-byte key for one purpose, derived from GATEWAY_SECRETS_KEY with
 * HKDF. Each purpose gets an unrelated key, and the gateway key itself is
 * never used for anything but encrypting gateway secrets. Null when the
 * root key is not configured.
 */
export function derivedKey(purpose: string): Buffer | null {
	const raw = env.GATEWAY_SECRETS_KEY;
	if (!raw) return null;
	return Buffer.from(
		hkdfSync('sha256', Buffer.from(raw, 'base64'), Buffer.alloc(0), `symphokart:${purpose}:v1`, 32)
	);
}
