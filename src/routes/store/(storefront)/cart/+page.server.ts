import { fail } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { setCartQuantity } from '$lib/server/commerce/cart';
import { publicOffer, quote } from '$lib/server/commerce/orders';
import { cartSuggestions } from '$lib/server/storefront/recommendations';
import { applyCoupon, removeCoupon } from '$lib/server/offers/coupon';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const q = await quote(store.id, cookies, null, locals.customerUser?.email ?? null);
	const suggestions = await cartSuggestions(
		store.id,
		q.lines.map((l) => l.productId)
	);
	return {
		suggestions,
		lines: q.lines,
		totals: q.totals,
		offer: publicOffer(q.offer),
		savingPaise: q.savingPaise,
		codeNote: q.codeNote,
		couponCode: q.couponCode
	};
};

const UUID = /^[0-9a-f-]{36}$/i;

export const actions: Actions = {
	update: async ({ locals, request, cookies }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const variantId = String(form.get('variantId') ?? '');
		const quantity = Number(form.get('quantity'));
		if (!UUID.test(variantId) || !Number.isFinite(quantity))
			return fail(400, { error: 'Something went wrong. Please try again.' });
		await setCartQuantity(store.id, cookies, variantId, Math.floor(quantity));
		return { ok: true };
	},
	remove: async ({ locals, request, cookies }) => {
		const store = requireStore(locals);
		const variantId = String((await request.formData()).get('variantId') ?? '');
		if (UUID.test(variantId)) await setCartQuantity(store.id, cookies, variantId, 0);
		return { ok: true };
	},
	coupon: async ({ locals, request, cookies }) =>
		applyCoupon(requireStore(locals).id, cookies, await request.formData()),
	removeCoupon: async ({ locals, cookies }) => removeCoupon(requireStore(locals).id, cookies)
};
