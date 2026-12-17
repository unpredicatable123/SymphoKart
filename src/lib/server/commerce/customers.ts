/**
 * The merchant's customers (Phase 3): everyone with an account at this store
 * and every guest who has paid for an order, one row per email.
 *
 * A customer is addressed by a key that never carries an email in the URL:
 * a-{customer account id} or o-{id of their latest paid order}.
 */
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { customerUsers, orders } from '$lib/server/db/schema-store';

export const CUSTOMERS_PAGE_SIZE = 25;
const UUID = /^[0-9a-f-]{36}$/i;

const escapeLike = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

export async function listCustomers(storeId: string, f: { q?: string; page?: number } = {}) {
	const page = Math.max(1, f.page ?? 1);
	const search = f.q
		? sql`where c.email ilike ${escapeLike(f.q)} or c.name ilike ${escapeLike(f.q)} or coalesce(c.phone, '') ilike ${escapeLike(f.q)}`
		: sql``;
	// Paid orders grouped by email, joined to accounts by email. An account
	// with no orders still appears; a guest appears once they have paid. A
	// manual order with no email is grouped by its phone number.
	const result = await db.execute(sql`
		with buyers as (
			select coalesce(nullif(lower(email), ''), 'tel:' || (shipping_address->>'phone')) as key,
				count(*)::int as orders,
				coalesce(sum(total_paise - refunded_paise), 0)::bigint as spent,
				max(paid_at) as last_order_at,
				(array_agg(id order by paid_at desc))[1] as last_order_id,
				(array_agg(email order by paid_at desc))[1] as email,
				(array_agg(shipping_address->>'name' order by paid_at desc))[1] as name,
				(array_agg(shipping_address->>'phone' order by paid_at desc))[1] as phone,
				(array_agg(shipping_address->>'city' order by paid_at desc))[1] as city
			from orders
			where store_id = ${storeId} and paid_at is not null
			group by 1
		), c as (
			select
				case when a.id is not null then 'a-' || a.id else 'o-' || b.last_order_id end as key,
				coalesce(a.email, b.email) as email,
				coalesce(nullif(a.name, ''), b.name) as name,
				coalesce(a.phone, b.phone) as phone,
				b.city,
				a.id is not null as has_account,
				coalesce(b.orders, 0) as orders,
				coalesce(b.spent, 0) as spent,
				b.last_order_at,
				coalesce(b.last_order_at, a.created_at) as sort_at
			from buyers b
			full outer join (
				select * from customer_users where store_id = ${storeId}
			) a on lower(a.email) = b.key
		)
		select *, count(*) over ()::int as total from c
		${search}
		order by sort_at desc nulls last
		limit ${CUSTOMERS_PAGE_SIZE} offset ${(page - 1) * CUSTOMERS_PAGE_SIZE}`);
	const rows = result.rows as {
		key: string;
		email: string;
		name: string | null;
		phone: string | null;
		city: string | null;
		has_account: boolean;
		orders: number;
		spent: string | number;
		last_order_at: string | null;
		total: number;
	}[];
	return {
		rows: rows.map((r) => ({
			key: r.key,
			email: r.email,
			name: r.name ?? '',
			phone: r.phone,
			city: r.city,
			hasAccount: r.has_account,
			orders: r.orders,
			spentPaise: Number(r.spent),
			lastOrderAt: r.last_order_at ? new Date(r.last_order_at) : null
		})),
		total: rows[0]?.total ?? 0,
		page,
		pageSize: CUSTOMERS_PAGE_SIZE
	};
}

/** One customer and their orders, by the key from the list. */
export async function getCustomer(storeId: string, key: string) {
	const m = /^([ao])-(.+)$/.exec(key);
	if (!m || !UUID.test(m[2]!)) return null;

	let email: string;
	let phone: string | null = null;
	let account: typeof customerUsers.$inferSelect | null = null;
	if (m[1] === 'a') {
		const [a] = await db
			.select()
			.from(customerUsers)
			.where(and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, m[2]!)))
			.limit(1);
		if (!a) return null;
		account = a;
		email = a.email;
	} else {
		const [o] = await db
			.select({ email: orders.email, phone: sql<string>`${orders.shippingAddress}->>'phone'` })
			.from(orders)
			.where(and(eq(orders.storeId, storeId), eq(orders.id, m[2]!)))
			.limit(1);
		if (!o) return null;
		email = o.email;
		// No email (a manual order): the customer is their phone number.
		if (!email) phone = o.phone;
		const [a] = await db
			.select()
			.from(customerUsers)
			.where(
				and(
					eq(customerUsers.storeId, storeId),
					sql`lower(${customerUsers.email}) = lower(${email})`
				)
			)
			.limit(1);
		account = a ?? null;
	}

	const list = await db
		.select({
			id: orders.id,
			number: orders.number,
			status: orders.status,
			fulfilment: orders.fulfilment,
			totalPaise: orders.totalPaise,
			refundedPaise: orders.refundedPaise,
			gatewayMode: orders.gatewayMode,
			createdAt: orders.createdAt,
			paidAt: orders.paidAt,
			address: orders.shippingAddress
		})
		.from(orders)
		.where(
			and(
				eq(orders.storeId, storeId),
				or(
					phone
						? sql`${orders.email} = '' and ${orders.shippingAddress}->>'phone' = ${phone}`
						: sql`lower(${orders.email}) = lower(${email})`,
					account ? eq(orders.customerUserId, account.id) : undefined
				)
			)
		)
		.orderBy(desc(orders.createdAt))
		.limit(200);

	const paid = list.filter((o) => o.paidAt);
	const latest = list[0]?.address ?? null;
	return {
		email,
		name: account?.name || latest?.name || '',
		phone: account?.phone ?? latest?.phone ?? null,
		account: account ? { createdAt: account.createdAt, lastLoginAt: account.lastLoginAt } : null,
		address: latest,
		orders: list.map(({ address: _a, ...o }) => o),
		stats: {
			orders: paid.length,
			spentPaise: paid.reduce((s, o) => s + o.totalPaise - o.refundedPaise, 0),
			firstOrderAt: paid.at(-1)?.paidAt ?? null
		}
	};
}
