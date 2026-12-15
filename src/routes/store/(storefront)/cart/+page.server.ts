import { fail } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { setCartQuantity } from '$lib/server/commerce/cart';
import { quote } from '$lib/server/commerce/orders';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const { lines, totals } = await quote(store.id, cookies, null);
	return { lines, totals };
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
	}
};
