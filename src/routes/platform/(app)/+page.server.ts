import { listStores, storeCounts } from '$lib/server/tenant/stores';
import { pendingStoreActions } from '$lib/server/tenant/pending-store-actions';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import { listActivity } from '$lib/server/platform-ops/activity';
import { dashboardHealth, storeGrowth } from '$lib/server/platform-ops/dashboard';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const now = Date.now();
	const [counts, recent, growth, health, activity] = await Promise.all([
		storeCounts(),
		listStores(6),
		storeGrowth(now),
		dashboardHealth(now),
		listActivity({ limit: 8 })
	]);
	return {
		counts,
		growth,
		invites: health.invites,
		alerts: health.alerts,
		activity: activity.entries,
		recent: recent.map((s) => ({ ...s, host: storeDisplayHost(s.slug) }))
	};
};

export const actions: Actions = pendingStoreActions;
