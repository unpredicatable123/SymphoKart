import { requireStore } from '$lib/server/identity/guards';
import { findCategoryBySlug, listStorefrontProducts } from '$lib/server/storefront/catalog';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const store = requireStore(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const categorySlug = url.searchParams.get('category') ?? '';
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const category = categorySlug ? await findCategoryBySlug(store.id, categorySlug) : null;

	const result = await listStorefrontProducts(store.id, {
		q: q || undefined,
		categoryId: category?.id,
		page
	});
	return { ...result, q, category };
};
