import { error } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getOrder } from '$lib/server/commerce/orders';
import { shopperView } from '$lib/server/commerce/order-view';
import { getCreditNote } from '$lib/server/commerce/refunds';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store } = requireMerchant(locals);
	const found = /^[0-9a-f-]{36}$/i.test(params.id) ? await getOrder(store.id, params.id) : null;
	const note = found ? await getCreditNote(store.id, params.id, params.refundId) : null;
	if (!found || !note) error(404, 'Credit note not found.');
	return { ...shopperView(found), refund: note.refund };
};
