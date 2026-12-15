import { error } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getOrder } from '$lib/server/commerce/orders';
import { shopperView } from '$lib/server/commerce/order-view';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store } = requireMerchant(locals);
	const found = /^[0-9a-f-]{36}$/i.test(params.id) ? await getOrder(store.id, params.id) : null;
	if (!found || !found.order.invoiceNumber) error(404, 'There is no invoice for this order yet.');
	return shopperView(found);
};
