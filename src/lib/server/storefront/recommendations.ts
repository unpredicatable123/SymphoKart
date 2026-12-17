/**
 * Product suggestions for shoppers (Phase 6), worked out from this store's own
 * paid orders. No shopper is tracked or profiled: it only counts which
 * products were in the same orders.
 */
import { sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { listStorefrontProducts, type ProductCard } from './catalog';

/** Two different orders at least, so one unusual basket does not become a suggestion. */
const MIN_ORDERS = 2;

/** Products on sale and in stock that were bought in the same orders as these, most often first. */
export async function boughtTogether(
	storeId: string,
	productIds: string[],
	limit = 4
): Promise<ProductCard[]> {
	if (!productIds.length) return [];
	const ids = sql.join(
		productIds.map((id) => sql`${id}::uuid`),
		sql`, `
	);
	// Only orders in the mode the store takes payments in now: test orders never shape a live store.
	const found = await db.execute(sql`
		select other.product_id as id
		from order_items mine
		join orders o on o.store_id = mine.store_id and o.id = mine.order_id
		join order_items other on other.store_id = mine.store_id and other.order_id = mine.order_id
		where mine.store_id = ${storeId} and mine.product_id in (${ids})
			and other.product_id is not null and other.product_id not in (${ids})
			and o.status = 'paid' and o.paid_at >= now() - interval '365 days'
			and (o.source = 'manual' or o.gateway_mode = (
				select g.mode from store_payment_gateways g
				where g.store_id = ${storeId} and g.provider = 'razorpay'
			))
		group by other.product_id
		having count(distinct o.id) >= ${MIN_ORDERS}
		order by count(distinct o.id) desc, max(o.paid_at) desc
		limit ${limit * 3}`);
	const ranked = (found.rows as { id: string }[]).map((r) => r.id);
	if (!ranked.length) return [];
	const { cards } = await listStorefrontProducts(storeId, {
		productIds: ranked,
		inStock: true,
		limit: ranked.length
	});
	return cards.slice(0, limit);
}

/**
 * For the cart page: what goes with what is in it, topped up with the store's
 * popular products. `together` says which it is, so the title stays honest.
 */
export async function cartSuggestions(storeId: string, inCart: string[], limit = 8) {
	const ids = [...new Set(inCart)];
	if (!ids.length) return { together: false, products: [] as ProductCard[] };
	const [together, popular] = await Promise.all([
		boughtTogether(storeId, ids, limit),
		listStorefrontProducts(storeId, {
			sort: 'popular',
			inStock: true,
			limit: limit + ids.length
		})
	]);
	const skip = new Set([...ids, ...together.map((p) => p.id)]);
	return {
		together: together.length > 0,
		products: [...together, ...popular.cards.filter((p) => !skip.has(p.id))].slice(0, limit)
	};
}
