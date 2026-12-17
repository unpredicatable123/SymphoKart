/**
 * What the store spends. Three kinds of row: typed in by hand, the courier's
 * charge for an order or a replacement, and stock bought on the Stock page.
 *
 * Every query is scoped by the store id from locals.store (core rule 1).
 * Charges for orders paid in the other gateway mode are left out of the
 * figures, so test orders never mix with real money.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { expenses } from '$lib/server/db/schema-store';
import { audit } from '$lib/server/platform-ops/audit';
import type { ExpenseCategory, ExpenseInput, StockPurchase } from '$lib/commerce/expenses';
import { istDay, type Range } from '$lib/commerce/sales-period';
import type { Mode } from './analytics';

const MAX_STOCK = 10_000_000;

async function rows<T>(query: SQL): Promise<T[]> {
	return (await db.execute(query)).rows as T[];
}

const log = (storeId: string, actorId: string, action: string, metadata: Record<string, unknown>) =>
	audit({ storeId, actorType: 'merchant', actorId, action, metadata });

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

export async function addExpense(storeId: string, actorId: string, e: ExpenseInput) {
	await db.insert(expenses).values({ storeId, ...e });
	await log(storeId, actorId, 'expense.saved', { category: e.category });
}

/** The category of a courier charge or a stock purchase is fixed; the rest can be corrected. */
export async function updateExpense(storeId: string, actorId: string, id: string, e: ExpenseInput) {
	const done = await db
		.update(expenses)
		.set({
			amountPaise: e.amountPaise,
			spentOn: e.spentOn,
			note: e.note,
			category: sql`case when ${expenses.orderId} is null and ${expenses.variantId} is null then ${e.category} else ${expenses.category} end`,
			updatedAt: new Date()
		})
		.where(and(eq(expenses.storeId, storeId), eq(expenses.id, id)))
		.returning({ category: expenses.category });
	if (!done.length) return false;
	await log(storeId, actorId, 'expense.saved', { category: done[0]!.category });
	return true;
}

export async function deleteExpense(storeId: string, actorId: string, id: string) {
	const done = await db
		.delete(expenses)
		.where(and(eq(expenses.storeId, storeId), eq(expenses.id, id)))
		.returning({ category: expenses.category });
	if (!done.length) return false;
	await log(storeId, actorId, 'expense.deleted', { category: done[0]!.category });
	return true;
}

/**
 * What the courier charged for an order that has shipped. Entering it again
 * corrects it; null removes it. False when the order is not this store's or
 * has not shipped.
 */
export async function setDeliveryCost(
	storeId: string,
	actorId: string,
	orderId: string,
	paise: number | null
) {
	const shipped = sql`o.store_id = ${storeId} and o.id = ${orderId} and o.fulfilment in ('shipped', 'delivered')`;
	if (paise == null) {
		const [found] = await rows(sql`select 1 from orders o where ${shipped}`);
		if (!found) return false;
		const gone = await db
			.delete(expenses)
			.where(
				and(eq(expenses.storeId, storeId), eq(expenses.orderId, orderId), isNull(expenses.returnId))
			)
			.returning({ id: expenses.id });
		if (gone.length) await log(storeId, actorId, 'expense.deleted', { category: 'shipping' });
		return true;
	}
	const saved = await rows(sql`
		insert into expenses (store_id, category, amount_paise, spent_on, order_id)
		select o.store_id, 'shipping', ${paise}::int,
			(coalesce(o.shipped_at, now()) at time zone 'Asia/Kolkata')::date, o.id
		from orders o where ${shipped}
		on conflict (store_id, order_id) where return_id is null
		do update set amount_paise = excluded.amount_paise, updated_at = now()
		returning id`);
	if (!saved.length) return false;
	await log(storeId, actorId, 'expense.saved', { category: 'shipping', orderId });
	return true;
}

/** What the courier charged to send the replacement for an exchange. */
export async function setReplacementCost(
	storeId: string,
	actorId: string,
	returnId: string,
	paise: number
) {
	const saved = await rows(sql`
		insert into expenses (store_id, category, amount_paise, spent_on, order_id, return_id)
		select r.store_id, 'shipping', ${paise}::int, ${istDay(Date.now())}::date, r.order_id, r.id
		from return_requests r
		where r.store_id = ${storeId} and r.id = ${returnId} and r.replacement_courier is not null
		on conflict (store_id, return_id)
		do update set amount_paise = excluded.amount_paise, updated_at = now()
		returning id`);
	if (saved.length)
		await log(storeId, actorId, 'expense.saved', { category: 'shipping', returnId });
	return saved.length > 0;
}

