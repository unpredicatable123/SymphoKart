import { awaitingPaymentStores, listStores } from '$lib/server/tenant/stores';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import { pendingStoreActions } from '$lib/server/tenant/pending-store-actions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const [stores, awaiting] = await Promise.all([listStores(500), awaitingPaymentStores()]);
	return {
		// Unpaid stores have their own list above, with Confirm and Remove.
		stores: stores
			.filter((s) => s.status !== 'awaiting_payment')
			.map((s) => ({ ...s, host: storeDisplayHost(s.slug) })),
		awaiting: awaiting.map((s) => ({
			...s,
			host: storeDisplayHost(s.slug),
			renewal: s.storeStatus !== 'awaiting_payment'
		})),
		/** Set after deleting a store from its own page. */
		deleted: url.searchParams.get('deleted') === '1'
	};
};

export const actions: Actions = pendingStoreActions;
