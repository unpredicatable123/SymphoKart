import { listStores, storeCounts } from '$lib/server/tenant/stores';
import { pendingStoreActions } from '$lib/server/tenant/pending-store-actions';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import { dashboardHealth, storeGrowth } from '$lib/server/platform-ops/dashboard';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const now = Date.now();
	const [counts, recent, growth, health] = await Promise.all([
		storeCounts(),
		listStores(6),
		storeGrowth(now),
		dashboardHealth(now)
	]);
	return {
		counts,
		growth,
		invites: health.invites,
		alerts: health.alerts,
		recent: recent.map((s) => ({ ...s, host: storeDisplayHost(s.slug) }))
	};
};

export const actions: Actions = pendingStoreActions;
