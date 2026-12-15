import { requireMerchant } from '$lib/server/identity/guards';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	const { user } = requireMerchant(locals);
	const viewer = locals.supportViewer;
	return {
		user,
		now: Date.now(),
		/** Set while a SymphoKart team member views the store read-only. */
		support: viewer ? { name: viewer.name, expiresAt: viewer.expiresAt } : null
	};
};
