import { requireMerchant } from '$lib/server/identity/guards';
import { listOrders, type OrderListStatus } from '$lib/server/commerce/orders';
import type { PageServerLoad } from './$types';

const STATUSES: OrderListStatus[] = ['paid', 'pending', 'all'];

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const s = url.searchParams.get('status') as OrderListStatus | null;
	const status = s && STATUSES.includes(s) ? s : 'paid';
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	return {
		...(await listOrders(store.id, { status, q: q || undefined, page })),
		filters: { status, q }
	};
};
