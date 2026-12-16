import { redirect } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { cartCoupon, setCartCoupon } from '$lib/server/commerce/cart';
import { saveInvite } from '$lib/server/offers/invite-cookie';
import { findInvite } from '$lib/server/offers/referral';
import type { PageServerLoad } from './$types';

/** A friend's invite link: says what they get and keeps the code for their cart. */
export const load: PageServerLoad = async ({ locals, params, cookies }) => {
	const store = requireStore(locals);
	const invite = await findInvite(store.id, params.code);
	if (!invite) redirect(303, '/');
	const own = locals.customerUser?.id === invite.customerUserId;
	if (!own && !(await cartCoupon(store.id, cookies))) {
		// Straight onto a cart they already have, else it waits for their first one.
		if (!(await setCartCoupon(store.id, cookies, invite.code))) saveInvite(cookies, invite.code);
	}
	return {
		own,
		invite: {
			name: invite.name,
			code: invite.code,
			amountPaise: invite.amountPaise,
			minSubtotalPaise: invite.minSubtotalPaise
		}
	};
};
