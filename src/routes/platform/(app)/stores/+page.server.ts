import { listStores } from '$lib/server/tenant/stores';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import { pendingStoreActions } from '$lib/server/tenant/pending-store-actions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const stores = await listStores(500);
	return {
		stores: stores.map((s) => ({ ...s, host: storeDisplayHost(s.slug) })),
		/** Set after deleting a store from its own page. */
		deleted: url.searchParams.get('deleted') === '1'
	};
};

export const actions: Actions = pendingStoreActions;
