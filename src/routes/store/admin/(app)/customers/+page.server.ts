import { requireMerchant } from '$lib/server/identity/guards';
import { listCustomers } from '$lib/server/commerce/customers';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	return { ...(await listCustomers(store.id, { q: q || undefined, page })), q };
};
