import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	listShippingQueue,
	markDelivered,
	markPacked,
	shippingCounts,
	type ShippingTab
} from '$lib/server/commerce/fulfilment';
import type { Actions, PageServerLoad } from './$types';

const TABS: ShippingTab[] = ['pack', 'ship', 'transit'];
const UUID = /^[0-9a-f-]{36}$/i;

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const t = url.searchParams.get('tab') as ShippingTab | null;
	const tab = t && TABS.includes(t) ? t : 'pack';
	const [counts, rows] = await Promise.all([
		shippingCounts(store.id),
		listShippingQueue(store.id, tab)
	]);
	return { tab, counts, rows };
};

async function orderIdFrom(request: Request) {
	const id = String((await request.formData()).get('orderId') ?? '');
	return UUID.test(id) ? id : null;
}

export const actions: Actions = {
	pack: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const id = await orderIdFrom(request);
		if (!id || !(await markPacked(store.id, user.id, id)))
			return fail(400, { message: 'That order changed meanwhile. Reload and try again.' });
		return { done: 'Marked as packed.' };
	},
	deliver: async ({ locals, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const id = await orderIdFrom(request);
		if (!id || !(await markDelivered(store, user.id, id, url)))
			return fail(400, { message: 'That order changed meanwhile. Reload and try again.' });
		return { done: 'Marked as delivered. The customer has been emailed.' };
	}
};
