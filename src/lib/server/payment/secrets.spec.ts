import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({ env: {} }));

const { decryptSecret, encryptSecret } = await import('./secrets');

const k = randomBytes(32).toString('base64');
const storeA = '11111111-1111-1111-1111-111111111111';
const storeB = '22222222-2222-2222-2222-222222222222';

describe('gateway secret encryption', () => {
	it('round-trips and never contains the plaintext', () => {
		const enc = encryptSecret('s3cr3t-value', storeA, 'razorpay', k);
		expect(enc.startsWith('v1.')).toBe(true);
		expect(enc).not.toContain('s3cr3t');
		expect(decryptSecret(enc, storeA, 'razorpay', k)).toBe('s3cr3t-value');
	});

	it('uses a fresh IV each time', () => {
		expect(encryptSecret('x', storeA, 'razorpay', k)).not.toBe(
			encryptSecret('x', storeA, 'razorpay', k)
		);
	});

	it('will not decrypt for another store, purpose or key', () => {
		const enc = encryptSecret('s3cr3t', storeA, 'razorpay', k);
		expect(() => decryptSecret(enc, storeB, 'razorpay', k)).toThrow();
		expect(() => decryptSecret(enc, storeA, 'payu', k)).toThrow();
		expect(() =>
			decryptSecret(enc, storeA, 'razorpay', randomBytes(32).toString('base64'))
		).toThrow();
	});

	it('refuses a missing or short key', () => {
		expect(() => encryptSecret('x', storeA, 'razorpay', '')).toThrow(/not set/);
		expect(() => encryptSecret('x', storeA, 'razorpay', 'c2hvcnQ=')).toThrow(/32 bytes/);
	});
});
