import { redirect } from '@sveltejs/kit';
import { invalidateCustomerSession } from '$lib/server/identity/customer';
import { clearSessionCookie, readSessionCookie } from '$lib/server/identity/cookies';
import { requireStore } from '$lib/server/identity/guards';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	const store = requireStore(locals);
	const token = readSessionCookie(cookies, 'customer');
	if (token) await invalidateCustomerSession(store.id, token);
	clearSessionCookie(cookies, 'customer');
	redirect(303, '/');
};
