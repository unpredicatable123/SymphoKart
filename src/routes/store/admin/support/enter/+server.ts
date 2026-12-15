import { error, redirect } from '@sveltejs/kit';
import { claimSupportVisit } from '$lib/server/platform-ops/support-access';
import { requireStore } from '$lib/server/identity/guards';
import { setSessionCookie } from '$lib/server/identity/cookies';
import type { RequestHandler } from './$types';

/**
 * A SymphoKart team member arrives from Sympho Admin with a one-time token
 * (valid for a minute). It becomes the sk_support cookie on this store's
 * host, which lasts until the owner's approval ends.
 */
export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	const store = requireStore(locals);
	const token = url.searchParams.get('token') ?? '';
	const viewer = token ? await claimSupportVisit(store.id, token) : null;
	if (!viewer) {
		error(
			403,
			'This support link has expired or was already used. Open the store again from Sympho Admin → Support access.'
		);
	}
	setSessionCookie(cookies, 'support', token, viewer.expiresAt);
	redirect(303, '/admin');
};
