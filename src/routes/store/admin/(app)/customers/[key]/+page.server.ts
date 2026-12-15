import { error } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getCustomer } from '$lib/server/commerce/customers';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store } = requireMerchant(locals);
	const customer = await getCustomer(store.id, params.key);
	if (!customer) error(404, 'Customer not found.');
	return { customer };
};
