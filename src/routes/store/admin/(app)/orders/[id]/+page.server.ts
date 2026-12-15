import { error, fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { cancelPendingOrder, getOrder } from '$lib/server/commerce/orders';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f-]{36}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store } = requireMerchant(locals);
	const found = UUID.test(params.id) ? await getOrder(store.id, params.id) : null;
	if (!found) error(404, 'Order not found.');
	const { accessTokenHash: _hash, ...order } = found.order;
	return { order, items: found.items };
};

export const actions: Actions = {
	cancel: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (!UUID.test(params.id) || !(await cancelPendingOrder(store.id, user.id, params.id)))
			return fail(400, {
				message: 'Only orders that are still awaiting payment can be cancelled.'
			});
		return { cancelled: true };
	}
};
