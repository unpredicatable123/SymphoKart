import { requireStore } from '$lib/server/identity/guards';
import { findCategoryBySlug, listStorefrontProducts } from '$lib/server/storefront/catalog';
import { readBrowse } from '$lib/storefront/browse';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const store = requireStore(locals);
	const browse = readBrowse(url.searchParams);
	const category = browse.category ? await findCategoryBySlug(store.id, browse.category) : null;

	const result = await listStorefrontProducts(store.id, {
		q: browse.q || undefined,
		categoryId: category?.id,
		sort: browse.sort,
		minPaise: browse.minPaise,
		maxPaise: browse.maxPaise,
		inStock: browse.inStock,
		onSale: browse.onSale,
		page: browse.page
	});
	return { ...result, browse, q: browse.q, category };
};
