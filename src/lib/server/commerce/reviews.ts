/**
 * Product reviews (Phase 5). Only a buyer whose order was delivered can
 * review the products in it, one review per product per buyer email. Every
 * query is scoped by the store from the request (core rule 1); shoppers
 * never see a reviewer's email, only the short name chosen at writing time.
 */
import { and, count, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { customerUsers, orders, productReviews, products } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { reviewerName, summarise, type ReviewInput } from '$lib/commerce/review';

type OrderRow = typeof orders.$inferSelect;
type ItemRow = { productId: string | null; name: string };

export const REVIEWS_PAGE_SIZE = 10;
export const ADMIN_REVIEWS_PAGE_SIZE = 25;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const visible = (storeId: string) =>
	and(eq(productReviews.storeId, storeId), isNull(productReviews.hiddenAt));

// ---------------------------------------------------------------------------
// Shoppers: writing from the order page
// ---------------------------------------------------------------------------

/** A paid order counts as received once the merchant marks it delivered. */
export const canReviewOrder = (o: Pick<OrderRow, 'status' | 'fulfilment'>) =>
	o.status === 'paid' && o.fulfilment === 'delivered';

/**
 * The products in this order the buyer can review, each with their existing
 * review if they wrote one (from this order or another).
 */
export async function reviewablesForOrder(storeId: string, order: OrderRow, items: ItemRow[]) {
	if (!canReviewOrder(order)) return [];
	const ids = [...new Set(items.map((i) => i.productId).filter((id): id is string => !!id))];
	if (!ids.length) return [];
	const [live, mine] = await Promise.all([
		db
			.select({ id: products.id, slug: products.slug, name: products.name })
			.from(products)
			.where(and(eq(products.storeId, storeId), inArray(products.id, ids))),
		db
			.select({
				productId: productReviews.productId,
				rating: productReviews.rating,
				title: productReviews.title,
				body: productReviews.body,
				hidden: sql<boolean>`${productReviews.hiddenAt} is not null`,
				reply: productReviews.reply
			})
			.from(productReviews)
			.where(
				and(
					eq(productReviews.storeId, storeId),
					eq(productReviews.email, order.email.toLowerCase()),
					inArray(productReviews.productId, ids)
				)
			)
	]);
	const byId = new Map(live.map((p) => [p.id, p]));
	const reviews = new Map(mine.map((r) => [r.productId, r]));
	// Keep the order's item order; skip products that no longer exist.
	return ids.flatMap((id) => {
		const p = byId.get(id);
		return p
			? [{ productId: id, slug: p.slug, name: p.name, review: reviews.get(id) ?? null }]
			: [];
	});
}

/** Writes or updates the buyer's review. A hidden review stays hidden after an edit. */
export async function saveReview(
	storeId: string,
	order: OrderRow,
	items: ItemRow[],
	productId: string,
	input: ReviewInput
): Promise<{ ok: true; created: boolean } | { ok: false; error: string }> {
	if (!canReviewOrder(order))
		return { ok: false, error: 'You can review this order once it has been delivered.' };
	if (!UUID.test(productId) || !items.some((i) => i.productId === productId))
		return { ok: false, error: 'That product is not in this order.' };

	// The account's name if the order has one, otherwise the delivery name.
	let name = order.shippingAddress.name;
	if (order.customerUserId) {
		const [c] = await db
			.select({ name: customerUsers.name })
			.from(customerUsers)
			.where(and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, order.customerUserId)));
		if (c?.name) name = c.name;
	}

	const email = order.email.toLowerCase();
	const rows = await db
		.insert(productReviews)
		.values({
			storeId,
			productId,
			orderId: order.id,
			email,
			authorName: reviewerName(name),
			...input
		})
		.onConflictDoUpdate({
			target: [productReviews.storeId, productReviews.productId, productReviews.email],
			set: { ...input, updatedAt: new Date() }
		})
		.returning({ created: sql<boolean>`(xmax = 0)` });
	return { ok: true, created: !!rows[0]?.created };
}

// ---------------------------------------------------------------------------
// Shoppers: reading on the product page
// ---------------------------------------------------------------------------

export async function ratingSummary(storeId: string, productId: string) {
	const counts = await db
		.select({ rating: productReviews.rating, n: count() })
		.from(productReviews)
		.where(and(visible(storeId), eq(productReviews.productId, productId)))
		.groupBy(productReviews.rating);
	return summarise(counts);
}

export async function listProductReviews(storeId: string, productId: string, page = 1) {
	const p = Math.min(500, Math.max(1, page));
	return db
		.select({
			id: productReviews.id,
			authorName: productReviews.authorName,
			rating: productReviews.rating,
			title: productReviews.title,
			body: productReviews.body,
			reply: productReviews.reply,
			createdAt: productReviews.createdAt,
			edited: sql<boolean>`${productReviews.updatedAt} > ${productReviews.createdAt} + interval '1 minute'`
		})
		.from(productReviews)
		.where(and(visible(storeId), eq(productReviews.productId, productId)))
		.orderBy(desc(productReviews.createdAt), desc(productReviews.id))
		.limit(REVIEWS_PAGE_SIZE)
		.offset((p - 1) * REVIEWS_PAGE_SIZE);
}

