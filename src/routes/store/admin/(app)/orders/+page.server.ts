import { requireMerchant } from '$lib/server/identity/guards';
import {
	listOrders,
	ORDER_FILTERS,
	ORDER_STAGES,
	type OrderFilter,
	type OrderStage
} from '$lib/server/commerce/orders';
import { orderLinks } from '$lib/server/flow/order';
import { workCounts } from '$lib/server/flow/workspace';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	const p = url.searchParams;
	const q = (p.get('q') ?? '').trim().slice(0, 100);
	const f = p.get('status') as OrderFilter | null;
	const filter = f && ORDER_FILTERS.includes(f) ? f : null;
	const asked = p.get('stage') as OrderStage | null;

	let stage: OrderStage;
	if (q || filter) stage = 'all';
	else if (asked && ORDER_STAGES.includes(asked)) stage = asked;
	else {
		// No stage chosen: open where work is waiting.
		const c = await workCounts(store.id, user.access);
		stage = c.pack ? 'pack' : c.ship ? 'ship' : c.transit ? 'transit' : 'all';
	}

	const page = Math.max(1, Number(p.get('page')) || 1);
	const list = await listOrders(store.id, { stage, filter, q: q || undefined, page });
	return {
		...list,
		rows: list.rows.map((o) => ({ ...o, links: orderLinks(o, user.access) })),
		stage,
		filters: { status: filter ?? '', q },
		openTab: `/admin/orders?stage=${stage}`
	};
};
