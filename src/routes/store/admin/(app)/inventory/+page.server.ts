import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	listInventory,
	LOW_STOCK,
	setStock,
	type StockFilter
} from '$lib/server/commerce/products';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILTERS: StockFilter[] = ['all', 'low', 'out'];

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const f = url.searchParams.get('filter') as StockFilter;
	const filter = FILTERS.includes(f) ? f : 'all';
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	return {
		...(await listInventory(store.id, { q, filter, page })),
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
	}
};
