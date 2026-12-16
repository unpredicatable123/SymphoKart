/**
 * Refer a friend: the merchant's settings form and the invite codes.
 * Both sides get a fixed amount off, because "₹100 for you, ₹100 for them"
 * is the easiest offer to explain to a friend.
 */
import { parseRupees } from '$lib/money';

export type ReferralTerms = {
	friendPaise: number;
	rewardPaise: number;
	minSubtotalPaise: number;
	rewardDays: number;
};

export type ReferralForm = ReferralTerms & { enabled: boolean };

export const REFERRAL_DEFAULTS: ReferralForm = {
	enabled: false,
	friendPaise: 100_00,
	rewardPaise: 100_00,
	minSubtotalPaise: 500_00,
	rewardDays: 90
};

const MAX_PAISE = 1_00_000_00; // ₹1,00,000

export function readReferralForm(form: FormData) {
	const errors: Partial<Record<'friend' | 'reward' | 'minSubtotal' | 'days', string>> = {};
	const amount = (name: string) => parseRupees(String(form.get(name) ?? '').trim());
	const friend = amount('friend');
	const reward = amount('reward');
	const min = amount('minSubtotal');
	const days = Number(String(form.get('days') ?? '').trim());
	const ok = (p: number | null): p is number => p != null && p >= 100 && p <= MAX_PAISE;
	if (!ok(friend)) errors.friend = 'Enter an amount of ₹1 or more.';
	if (!ok(reward)) errors.reward = 'Enter an amount of ₹1 or more.';
	if (min == null || min > MAX_PAISE) errors.minSubtotal = 'Enter an amount in rupees.';
	else if (ok(friend) && ok(reward) && min <= Math.max(friend, reward))
		errors.minSubtotal = 'Must be more than both coupons, so an order is never free.';
	if (!Number.isInteger(days) || days < 7 || days > 365) errors.days = 'Enter 7 to 365 days.';
	if (Object.keys(errors).length) return { ok: false as const, errors };
	return {
		ok: true as const,
		value: {
			enabled: form.get('enabled') === 'on',
			friendPaise: friend!,
			rewardPaise: reward!,
			minSubtotalPaise: min!,
			rewardDays: days
		} satisfies ReferralForm
	};
}

/** No 0/O, 1/I/L: people read these aloud and type them. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function randomCode(length: number, bytes: Uint8Array) {
	let out = '';
	for (let i = 0; i < length; i++) out += ALPHABET[bytes[i]! % ALPHABET.length];
	return out;
}

/** "Asha Rao" → "ASHA-7K3PQ". Names without Latin letters get "FRIEND-…". */
export function inviteCode(name: string, bytes: Uint8Array) {
	const first = name
		.normalize('NFD')
		.trim()
		.split(/\s+/)[0]!
		.replace(/[^A-Za-z]/g, '')
		.toUpperCase()
		.slice(0, 10);
	return `${first.length >= 2 ? first : 'FRIEND'}-${randomCode(5, bytes)}`;
}

/** The last 10 digits, so "+91 98765 43210" and "9876543210" match. */
export const phoneKey = (phone: string | null | undefined) =>
	(phone ?? '').replace(/\D/g, '').slice(-10);
