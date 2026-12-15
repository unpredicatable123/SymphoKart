import { redirect } from '@sveltejs/kit';
import { invalidateMerchantSession } from '$lib/server/identity/merchant';
import { clearSessionCookie, readSessionCookie } from '$lib/server/identity/cookies';
import { requireStore } from '$lib/server/identity/guards';
import { endPreview } from '$lib/server/storefront/preview';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	const store = requireStore(locals);
	const token = readSessionCookie(cookies, 'merchant');
	if (token) await invalidateMerchantSession(store.id, token);
	clearSessionCookie(cookies, 'merchant');
	endPreview(cookies);
	redirect(303, '/admin/login');
};
