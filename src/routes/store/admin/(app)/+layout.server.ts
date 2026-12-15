import { requireMerchant } from '$lib/server/guards';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	const { user } = requireMerchant(locals);
	return { user, now: Date.now() };
};
