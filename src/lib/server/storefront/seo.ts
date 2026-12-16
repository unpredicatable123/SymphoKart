/** The address search engines should index, and the pages in a store's sitemap (Phase 6). */
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { products } from '$lib/server/db/schema-store';
import { getStoreDomain } from '$lib/server/tenant/domains';
import { storeUrl } from '$lib/server/tenant/urls';
import { storefrontCategories } from './catalog';

/**
 * A store with a live custom domain answers on two addresses. Search engines
 * are told to use the custom one, so the two do not compete.
 */
export async function siteBase(store: { id: string; slug: string }, current: URL): Promise<string> {
	const domain = await getStoreDomain(store.id);
	return domain?.status === 'active'
		? `https://${domain.hostname}/`
		: storeUrl(current, store.slug);
}

/** Sitemaps hold at most 50,000 addresses. */
const MAX_PRODUCTS = 45_000;

export async function sitemapPages(storeId: string) {
	const [rows, categories] = await Promise.all([
		db
			.select({ slug: products.slug, changed: products.updatedAt })
			.from(products)
			.where(and(eq(products.storeId, storeId), eq(products.status, 'active')))
			.orderBy(desc(products.updatedAt))
			.limit(MAX_PRODUCTS),
		storefrontCategories(storeId)
	]);
	return [
		{ path: '/' },
		{ path: '/products' },
		...categories.map((c) => ({ path: `/products?category=${encodeURIComponent(c.slug)}` })),
		...rows.map((r) => ({ path: `/products/${encodeURIComponent(r.slug)}`, changed: r.changed }))
	];
}
