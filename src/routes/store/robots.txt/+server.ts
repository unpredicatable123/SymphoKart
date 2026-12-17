import { requireStore } from '$lib/server/identity/guards';
import { siteBase } from '$lib/server/storefront/seo';
import { robotsTxt } from '$lib/storefront/seo';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const store = requireStore(locals);
	return new Response(robotsTxt(await siteBase(store, url), store.status === 'live'), {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': 'public, max-age=3600'
		}
	});
};