/**
 * Stock that came in: adds the units and, when a cost was entered, records it
 * as an expense. One statement, so neither can happen without the other.
 */
export async function addStock(
	storeId: string,
	actorId: string,
	variantId: string,
	p: StockPurchase
): Promise<{ label: string; stock: number } | null> {
	const [done] = await rows<{ label: string; stock: number }>(sql`
		with added as (
			update product_variants v
			set stock = v.stock + ${p.quantity}::int, updated_at = now()
			from products p
			where v.store_id = ${storeId} and v.id = ${variantId} and v.track_inventory
				and v.stock + ${p.quantity}::int <= ${MAX_STOCK}
				and p.store_id = v.store_id and p.id = v.product_id
			returning v.id, v.stock, p.name || coalesce(' · ' || (
				select string_agg(x.value, ' / ' order by x.ordinality)
				from jsonb_array_elements_text(v.option_values) with ordinality x
			), '') as label
		), spent as (
			insert into expenses (store_id, category, amount_paise, spent_on, note, variant_id, quantity, item_label)
			select ${storeId}::uuid, 'stock', ${p.costPaise}::int, ${p.spentOn}::date, ${p.note},
				a.id, ${p.quantity}::int, a.label
			from added a where ${p.costPaise}::int is not null
		)
		select label, stock from added`);
	if (!done) return null;
	await log(storeId, actorId, 'catalog.stock_added', { variantId, quantity: p.quantity });
	return { label: done.label, stock: Number(done.stock) };
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** Courier charges on one order: the delivery and any replacements. */
export async function orderCosts(storeId: string, orderId: string) {
	const found = await db
		.select({ returnId: expenses.returnId, amountPaise: expenses.amountPaise })
		.from(expenses)
		.where(and(eq(expenses.storeId, storeId), eq(expenses.orderId, orderId)));
	return {
		deliveryPaise: found.find((e) => !e.returnId)?.amountPaise ?? null,
		replacements: Object.fromEntries(
			found.flatMap((e) => (e.returnId ? [[e.returnId, e.amountPaise] as const] : []))
		) as Record<string, number>
	};
}

/**
 * What the stock counted now is worth: at today's selling prices, and at what
 * it cost, taking each variant's average cost over every Add stock entry.
 * The same products as the Stock page: archived ones and those that never run
 * out are left out.
 */
export async function stockValue(storeId: string) {
	const [v] = await rows<Record<string, string | number>>(sql`
		select
			coalesce(sum(v.stock), 0)::bigint as units,
			count(distinct v.product_id)::int as products,
			coalesce(sum(v.stock::bigint * v.price_paise), 0)::bigint as sale,
			coalesce(sum(v.stock) filter (where b.units is not null), 0)::bigint as costed,
			coalesce(round(sum(v.stock * b.paid / b.units)), 0)::bigint as cost
		from product_variants v
		join products p on p.store_id = v.store_id and p.id = v.product_id
		left join (
			select e.variant_id, sum(e.amount_paise)::numeric as paid, sum(e.quantity)::numeric as units
			from expenses e
			where e.store_id = ${storeId} and e.variant_id is not null and e.quantity is not null
			group by e.variant_id
		) b on b.variant_id = v.id
		where v.store_id = ${storeId} and v.track_inventory and v.stock > 0 and p.status <> 'archived'`);
	const n = (k: string) => Number(v?.[k] ?? 0);
	return {
		units: n('units'),
		products: n('products'),
		salePaise: n('sale'),
		/** Units whose buying cost is known, and what they cost. */
		costedUnits: n('costed'),
		costPaise: n('cost')
	};
}

const spentIn = (storeId: string, mode: Mode, r: Range) => sql`
	e.store_id = ${storeId} and e.spent_on between ${r.from}::date and ${r.to}::date
	and (e.order_id is null or (o.gateway_mode = ${mode} or o.source = 'manual'))`;
const fromExpenses = sql`from expenses e left join orders o on o.store_id = e.store_id and o.id = e.order_id`;

export async function expensesByCategory(storeId: string, mode: Mode, r: Range) {
	const found = await rows<{ category: string; n: number; total: string }>(sql`
		select e.category, count(*)::int as n, sum(e.amount_paise)::bigint as total
		${fromExpenses} where ${spentIn(storeId, mode, r)}
		group by 1 order by total desc`);
	return found.map((c) => ({
		category: c.category as ExpenseCategory,
		count: Number(c.n),
		amountPaise: Number(c.total)
	}));
}

/**
 * Delivery on orders paid in the period: how many customers paid for it, how
 * many went free at the store's cost, and what couriers charged for them.
 */
export async function deliveryCosts(storeId: string, mode: Mode, r: Range) {
	const [d] = await rows<
		Record<string, string | number> & { waiting: { id: string; number: number }[] | null }
	>(sql`
		select
			count(*) filter (where o.shipping_paise > 0)::int as paid,
			count(*) filter (where o.shipping_paise = 0)::int as free,
			coalesce(sum(o.shipping_paise), 0)::bigint as charged,
			coalesce(sum(c.cost), 0)::bigint as cost,
			coalesce(sum(c.cost) filter (where o.shipping_paise = 0), 0)::bigint as free_cost,
			count(*) filter (where c.cost is not null)::int as costed,
			count(*) filter (where o.shipping_paise = 0 and c.cost is not null)::int as free_costed,
			count(*) filter (where o.shipping_paise = 0 and o.fulfilment in ('shipped', 'delivered') and c.delivery is null)::int as free_missing,
			count(*) filter (where o.fulfilment in ('shipped', 'delivered') and c.delivery is null)::int as missing,
			(json_agg(json_build_object('id', o.id, 'number', o.number) order by o.paid_at desc)
				filter (where o.fulfilment in ('shipped', 'delivered') and c.delivery is null)) as waiting
		from orders o
		left join lateral (
			select sum(e.amount_paise) as cost, max(e.amount_paise) filter (where e.return_id is null) as delivery
			from expenses e where e.store_id = o.store_id and e.order_id = o.id
		) c on true
		where o.store_id = ${storeId} and (o.gateway_mode = ${mode} or o.source = 'manual') and o.status = 'paid'
			and o.paid_at >= (${r.from}::date)::timestamp at time zone 'Asia/Kolkata'
			and o.paid_at < (${r.to}::date + 1)::timestamp at time zone 'Asia/Kolkata'`);
	const n = (k: string) => Number(d?.[k] ?? 0);
	return {
		customerPaidOrders: n('paid'),
		freeOrders: n('free'),
		chargedPaise: n('charged'),
		courierPaise: n('cost'),
		freeCourierPaise: n('free_cost'),
		/** Orders with a courier charge entered, and how many of those went free. */
		costedOrders: n('costed'),
		freeCosted: n('free_costed'),
		/** Free orders already shipped with no charge entered. */
		freeMissing: n('free_missing'),
		/** Shipped orders whose courier charge nobody has entered. */
		missing: n('missing'),
		/** The latest few of them, to open and fill in. */
		waiting: (d?.waiting ?? []).slice(0, 5)
	};
}

export const EXPENSES_PAGE_SIZE = 25;

export async function listExpenses(
	storeId: string,
	mode: Mode,
	r: Range,
	f: { category?: ExpenseCategory | null; page?: number; pageSize?: number } = {}
) {
	const size = f.pageSize ?? EXPENSES_PAGE_SIZE;
	const page = Math.max(1, f.page ?? 1);
	const where = sql`${spentIn(storeId, mode, r)} ${f.category ? sql`and e.category = ${f.category}` : sql``}`;
	const [found, [total]] = await Promise.all([
		rows<{
			id: string;
			category: string;
			amount: number;
			day: string;
			note: string;
			order_id: string | null;
			number: number | null;
			return_number: number | null;
			item_label: string | null;
			quantity: number | null;
		}>(sql`
			select e.id, e.category, e.amount_paise as amount, to_char(e.spent_on, 'YYYY-MM-DD') as day,
				e.note, e.order_id, o.number, rr.number as return_number, e.item_label, e.quantity
			${fromExpenses}
			left join return_requests rr on rr.store_id = e.store_id and rr.id = e.return_id
			where ${where}
			order by e.spent_on desc, e.created_at desc, e.id
			limit ${size} offset ${(page - 1) * size}`),
		rows<{ n: number }>(sql`select count(*)::int as n ${fromExpenses} where ${where}`)
	]);
	return {
		rows: found.map((e) => ({
			id: e.id,
			category: e.category as ExpenseCategory,
			amountPaise: Number(e.amount),
			spentOn: e.day,
			note: e.note,
			orderId: e.order_id,
			orderNumber: e.number,
			returnNumber: e.return_number,
			itemLabel: e.item_label,
			quantity: e.quantity
		})),
		total: Number(total?.n ?? 0),
		page,
		pageSize: size
	};
}
export type ExpenseRow = Awaited<ReturnType<typeof listExpenses>>['rows'][number];
