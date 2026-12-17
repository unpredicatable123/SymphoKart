/**
 * Numbers for the merchant home page (Phase 3). Sales count paid orders
 * minus refunds, in one gateway mode at a time, so test payments never mix
 * with real money. Days are Indian Standard Time.
 */
import { and, asc, eq, inArray, lte, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { productVariants, products } from '$lib/server/db/schema-store';

export const DASHBOARD_DAYS = 30;
const LOW_STOCK = 5;

/** One row per IST day for the last 30 days, oldest first, zero-filled. */
export async function salesByDay(storeId: string, mode: 'test' | 'live') {
	const result = await db.execute(sql`
		with days as (
			select generate_series(
				(now() at time zone 'Asia/Kolkata')::date - ${DASHBOARD_DAYS - 1}::int,
				(now() at time zone 'Asia/Kolkata')::date,
				interval '1 day'
			)::date as day
		), paid as (
			select (paid_at at time zone 'Asia/Kolkata')::date as day,
				count(*)::int as orders,
				sum(total_paise - refunded_paise)::bigint as net
			from orders
			where store_id = ${storeId} and paid_at is not null and (gateway_mode = ${mode} or source = 'manual')
				and paid_at >= now() - interval '${sql.raw(String(DASHBOARD_DAYS + 1))} days'
			group by 1
		)
		select to_char(days.day, 'YYYY-MM-DD') as day,
			coalesce(paid.orders, 0) as orders,
			coalesce(paid.net, 0) as net
		from days left join paid on paid.day = days.day
		order by days.day`);
	return (result.rows as { day: string; orders: number; net: string | number }[]).map((r) => ({
		day: r.day,
		orders: Number(r.orders),
		netPaise: Number(r.net)
	}));
}

/** Best sellers by units over the last 30 days. */
export async function topProducts(storeId: string, mode: 'test' | 'live', limit = 5) {
	const result = await db.execute(sql`
		select i.product_id, max(i.name) as name,
			sum(i.quantity - i.refunded_quantity)::int as units,
			sum(i.total_paise)::bigint as gross
		from order_items i
		join orders o on o.store_id = i.store_id and o.id = i.order_id
		where i.store_id = ${storeId} and o.paid_at is not null and (o.gateway_mode = ${mode} or o.source = 'manual')
			and o.paid_at >= now() - interval '${sql.raw(String(DASHBOARD_DAYS))} days'
		group by i.product_id
		having sum(i.quantity - i.refunded_quantity) > 0
		order by units desc, gross desc
		limit ${limit}`);
	return (
		result.rows as { product_id: string | null; name: string; units: number; gross: string }[]
	).map((r) => ({
		productId: r.product_id,
		name: r.name,
		units: Number(r.units),
		grossPaise: Number(r.gross)
	}));
}

/** Active products' variants that are running out, lowest first. */
export async function lowStockVariants(storeId: string, limit = 6) {
	return db
		.select({
			productId: products.id,
			name: products.name,
			sku: productVariants.sku,
			optionValues: productVariants.optionValues,
			stock: productVariants.stock
		})
		.from(productVariants)
		.innerJoin(
			products,
			and(eq(products.storeId, productVariants.storeId), eq(products.id, productVariants.productId))
		)
		.where(
			and(
				eq(productVariants.storeId, storeId),
				eq(productVariants.trackInventory, true),
				lte(productVariants.stock, LOW_STOCK),
				inArray(products.status, ['active'])
			)
		)
		.orderBy(asc(productVariants.stock), asc(products.name))
		.limit(limit);
}
