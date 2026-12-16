import { error } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { siteBase, sitemapPages } from '$lib/server/storefront/seo';
import { sitemapXml } from '$lib/storefront/seo';
import type { RequestHandler } from './$types';

/** Every page of a published store, for search engines. An unpublished store has none. */
export const GET: RequestHandler = async ({ locals, url }) => {
	const store = requireStore(locals);
	if (store.status !== 'live') error(404, 'Not found');
	const [base, pages] = await Promise.all([siteBase(store, url), sitemapPages(store.id)]);
	return new Response(sitemapXml(base, pages), {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, max-age=3600'
		}
	});
};
