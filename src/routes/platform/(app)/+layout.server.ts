import { requirePlatformUser } from '$lib/server/identity/guards';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return { user: requirePlatformUser(locals), now: Date.now() };
};
