import { requireStore } from '$lib/server/identity/guards';
import { listStorefrontProducts } from '$lib/server/storefront/catalog';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const store = requireStore(locals);
	// A closed store shows the "getting ready" page and loads nothing else.
	if (!locals.storefront.open) return { products: [], total: 0 };
	const { cards, total } = await listStorefrontProducts(store.id, { limit: 12 });
	return { products: cards, total };
};
