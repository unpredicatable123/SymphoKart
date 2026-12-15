import { error } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { getOrderForShopper } from '$lib/server/commerce/orders';
import { shopperView } from '$lib/server/commerce/order-view';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const found = await getOrderForShopper(store.id, params.id, {
		token: url.searchParams.get('t'),
		customerUserId: locals.customerUser?.id ?? null
	});
	// An invoice exists only once the order is paid.
	if (!found || !found.order.invoiceNumber) error(404, 'There is no invoice for this order yet.');
	return { ...shopperView(found), back: `/orders/${params.id}${url.search}` };
};