// ---------------------------------------------------------------------------
// Merchant: moderation
// ---------------------------------------------------------------------------

export type ReviewFilter = {
	show: 'all' | 'visible' | 'hidden';
	rating: number | null;
	page: number;
};

export function readReviewFilter(params: URLSearchParams): ReviewFilter {
	const show = params.get('show');
	const rating = Number(params.get('rating'));
	return {
		show: show === 'visible' || show === 'hidden' ? show : 'all',
		rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
		page: Math.min(1000, Math.max(1, Math.floor(Number(params.get('page'))) || 1))
	};
}

export async function listStoreReviews(storeId: string, f: ReviewFilter) {
	const where: (SQL | undefined)[] = [eq(productReviews.storeId, storeId)];
	if (f.show === 'visible') where.push(isNull(productReviews.hiddenAt));
	if (f.show === 'hidden') where.push(isNotNull(productReviews.hiddenAt));
	if (f.rating) where.push(eq(productReviews.rating, f.rating));

	const [rows, [total], counts, [hidden]] = await Promise.all([
		db
			.select({
				id: productReviews.id,
				productId: productReviews.productId,
				productName: products.name,
				productSlug: products.slug,
				orderId: productReviews.orderId,
				orderNumber: orders.number,
				email: productReviews.email,
				authorName: productReviews.authorName,
				rating: productReviews.rating,
				title: productReviews.title,
				body: productReviews.body,
				hiddenAt: productReviews.hiddenAt,
				hiddenReason: productReviews.hiddenReason,
				reply: productReviews.reply,
				repliedAt: productReviews.repliedAt,
				createdAt: productReviews.createdAt
			})
			.from(productReviews)
			.innerJoin(
				products,
				and(eq(products.storeId, productReviews.storeId), eq(products.id, productReviews.productId))
			)
			.innerJoin(
				orders,
				and(eq(orders.storeId, productReviews.storeId), eq(orders.id, productReviews.orderId))
			)
			.where(and(...where))
			.orderBy(desc(productReviews.createdAt), desc(productReviews.id))
			.limit(ADMIN_REVIEWS_PAGE_SIZE)
			.offset((f.page - 1) * ADMIN_REVIEWS_PAGE_SIZE),
		db
			.select({ n: count() })
			.from(productReviews)
			.where(and(...where)),
		db
			.select({ rating: productReviews.rating, n: count() })
			.from(productReviews)
			.where(visible(storeId))
			.groupBy(productReviews.rating),
		db
			.select({ n: count() })
			.from(productReviews)
			.where(and(eq(productReviews.storeId, storeId), isNotNull(productReviews.hiddenAt)))
	]);
	return {
		reviews: rows,
		total: total?.n ?? 0,
		summary: summarise(counts),
		hidden: hidden?.n ?? 0,
		pageSize: ADMIN_REVIEWS_PAGE_SIZE
	};
}

const one = (storeId: string, id: string) =>
	and(eq(productReviews.storeId, storeId), eq(productReviews.id, id));

async function moderate(
	storeId: string,
	actorId: string,
	id: string,
	set: Partial<typeof productReviews.$inferInsert>,
	action: string,
	metadata: Record<string, unknown> = {}
) {
	if (!UUID.test(id)) return false;
	// Only this store's review: checked first, so a wrong id never leaves an audit row.
	const [found] = await db
		.select({ id: productReviews.id })
		.from(productReviews)
		.where(one(storeId, id));
	if (!found) return false;
	await db.batch([
		db.update(productReviews).set(set).where(one(storeId, id)),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action,
			metadata: { reviewId: id, ...metadata }
		})
	]);
	return true;
}

export async function hideReview(storeId: string, actorId: string, id: string, reason: string) {
	// Only reviews that are visible now, so a repeat click does not log twice.
	if (!UUID.test(id)) return false;
	const [r] = await db
		.select({ hidden: productReviews.hiddenAt })
		.from(productReviews)
		.where(one(storeId, id));
	if (!r) return false;
	if (r.hidden) return true;
	return moderate(
		storeId,
		actorId,
		id,
		{ hiddenAt: new Date(), hiddenReason: reason || null },
		'review.hidden',
		reason ? { reason } : {}
	);
}

export async function showReview(storeId: string, actorId: string, id: string) {
	return moderate(storeId, actorId, id, { hiddenAt: null, hiddenReason: null }, 'review.shown');
}

export async function replyToReview(storeId: string, actorId: string, id: string, reply: string) {
	return moderate(
		storeId,
		actorId,
		id,
		reply ? { reply, repliedAt: new Date() } : { reply: null, repliedAt: null },
		reply ? 'review.replied' : 'review.reply_removed'
	);
}
