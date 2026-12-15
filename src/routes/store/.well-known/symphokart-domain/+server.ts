import { error, text } from '@sveltejs/kit';
import { domainProof, getStoreDomain } from '$lib/server/tenant/domains';
import type { RequestHandler } from './$types';

/**
 * Answers the domain check (src/lib/server/tenant/domains.ts): proves that
 * this custom domain reaches this store through SymphoKart over HTTPS.
 * Only on the custom domain itself, never on the subdomain.
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (locals.host.kind !== 'custom' || !locals.store) error(404, 'Not found');
	const domain = await getStoreDomain(locals.store.id);
	if (!domain || domain.hostname !== locals.host.domain) error(404, 'Not found');
	return text(domainProof(domain.id), {
		headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' }
	});
};
