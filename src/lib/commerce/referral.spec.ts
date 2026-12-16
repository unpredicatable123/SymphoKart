import { describe, expect, it } from 'vitest';
import { CODE_PATTERN } from './offers';
import { inviteCode, phoneKey, readReferralForm } from './referral';

const form = (v: Record<string, string>) => {
	const f = new FormData();
	for (const [k, x] of Object.entries(v)) f.set(k, x);
	return f;
};
const good = { enabled: 'on', friend: '100', reward: '150', minSubtotal: '500', days: '90' };

describe('readReferralForm', () => {
	it('reads rupees as paise', () => {
		expect(readReferralForm(form(good))).toEqual({
			ok: true,
			value: {
				enabled: true,
				friendPaise: 10000,
				rewardPaise: 15000,
				minSubtotalPaise: 50000,
				rewardDays: 90
			}
		});
	});

	it('is off unless the box is ticked', () => {
		const { enabled: _, ...rest } = good;
		const r = readReferralForm(form(rest));
		expect(r.ok && r.value.enabled).toBe(false);
	});

	it('never lets a coupon make an order free', () => {
		const r = readReferralForm(form({ ...good, minSubtotal: '150' }));
		expect(!r.ok && r.errors.minSubtotal).toBeTruthy();
	});

	it('rejects empty, zero and odd values', () => {
		const r = readReferralForm(form({ friend: '0', reward: '', minSubtotal: 'x', days: '1.5' }));
		expect(!r.ok && Object.keys(r.errors).sort()).toEqual([
			'days',
			'friend',
			'minSubtotal',
			'reward'
		]);
	});
});

describe('inviteCode', () => {
	const bytes = new Uint8Array([0, 1, 2, 3, 255]);
	it('starts with the first name and is a valid coupon code', () => {
		expect(inviteCode('Asha Rao', bytes)).toMatch(/^ASHA-[2-9A-Z]{5}$/);
		expect(inviteCode('José', bytes)).toMatch(/^JOSE-/);
		for (const n of ['Asha', 'ஆஷா', 'A', 'Venkatanarasimharajuvaripeta'])
			expect(inviteCode(n, bytes)).toMatch(CODE_PATTERN);
	});
	it('falls back when the name has no Latin letters', () => {
		expect(inviteCode('ஆஷா', bytes)).toMatch(/^FRIEND-/);
	});
});

it('phoneKey ignores the country code and spaces', () => {
	expect(phoneKey('+91 98765 43210')).toBe(phoneKey('9876543210'));
	expect(phoneKey(null)).toBe('');
});
