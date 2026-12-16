import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { salesTotals } from '$lib/server/commerce/analytics';
import {
	addExpense,
	deleteExpense,
	deliveryCosts,
	expensesByCategory,
	listExpenses,
	stockValue,
	updateExpense
} from '$lib/server/commerce/expenses';
import { expenseLinks, newExpenseLinks } from '$lib/server/flow/expenses';
import { isExpenseCategory, readExpenseForm } from '$lib/commerce/expenses';
import { istDay, periodRanges, readPeriod } from '$lib/commerce/sales-period';
import type { ActionDone } from '$lib/links';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sum = (list: { amountPaise: number }[]) => list.reduce((s, c) => s + c.amountPaise, 0);

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	const period = readPeriod(url.searchParams.get('days'));
	const kind = url.searchParams.get('kind');
	const category = isExpenseCategory(kind) ? kind : null;
	const page = Math.max(1, Math.floor(Number(url.searchParams.get('page'))) || 1);
	const now = Date.now();
	const today = istDay(now);
	const { current, previous } = periodRanges(period, now);
	// The mode the store takes payments in now, as on Sales.
	const mode = (await getRazorpayConnection(store.id))?.mode ?? 'live';

	const [sales, categories, before, delivery, stock, list] = await Promise.all([
		salesTotals(store.id, mode, current),
		expensesByCategory(store.id, mode, current),
		expensesByCategory(store.id, mode, previous),
		deliveryCosts(store.id, mode, current),
		stockValue(store.id),
		listExpenses(store.id, mode, current, { category, page })
	]);
	return {
		period,
		mode,
		range: current,
		netSalesPaise: sales.netPaise,
		spentPaise: sum(categories),
		spentBeforePaise: sum(before),
		categories,
		delivery,
		stock,
		list: {
			...list,
			rows: list.rows.map((e) => ({ ...e, links: expenseLinks(e, today, user.access) }))
		},
		category,
		links: newExpenseLinks(today, user.access)
	};
};

const gone = () => fail(404, { message: 'This expense is no longer there. Reload the page.' });
const ok = (done: string): ActionDone => ({ done });

export const actions: Actions = {
	add: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const r = readExpenseForm(await request.formData(), istDay(Date.now()));
		if (!r.ok) return fail(400, { errors: r.errors });
		await addExpense(store.id, user.id, r.value);
		return ok('Expense added.');
	},

	edit: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const r = readExpenseForm(form, istDay(Date.now()));
		if (!r.ok) return fail(400, { errors: r.errors });
		if (!UUID.test(id) || !(await updateExpense(store.id, user.id, id, r.value))) return gone();
		return ok('Expense saved.');
	},

	delete: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const id = String((await request.formData()).get('id') ?? '');
		if (!UUID.test(id) || !(await deleteExpense(store.id, user.id, id))) return gone();
		return ok('Expense deleted.');
	}
};
