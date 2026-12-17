import { json } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { platformUrl } from '$lib/server/tenant/urls';
import type { RequestHandler } from './$types';

/**
 * Whether this support visit still holds. The open support view asks every
 * few seconds, so it closes as soon as the owner declines access, the ticket
 * is resolved or the time runs out. The hook has already checked the
 * sk_support cookie (and cleared it if access has ended). Not a page view, so
 * it is not written to the access log.
 */
export const GET: RequestHandler = ({ locals, url }) => {
	requireStore(locals);
	const active = !!locals.supportViewer;
	return json(
		{ active, back: active ? null : platformUrl(url, '/support/tickets?access=ended') },
		{ headers: { 'cache-control': 'no-store' } }
	);
};
