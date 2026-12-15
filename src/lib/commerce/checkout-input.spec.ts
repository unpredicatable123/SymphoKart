import { describe, expect, it } from 'vitest';
import { readCheckoutForm } from './checkout-input';

const form = (over: Record<string, string> = {}) => {
	const f = new FormData();
	const base = {
		email: 'asha@example.com',
		name: 'Asha Rao',
		phone: '+91 98765 43210',
		line1: '12 MG Road',
		line2: '',
		city: 'Bengaluru',
		stateCode: '29',
		pincode: '560001',
		gstin: ''
	};
	for (const [k, v] of Object.entries({ ...base, ...over })) f.set(k, v);
	return f;
};

describe('readCheckoutForm', () => {
	it('accepts a good address and normalises the phone', () => {
		const r = readCheckoutForm(form());
		expect(r.ok).toBe(true);
		expect(r.values.phone).toBe('9876543210');
	});
	it('rejects a bad PIN, state and email', () => {
		const r = readCheckoutForm(form({ pincode: '012345', stateCode: '00', email: 'nope' }));
		expect(r.errors.pincode).toBeTruthy();
		expect(r.errors.stateCode).toBeTruthy();
		expect(r.errors.email).toBeTruthy();
	});
	it('checks an optional business GSTIN', () => {
		expect(readCheckoutForm(form({ gstin: '27aapfu0939f1zv' })).ok).toBe(true);
		expect(readCheckoutForm(form({ gstin: '27AAPFU0939F1ZX' })).errors.gstin).toBeTruthy();
	});
});
