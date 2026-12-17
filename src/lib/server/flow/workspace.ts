/**
 * The merchant admin's menu as the server sends it: only the workspaces and
 * tabs this person can open, with how much work waits in each.
 *
 * Every query is scoped by the store id from locals.store.
 */
import { sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { canAccess, navFor, type MerchantAccess } from '$lib/identity/merchant-access';
import { merchantNav, type NavGroup, type WorkKey } from '$lib/navigation';
import { catalogSummary } from '$lib/server/commerce/products';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { getProfile } from '$lib/server/tenant/profile';
import { unseenTicketCount } from '$lib/server/platform-ops/tickets';
import { setupFlow, type SetupFlow, type SetupState, type SetupStep } from './setup';

export type WorkCounts = Record<WorkKey, number>;

/** Work waiting in the sections this person can open; 0 for the rest. */
export async function workCounts(
	storeId: string,
	access: MerchantAccess | null
): Promise<WorkCounts> {
	const orders = canAccess(access, 'orders');
	const catalog = canAccess(access, 'catalog');
	const counts: WorkCounts = { pack: 0, ship: 0, transit: 0, returns: 0, outOfStock: 0, help: 0 };
	// Support visitors are not the merchant: what SymphoKart sent stays "new" for the store.
	if (canAccess(access, 'help') && access !== 'support')
		counts.help = await unseenTicketCount(storeId);
	if (!orders && !catalog) return counts;
	const result = await db.execute(sql`
		select
			count(*) filter (where fulfilment = 'unfulfilled')::int as pack,
			count(*) filter (where fulfilment = 'packed')::int as ship,
			count(*) filter (where fulfilment = 'shipped')::int as transit,
			(select count(*) from return_requests
				where store_id = ${storeId} and status in ('requested', 'approved', 'received'))::int as returns,
			(select count(*) from product_variants v
				join products p on p.store_id = v.store_id and p.id = v.product_id
				where v.store_id = ${storeId} and p.status = 'active'
					and v.track_inventory and v.stock <= 0)::int as out_of_stock
		from orders
		where store_id = ${storeId} and status = 'paid'`);
	const row = (result.rows[0] ?? {}) as Record<string, number>;
	if (orders) {
		counts.pack = row.pack ?? 0;
		counts.ship = row.ship ?? 0;
		counts.transit = row.transit ?? 0;
		counts.returns = row.returns ?? 0;
	}
	if (catalog) counts.outOfStock = row.out_of_stock ?? 0;
	return counts;
}

export function menuFor(access: MerchantAccess | null, counts: WorkCounts): NavGroup[] {
	return navFor(merchantNav, access).map((g) => ({
		...g,
		items: g.items.map((i) => ({
			...i,
			count: (i.counts ?? []).reduce((sum, key) => sum + counts[key], 0),
			tabs: i.tabs?.map((t) => ({ ...t, count: t.counts ? counts[t.counts] : 0 }))
		}))
	}));
}

/** Setup progress from what the store has saved. */
export async function loadSetupFlow(
	store: { id: string; status: SetupState['status'] },
	access: MerchantAccess | null
): Promise<SetupFlow> {
	const [profile, catalog, razorpay] = await Promise.all([
		getProfile(store.id),
		catalogSummary(store.id),
		getRazorpayConnection(store.id)
	]);
	return setupFlow(
		{
			status: store.status,
			businessStarted: !!profile,
			businessDone: !!profile?.completedAt,
			products: catalog.products,
			activeProducts: catalog.active,
			payments: razorpay?.mode ?? null
		},
		access
	);
}

const SETUP_PAGES: [string, SetupStep['rel']][] = [
	['/store/admin/(app)/setup', 'business'],
	['/store/admin/(app)/settings/business', 'business'],
	['/store/admin/(app)/products', 'products'],
	['/store/admin/(app)/settings/payments', 'payments'],
	['/store/admin/(app)/settings/storefront', 'publish']
];

/** The setup step a page belongs to, so the setup bar can show where you are. */
export function setupStepFor(routeId: string | null): SetupStep['rel'] | null {
	if (!routeId) return null;
	return SETUP_PAGES.find(([p]) => routeId === p || routeId.startsWith(p + '/'))?.[1] ?? null;
}
