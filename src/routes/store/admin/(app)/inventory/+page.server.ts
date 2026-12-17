import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	listInventory,
	LOW_STOCK,
	setStock,
	type StockFilter
} from '$lib/server/commerce/products';
import { addStock, stockValue } from '$lib/server/commerce/expenses';
import { stockLinks } from '$lib/server/flow/expenses';
import { readStockForm } from '$lib/commerce/expenses';
import { istDay } from '$lib/commerce/sales-period';
import { formatINR, formatNumber } from '$lib/format';
import type { ActionDone } from '$lib/links';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILTERS: StockFilter[] = ['all', 'low', 'out'];

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const f = url.searchParams.get('filter') as StockFilter;
	const filter = FILTERS.includes(f) ? f : 'all';
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const [list, inHand] = await Promise.all([
		listInventory(store.id, { q, filter, page }),
		stockValue(store.id)
	]);
	const today = istDay(Date.now());
	return {
		...list,
		rows: list.rows.map((v) => ({ ...v, links: stockLinks(v, today, user.access) })),
		// What was paid for it is for the owner and managers, on Expenses.
		inHand: { units: inHand.units, products: inHand.products, salePaise: inHand.salePaise },
		filters: { q, filter },
		lowStock: LOW_STOCK
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const updates: { id: string; stock: number }[] = [];
		const errors: Record<string, string> = {};

		// Fields are named stock:<variant id>; only changed ones are sent.
		for (const [key, raw] of form) {
			if (!key.startsWith('stock:')) continue;
			const id = key.slice(6);
			if (!UUID.test(id)) continue;
			const stock = Number(String(raw).trim());
			if (!Number.isInteger(stock) || stock < 0 || stock > 10_000_000) errors[id] = 'Whole number';
			else updates.push({ id, stock });
		}
		if (Object.keys(errors).length) return fail(400, { errors });
		if (updates.length > 200) return fail(400, { message: 'Save up to 200 changes at a time.' });
		// setStock only touches variants of this store.
		await setStock(store.id, user.id, updates);
		return { saved: updates.length };
	},

	/** Stock that came in: the units, and what they cost as an expense. */
	addStock: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const id = String(form.get('variantId') ?? '');
		const r = readStockForm(form, istDay(Date.now()));
		if (!r.ok) return fail(400, { errors: r.errors });
		const added = UUID.test(id) ? await addStock(store.id, user.id, id, r.value) : null;
		if (!added)
			return fail(400, { message: 'This changed meanwhile. Reload the page and try again.' });
		const { quantity, costPaise } = r.value;
		return {
			done: `${added.label}: ${formatNumber(quantity)} added, ${formatNumber(added.stock)} in stock.${
				costPaise ? ` ${formatINR(costPaise)} recorded as an expense.` : ''
			}`
		} satisfies ActionDone;
	}
};
