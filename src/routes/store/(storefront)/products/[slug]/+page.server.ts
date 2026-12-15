import { error, fail, redirect } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { getStorefrontProduct } from '$lib/server/storefront/catalog';
import { addToCart } from '$lib/server/commerce/cart';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const store = requireStore(locals);
	const found = await getStorefrontProduct(store.id, params.slug);
	if (!found) error(404, 'This product is not available.');
	return found;
};

const UUID = /^[0-9a-f-]{36}$/i;

export const actions: Actions = {
	add: async ({ locals, request, cookies }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const variantId = String(form.get('variantId') ?? '');
		const quantity = Number(form.get('quantity') ?? 1);
		if (!UUID.test(variantId)) return fail(400, { error: 'Choose an option first.' });

		const result = await addToCart(store.id, cookies, variantId, quantity);
		if (!result.ok) return fail(400, { error: result.error });
		if (form.get('buyNow')) redirect(303, '/checkout');
		return { added: true };
	}
};
