import { redirect } from '@sveltejs/kit';
import { requireCustomer } from '$lib/server/identity/guards';
import { customerReferrals, ensureInviteCode, referralTerms } from '$lib/server/offers/referral';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireCustomer(locals);
	const [terms, history] = await Promise.all([
		referralTerms(store.id),
		customerReferrals(store.id, user.id)
	]);
	// Switched off: customers can still see the coupons they have earned.
	if (!terms && !history.rewards.length) redirect(303, '/account');
	const code = terms ? await ensureInviteCode(store.id, user, terms) : null;
	return {
		terms,
		invite: code ? { code, link: `${url.origin}/r/${code}` } : null,
		...history
	};
};
