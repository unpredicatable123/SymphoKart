import { describe, expect, it } from 'vitest';
import {
	base32Decode,
	base32Encode,
	codeForStep,
	generateBackupCode,
	generateTotpSecret,
	normaliseBackupCode,
	verifyTotp
} from './totp';

// RFC 6238 test secret "12345678901234567890" (SHA-1).
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

describe('totp', () => {
	it('round-trips base32', () => {
		const buf = Buffer.from('hello symphokart');
		expect(base32Decode(base32Encode(buf))).toEqual(buf);
	});

	it('matches the RFC 6238 test vectors', () => {
		// T = 59s → step 1 → 94287082 (8 digits); 6 digits = 287082
		expect(codeForStep(RFC_SECRET, 1)).toBe('287082');
		// T = 1111111109 → 07081804 → 081804
		expect(codeForStep(RFC_SECRET, Math.floor(1111111109 / 30))).toBe('081804');
	});

	it('accepts the current code and its neighbours, once', () => {
		const secret = generateTotpSecret();
		const now = 1_800_000_000_000;
		const step = Math.floor(now / 30_000);
		expect(verifyTotp(secret, codeForStep(secret, step), null, now)).toBe(step);
		expect(verifyTotp(secret, codeForStep(secret, step - 1), null, now)).toBe(step - 1);
		expect(verifyTotp(secret, codeForStep(secret, step - 2), null, now)).toBeNull();
		// Already used: refused.
		expect(verifyTotp(secret, codeForStep(secret, step), step, now)).toBeNull();
	});

	it('rejects malformed input', () => {
		expect(verifyTotp(generateTotpSecret(), '12345', null)).toBeNull();
		expect(verifyTotp(generateTotpSecret(), 'abcdef', null)).toBeNull();
	});

	it('makes readable backup codes', () => {
		const code = generateBackupCode();
		expect(code).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{2}$/);
		expect(normaliseBackupCode(code.toUpperCase().replace(/-/g, ' '))).toBe(code.replace(/-/g, ''));
	});
});
