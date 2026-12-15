import { listStores, storeCounts } from '$lib/server/tenant/stores';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [counts, recent] = await Promise.all([storeCounts(), listStores(6)]);
	return {
		counts,
		recent: recent.map((s) => ({ ...s, host: storeDisplayHost(s.slug) }))
	};
};
