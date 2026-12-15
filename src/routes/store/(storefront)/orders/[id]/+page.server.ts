import { error } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { getOrderForShopper, orderPath } from '$lib/server/commerce/orders';
import { shopperView } from '$lib/server/commerce/order-view';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const found = await getOrderForShopper(store.id, params.id, {
		token: url.searchParams.get('t'),
		customerUserId: locals.customerUser?.id ?? null
	});
	if (!found) error(404, 'We could not find this order. Use the link in your order email.');
	return { ...shopperView(found), invoicePath: orderPath(store.id, params.id, '/invoice') };
};
