import { error, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { startPreview } from '$lib/server/storefront/preview';
import type { RequestHandler } from './$types';

/** A signed-in merchant opens their unpublished storefront (see storefront/preview.ts). */
export const GET: RequestHandler = ({ locals, cookies }) => {
	const { store } = requireMerchant(locals);
	if (store.status === 'setup' && !startPreview(cookies, store.id)) {
		error(500, 'Preview is not available: GATEWAY_SECRETS_KEY is not set.');
	}
	redirect(303, '/');
};
