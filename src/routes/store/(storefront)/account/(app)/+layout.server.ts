import { requireCustomer } from '$lib/server/identity/guards';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, setHeaders }) => {
	const { user } = requireCustomer(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	return { me: user };
};
