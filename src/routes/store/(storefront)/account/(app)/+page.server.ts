import { requireCustomer } from '$lib/server/identity/guards';
import { listCustomerOrders } from '$lib/server/commerce/orders';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store, user } = requireCustomer(locals);
	return { orders: await listCustomerOrders(store.id, user.id) };
};
