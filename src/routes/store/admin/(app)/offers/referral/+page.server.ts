import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	getReferralSettings,
	referralStats,
	saveReferralSettings
} from '$lib/server/offers/referral';
import { readReferralForm } from '$lib/commerce/referral';
import { paiseToInput } from '$lib/money';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [s, stats] = await Promise.all([getReferralSettings(store.id), referralStats(store.id)]);
	return {
		settings: {
			enabled: s.enabled,
			friend: paiseToInput(s.friendPaise),
			reward: paiseToInput(s.rewardPaise),
			minSubtotal: paiseToInput(s.minSubtotalPaise),
			days: String(s.rewardDays)
		},
		stats
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const input = readReferralForm(await request.formData());
		if (!input.ok) return fail(400, { errors: input.errors });
		await saveReferralSettings(store.id, user.id, input.value);
		return { saved: true };
	}
};
