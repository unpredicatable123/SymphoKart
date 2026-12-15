import { createHash, randomBytes } from 'node:crypto';

/** A random, URL-safe secret: session tokens and invite tokens. 256 bits. */
export function generateToken(): string {
	return randomBytes(32).toString('base64url');
}

/**
 * Only the hash of a token is stored, so a database leak does not hand out
 * working sessions or invites. SHA-256 is right here: the token is already
 * high-entropy, so it needs no slow hash.
 */
export function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export const DAY_MS = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = 30 * DAY_MS;
/** Sessions used inside their last 15 days are pushed out to 30 again. */
export const SESSION_RENEW_MS = 15 * DAY_MS;
export const INVITE_TTL_MS = 7 * DAY_MS;
