import { error } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { dailySales, productSales } from '$lib/server/commerce/analytics';
import { addDays, periodRanges, readPeriod, toCsv } from '$lib/commerce/sales-period';
import type { RequestHandler } from './$types';

const rupees = (paise: number) => Number((paise / 100).toFixed(2));

/** The figures on the page as a file for Excel. Totals only: no customer details. */
export const GET: RequestHandler = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const what = url.searchParams.get('what');
	const period = readPeriod(url.searchParams.get('days'));
	const { current } = periodRanges(period, Date.now());
	const mode = (await getRazorpayConnection(store.id))?.mode ?? 'live';

	let rows: (string | number)[][];
	if (what === 'sales') {
		const found = new Map((await dailySales(store.id, mode, current)).map((d) => [d.day, d]));
		rows = [['Date', 'Orders', 'Net sales (INR)']];
		for (let day = current.from; day <= current.to; day = addDays(day, 1)) {
			const d = found.get(day);
			rows.push([day, d?.orders ?? 0, rupees(d?.netPaise ?? 0)]);
		}
	} else if (what === 'products') {
		rows = [
			['Product', 'Units sold', 'Item sales (INR)'],
			...(await productSales(store.id, mode, current, 5000)).map((p) => [
				p.name,
				p.units,
				rupees(p.salesPaise)
			])
		];
	} else error(404, 'There is no such export.');

	const name = `${store.slug}-${what}-${current.from}-to-${current.to}${mode === 'test' ? '-test' : ''}.csv`;
	return new Response(toCsv(rows), {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="${name}"`
		}
	});
};
