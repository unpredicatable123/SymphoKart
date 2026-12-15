import { redirect } from '@sveltejs/kit';
import { invalidateMerchantSession } from '$lib/server/identity/merchant';
import { clearSessionCookie, readSessionCookie } from '$lib/server/identity/cookies';
import { requireStore } from '$lib/server/identity/guards';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	const store = requireStore(locals);
	const token = readSessionCookie(cookies, 'merchant');
	if (token) await invalidateMerchantSession(store.id, token);
	clearSessionCookie(cookies, 'merchant');
	redirect(303, '/admin/login');
};
