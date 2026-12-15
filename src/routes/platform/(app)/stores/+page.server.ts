import { listStores } from '$lib/server/stores';
import { storeDisplayHost } from '$lib/server/urls';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const stores = await listStores(500);
	return { stores: stores.map((s) => ({ ...s, host: storeDisplayHost(s.slug) })) };
};
