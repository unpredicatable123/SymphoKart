import { error } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { getOrderForShopper } from '$lib/server/commerce/orders';
import { shopperRefund, shopperView } from '$lib/server/commerce/order-view';
import { getCreditNote } from '$lib/server/commerce/refunds';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const found = await getOrderForShopper(store.id, params.id, {
		token: url.searchParams.get('t'),
		customerUserId: locals.customerUser?.id ?? null
	});
	const note = found ? await getCreditNote(store.id, params.id, params.refundId) : null;
	if (!found || !note) error(404, 'Credit note not found.');
	return {
		...shopperView(found),
		refund: shopperRefund(note.refund),
		back: `/orders/${params.id}${url.search}`
	};
};
