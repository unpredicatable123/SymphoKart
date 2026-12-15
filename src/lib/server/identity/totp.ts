/**
 * Time-based one-time codes (RFC 6238), the 6-digit codes that Google
 * Authenticator, Microsoft Authenticator, 1Password and others show.
 * SHA-1, 30-second steps, 6 digits: the settings every app supports.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const STEP_SECONDS = 30;
const DIGITS = 6;
/** Accept the previous and next step too, for clocks that drift a little. */
const WINDOW = 1;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
	let bits = 0;
	let value = 0;
	let out = '';
	for (const byte of buf) {
		value = (value << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			out += ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
	return out;
}

export function base32Decode(s: string): Buffer {
	const clean = s.toUpperCase().replace(/[\s=-]/g, '');
	let bits = 0;
	let value = 0;
	const out: number[] = [];
	for (const ch of clean) {
		const i = ALPHABET.indexOf(ch);
		if (i < 0) throw new Error('Invalid base32');
		value = (value << 5) | i;
		bits += 5;
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return Buffer.from(out);
}

/** A new 160-bit secret, base32 (what authenticator apps expect). */
export function generateTotpSecret(): string {
	return base32Encode(randomBytes(20));
}

export function currentStep(now = Date.now()): number {
	return Math.floor(now / 1000 / STEP_SECONDS);
}

export function codeForStep(secret: string, step: number): string {
	const counter = Buffer.alloc(8);
	counter.writeBigUInt64BE(BigInt(step));
	const mac = createHmac('sha1', base32Decode(secret)).update(counter).digest();
	const offset = mac[mac.length - 1]! & 0x0f;
	const bin = (mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
	return bin.toString().padStart(DIGITS, '0');
}

/**
 * Checks a code. Returns the step it matched, or null. Codes for a step at or
 * before `lastStep` are refused, so a code seen over someone's shoulder
 * cannot be used a second time.
 */
export function verifyTotp(
	secret: string,
	code: string,
	lastStep: number | null,
	now = Date.now()
): number | null {
	const digits = code.replace(/\s/g, '');
	if (!/^\d{6}$/.test(digits)) return null;
	const step = currentStep(now);
	for (let d = -WINDOW; d <= WINDOW; d++) {
		const s = step + d;
		if (lastStep !== null && s <= lastStep) continue;
		const expected = Buffer.from(codeForStep(secret, s));
		if (timingSafeEqual(expected, Buffer.from(digits))) return s;
	}
	return null;
}

/** The otpauth:// link the QR code holds. */
export function otpauthUri(secret: string, accountEmail: string, issuer = 'SymphoKart Admin') {
	const label = encodeURIComponent(`${issuer}:${accountEmail}`);
	const params = new URLSearchParams({
		secret,
		issuer,
		algorithm: 'SHA1',
		digits: String(DIGITS),
		period: String(STEP_SECONDS)
	});
	return `otpauth://totp/${label}?${params}`;
}

/** Shown as "abcd-efgh-jk": 10 characters, no look-alikes (0/o, 1/l/i). */
const BACKUP_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateBackupCode(): string {
	const bytes = randomBytes(10);
	let s = '';
	for (const b of bytes) s += BACKUP_ALPHABET[b % BACKUP_ALPHABET.length];
	return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

/** Lowercase, drop spaces and hyphens, so "ABCD EFGH JK" matches "abcd-efgh-jk". */
export function normaliseBackupCode(code: string): string {
	return code.toLowerCase().replace(/[\s-]/g, '');
}
