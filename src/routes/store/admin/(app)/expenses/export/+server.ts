import { requireMerchant } from '$lib/server/identity/guards';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { listExpenses } from '$lib/server/commerce/expenses';
import { EXPENSE_LABEL } from '$lib/commerce/expenses';
import { periodRanges, readPeriod, toCsv } from '$lib/commerce/sales-period';
import type { RequestHandler } from './$types';

/** Every expense in the period as a file for Excel or an accountant. */
export const GET: RequestHandler = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const { current } = periodRanges(readPeriod(url.searchParams.get('days')), Date.now());
	const mode = (await getRazorpayConnection(store.id))?.mode ?? 'live';
	const { rows } = await listExpenses(store.id, mode, current, { pageSize: 20_000 });

	const csv = toCsv([
		['Date', 'What for', 'Amount (INR)', 'Order', 'Product', 'Units', 'Note'],
		...rows.map((e) => [
			e.spentOn,
			EXPENSE_LABEL[e.category],
			Number((e.amountPaise / 100).toFixed(2)),
			e.orderNumber ? `#${e.orderNumber}${e.returnNumber ? ` (R-${e.returnNumber})` : ''}` : '',
			e.itemLabel ?? '',
			e.quantity ?? '',
			e.note
		])
	]);
	const name = `${store.slug}-expenses-${current.from}-to-${current.to}${mode === 'test' ? '-test' : ''}.csv`;
	return new Response(csv, {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="${name}"`
		}
	});
};
