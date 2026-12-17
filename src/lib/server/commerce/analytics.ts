/**
 * Numbers for the merchant's Analytics page (Phase 6). Everything is read
 * from this store's own orders and filtered by store_id (core rule 1), in one
 * gateway mode at a time so test payments never mix with real money.
 *
 * Net sales are what customers paid minus refunds, counted on the day the
 * order was paid, the same as on Home. Item sales leave out delivery and take
 * off units that were refunded.
 */
import { sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import type { DayTotal, Range } from '$lib/commerce/sales-period';

export type Mode = 'test' | 'live';

/** An India-time day range as a condition on a timestamp column. Uses the raw column, so indexes work. */
const within = (column: SQL, r: Range) =>
	sql`${column} >= (${r.from}::date)::timestamp at time zone 'Asia/Kolkata'
		and ${column} < (${r.to}::date + 1)::timestamp at time zone 'Asia/Kolkata'`;

const paidIn = (storeId: string, mode: Mode, r: Range) =>
	sql`o.store_id = ${storeId} and (o.gateway_mode = ${mode} or o.source = 'manual') and o.paid_at is not null and ${within(sql`o.paid_at`, r)}`;

/** What a line brought in after refunded units. */
const keptPaise = sql`round(i.total_paise::numeric * (i.quantity - i.refunded_quantity) / i.quantity)`;

async function rows<T>(query: SQL): Promise<T[]> {
	return (await db.execute(query)).rows as T[];
}

/** Paid days only; the chart fills the gaps. */
export async function dailySales(storeId: string, mode: Mode, r: Range): Promise<DayTotal[]> {
	const found = await rows<{ day: string; orders: number; net: string }>(sql`
		select to_char(o.paid_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day,
			count(*)::int as orders,
			sum(o.total_paise - o.refunded_paise)::bigint as net
		from orders o
		where ${paidIn(storeId, mode, r)}
		group by 1 order by 1`);
	return found.map((d) => ({ day: d.day, orders: Number(d.orders), netPaise: Number(d.net) }));
}

/**
 * Totals for a period. A customer is an email address, so guests count too;
 * a manual order with no email counts by its phone number.
 */
export async function salesTotals(storeId: string, mode: Mode, r: Range) {
	const [t] = await rows<Record<string, string | number | null>>(sql`
		with period as (
			select o.id, coalesce(nullif(lower(o.email), ''), 'tel:' || (o.shipping_address->>'phone')) as email, o.total_paise, o.refunded_paise, o.discount_paise, o.paid_at
			from orders o where ${paidIn(storeId, mode, r)}
		), buyers as (
			select p.email, exists (
				select 1 from orders e
				where e.store_id = ${storeId} and (e.gateway_mode = ${mode} or e.source = 'manual') and e.paid_at is not null
					and coalesce(nullif(lower(e.email), ''), 'tel:' || (e.shipping_address->>'phone')) = p.email
					and e.paid_at < min(p.paid_at)
			) or count(*) > 1 as repeat
			from period p group by p.email
		)
		select
			(select count(*) from period)::int as orders,
			(select coalesce(sum(total_paise - refunded_paise), 0) from period)::bigint as net,
			(select coalesce(sum(refunded_paise), 0) from period)::bigint as refunded,
			(select coalesce(sum(discount_paise), 0) from period)::bigint as discount,
			(select count(*) from buyers)::int as customers,
			(select count(*) from buyers where repeat)::int as returning,
			(select coalesce(sum(i.quantity - i.refunded_quantity), 0)
				from order_items i join period p on p.id = i.order_id
				where i.store_id = ${storeId})::int as units`);
	const n = (k: string) => Number(t?.[k] ?? 0);
	return {
		orders: n('orders'),
		netPaise: n('net'),
		refundedPaise: n('refunded'),
		discountPaise: n('discount'),
		customers: n('customers'),
		returning: n('returning'),
		units: n('units')
	};
}
export type SalesTotals = Awaited<ReturnType<typeof salesTotals>>;

export async function productSales(storeId: string, mode: Mode, r: Range, limit: number) {
	const found = await rows<{
		product_id: string | null;
		name: string;
		units: number;
		sales: string;
		exists: boolean;
	}>(sql`
		select i.product_id, coalesce(max(p.name), max(i.name)) as name,
			sum(i.quantity - i.refunded_quantity)::int as units,
			sum(${keptPaise})::bigint as sales,
			bool_or(p.id is not null) as exists
		from order_items i
		join orders o on o.store_id = i.store_id and o.id = i.order_id
		left join products p on p.store_id = i.store_id and p.id = i.product_id
		where i.store_id = ${storeId} and ${paidIn(storeId, mode, r)}
		group by i.product_id, case when i.product_id is null then i.name end
		having sum(i.quantity - i.refunded_quantity) > 0
		order by sales desc, units desc, name
		limit ${limit}`);
	return found.map((p) => ({
		/** Null once the product is deleted: there is no page to link to. */
		productId: p.exists ? p.product_id : null,
		name: p.name,
		units: Number(p.units),
		salesPaise: Number(p.sales)
	}));
}

/** By the product's category today; deleted products and those without one are one group. */
export async function categorySales(storeId: string, mode: Mode, r: Range) {
	const found = await rows<{ name: string | null; units: number; sales: string }>(sql`
		select c.name, sum(i.quantity - i.refunded_quantity)::int as units,
			sum(${keptPaise})::bigint as sales
		from order_items i
		join orders o on o.store_id = i.store_id and o.id = i.order_id
		left join products p on p.store_id = i.store_id and p.id = i.product_id
		left join categories c on c.store_id = p.store_id and c.id = p.category_id
		where i.store_id = ${storeId} and ${paidIn(storeId, mode, r)}
		group by c.id, c.name
		having sum(i.quantity - i.refunded_quantity) > 0
		order by sales desc`);
	return found.map((c) => ({ name: c.name, units: Number(c.units), salesPaise: Number(c.sales) }));
}

/** Where orders are delivered, by GST state code. */
export async function stateSales(storeId: string, mode: Mode, r: Range) {
	const found = await rows<{ code: string; orders: number; net: string }>(sql`
		select o.place_of_supply as code, count(*)::int as orders,
			sum(o.total_paise - o.refunded_paise)::bigint as net
		from orders o where ${paidIn(storeId, mode, r)}
		group by 1 order by net desc, orders desc`);
	return found.map((s) => ({ code: s.code, orders: Number(s.orders), netPaise: Number(s.net) }));
}

/** Offers by what they brought in. Grouped by the offer, named as it was on the latest order. */
export async function offerSales(storeId: string, mode: Mode, r: Range, limit = 6) {
	const found = await rows<{
		label: string | null;
		code: string | null;
		orders: number;
		discount: string;
		net: string;
	}>(sql`
		select (array_agg(o.offer_label order by o.paid_at desc))[1] as label,
			(array_agg(o.offer_code order by o.paid_at desc))[1] as code,
			count(*)::int as orders,
			sum(o.discount_paise)::bigint as discount,
			sum(o.total_paise - o.refunded_paise)::bigint as net
		from orders o
		where ${paidIn(storeId, mode, r)} and o.offer_id is not null
		group by o.offer_id
		order by net desc, orders desc
		limit ${limit}`);
	return found.map((o) => ({
		label: o.label ?? o.code ?? 'Offer',
		code: o.code,
		orders: Number(o.orders),
		discountPaise: Number(o.discount),
		netPaise: Number(o.net)
	}));
}

/**
 * How many shoppers who reached payment went on to pay. Counted by email, as
 * one person who tries twice leaves two unpaid orders behind.
 */
export async function checkoutResult(storeId: string, mode: Mode, r: Range) {
	const [c] = await rows<{ started: number; paid: number }>(sql`
		select count(*)::int as started, count(*) filter (where paid)::int as paid
		from (
			select lower(o.email) as email, bool_or(o.paid_at is not null) as paid
			from orders o
			where o.store_id = ${storeId} and o.gateway_mode = ${mode} and o.source = 'online'
				and ${within(sql`o.created_at`, r)}
			group by 1
		) shoppers`);
	return { started: Number(c?.started ?? 0), paid: Number(c?.paid ?? 0) };
}
