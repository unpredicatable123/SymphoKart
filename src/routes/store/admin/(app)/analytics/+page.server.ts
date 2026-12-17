import { requireMerchant } from '$lib/server/identity/guards';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import {
	categorySales,
	checkoutResult,
	dailySales,
	offerSales,
	productSales,
	salesTotals,
	stateSales
} from '$lib/server/commerce/analytics';
import { bucketSales, periodRanges, readPeriod } from '$lib/commerce/sales-period';
import { stateName } from '$lib/tenant/gst';
import type { PageServerLoad } from './$types';

const TOP = 8;

/** Keep the biggest few and add the rest up, so the list always covers every sale. */
function topAndRest<T extends { salesPaise: number; units: number }>(
	list: T[],
	rest: (n: number) => Omit<T, 'salesPaise' | 'units'>
): (T | (Omit<T, 'salesPaise' | 'units'> & { salesPaise: number; units: number }))[] {
	if (list.length <= TOP) return list;
	const tail = list.slice(TOP - 1);
	return [
		...list.slice(0, TOP - 1),
		{
			...rest(tail.length),
			salesPaise: tail.reduce((s, x) => s + x.salesPaise, 0),
			units: tail.reduce((s, x) => s + x.units, 0)
		}
	];
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const period = readPeriod(url.searchParams.get('days'));
	const now = Date.now();
	const { current, previous } = periodRanges(period, now);
	// The mode the store takes payments in now, as on Home.
	const mode = (await getRazorpayConnection(store.id))?.mode ?? 'live';

	const [days, daysBefore, totals, before, products, categories, states, offers, checkout] =
		await Promise.all([
			dailySales(store.id, mode, current),
			dailySales(store.id, mode, previous),
			salesTotals(store.id, mode, current),
			salesTotals(store.id, mode, previous),
			productSales(store.id, mode, current, 10),
			categorySales(store.id, mode, current),
			stateSales(store.id, mode, current),
			offerSales(store.id, mode, current),
			checkoutResult(store.id, mode, current)
		]);

	return {
		period,
		mode,
		range: current,
		buckets: bucketSales(period, now, days, daysBefore),
		totals,
		before,
		products,
		categories: topAndRest(
			categories.map((c) => ({ ...c, name: c.name ?? 'No category' })),
			(n) => ({ name: `${n} more categories` })
		),
		states: topAndRest(
			states.map((s) => ({
				name: stateName(s.code) || 'Other',
				units: s.orders,
				salesPaise: s.netPaise
			})),
			(n) => ({ name: `${n} more states` })
		),
		offers,
		checkout
	};
};
