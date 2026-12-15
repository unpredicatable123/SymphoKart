import { redirect } from '@sveltejs/kit';
import { leaveSupportVisit } from '$lib/server/platform-ops/support-access';
import { requireStore } from '$lib/server/identity/guards';
import { clearSessionCookie, readSessionCookie } from '$lib/server/identity/cookies';
import { platformUrl } from '$lib/server/tenant/urls';
import type { RequestHandler } from './$types';

/** Leave a support visit and go back to its ticket. The owner's approval stays until it ends. */
export const POST: RequestHandler = async ({ cookies, locals, url }) => {
	const store = requireStore(locals);
	const token = readSessionCookie(cookies, 'support');
	const ticketId = token ? await leaveSupportVisit(store.id, token) : null;
	clearSessionCookie(cookies, 'support');
	redirect(303, platformUrl(url, ticketId ? `/support/tickets/${ticketId}` : '/support/tickets'));
};
