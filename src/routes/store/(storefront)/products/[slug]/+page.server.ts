import { error, fail, redirect } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { getStorefrontProduct, relatedProducts } from '$lib/server/storefront/catalog';
import { boughtTogether } from '$lib/server/storefront/recommendations';
import { addToCart } from '$lib/server/commerce/cart';
import { listProductReviews, ratingSummary, REVIEWS_PAGE_SIZE } from '$lib/server/commerce/reviews';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const store = requireStore(locals);
	const found = await getStorefrontProduct(store.id, params.slug);
	if (!found) error(404, 'This product is not available.');
	const reviewPage = Math.min(
		500,
		Math.max(1, Math.floor(Number(url.searchParams.get('reviews'))) || 1)
	);
	const [rating, reviews, together, related] = await Promise.all([
		ratingSummary(store.id, found.product.id),
		listProductReviews(store.id, found.product.id, reviewPage),
		boughtTogether(store.id, [found.product.id]),
		relatedProducts(store.id, found.product.id, found.product.categoryId)
	]);
	const shown = new Set(together.map((p) => p.id));
	return {
		...found,
		rating,
		reviews,
		reviewPage,
		reviewPageSize: REVIEWS_PAGE_SIZE,
		together,
		// Nothing appears in both rows.
		related: related.filter((p) => !shown.has(p.id))
	};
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
