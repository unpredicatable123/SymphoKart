/**
 * Offers and coupons on the server (Phase 5): which offers are live, whether
 * a code may be used, and the merchant's offer list. The pricing rules live
 * in $lib/commerce/offers. Every query is scoped by the store from the
 * request (core rule 1).
 *
 * Usage counts come from paid orders. Like stock, a use is not held while
 * the shopper pays, so two buyers can rarely take the last use at once.
 */
import { and, desc, eq, gt, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import { categories, customerUsers, offers, orders, products } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import {
	normaliseCode,
	priceWithOffers,
	type OfferForm,
	type OfferLine,
	type OfferRule,
	type Priced,
	type Shipping
} from '$lib/commerce/offers';
import type { TaxContext } from '$lib/commerce/tax';
import { formatDate } from '$lib/format';

type OfferRow = typeof offers.$inferSelect;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const toRule = (o: OfferRow): OfferRule => ({
	id: o.id,
	name: o.name,
	code: o.code,
	kind: o.kind,
	percentBp: o.percentBp,
	amountPaise: o.amountPaise,
	maxDiscountPaise: o.maxDiscountPaise,
	minSubtotalPaise: o.minSubtotalPaise,
	appliesTo: o.appliesTo,
	productIds: o.productIds,
	categoryIds: o.categoryIds
});

const live = (now: Date) =>
	and(
		eq(offers.active, true),
		or(isNull(offers.startsAt), lte(offers.startsAt, now)),
		or(isNull(offers.endsAt), gt(offers.endsAt, now))
	);

/** Paid orders that used each offer. Cancelled orders give their use back. */
async function usage(storeId: string, ids: string[]) {
	if (!ids.length) return new Map<string, number>();
	const rows = await db
		.select({ id: orders.offerId, n: sql<number>`count(*)`.mapWith(Number) })
		.from(orders)
		.where(
			and(eq(orders.storeId, storeId), inArray(orders.offerId, ids), eq(orders.status, 'paid'))
		)
		.groupBy(orders.offerId);
	return new Map(rows.map((r) => [r.id!, r.n]));
}

/** Why this buyer cannot use each offer (per-buyer limit, first order only, referral coupons). */
async function buyerProblems(storeId: string, list: OfferRow[], email: string | null) {
	const problems = new Map<string, string>();
	const relevant = list.filter((o) => o.firstOrderOnly || o.perCustomerLimit != null);
	if (!email || !relevant.length) return problems;
	// An invite code is for the customer's friends; an earned coupon is theirs alone.
	const personal = list.find((o) => o.customerUserId);
	if (personal) {
		const [owner] = await db
			.select({ email: customerUsers.email })
			.from(customerUsers)
			.where(
				and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, personal.customerUserId!))
			)
			.limit(1);
		const own = owner?.email.toLowerCase() === email.trim().toLowerCase();
		if (personal.source === 'referral_friend' && own)
			problems.set(personal.id, 'This is your own invite code. Share it with a friend.');
		if (personal.source === 'referral_reward' && !own)
			problems.set(personal.id, 'This coupon belongs to another customer.');
	}
	const rows = await db
		.select({ offerId: orders.offerId, n: sql<number>`count(*)`.mapWith(Number) })
		.from(orders)
		.where(
			and(
				eq(orders.storeId, storeId),
				eq(sql`lower(${orders.email})`, email.trim().toLowerCase()),
				eq(orders.status, 'paid')
			)
		)
		.groupBy(orders.offerId);
	const paidOrders = rows.reduce((s, r) => s + r.n, 0);
	const used = new Map(rows.filter((r) => r.offerId).map((r) => [r.offerId!, r.n]));
	for (const o of relevant) {
		if (problems.has(o.id)) continue;
		if (o.firstOrderOnly && paidOrders > 0)
			problems.set(o.id, 'This offer is only for your first order at this store.');
		else if (o.perCustomerLimit != null && (used.get(o.id) ?? 0) >= o.perCustomerLimit)
			problems.set(
				o.id,
				o.perCustomerLimit === 1
					? 'You have already used this offer.'
					: `You have already used this offer ${o.perCustomerLimit} times.`
			);
	}
	return problems;
}

/** Why a code cannot be used now, or null when it can (before buyer checks). */
function codeProblem(o: OfferRow | undefined, now: Date, used: number): string | null {
	if (!o) return 'This code is not valid.';
	if (!o.active) return 'This code is not active.';
	if (o.startsAt && o.startsAt > now) return `This code starts on ${formatDate(o.startsAt)}.`;
	if (o.endsAt && o.endsAt <= now) return 'This code has expired.';
	if (o.usageLimit != null && used >= o.usageLimit) return 'This code has been fully used.';
	return null;
}

export type PricedCart = Priced & { couponCode: string | null };

/**
 * Prices cart lines with the store's live offers and the shopper's code.
 * Without an email (before checkout), offers limited per buyer still show;
 * they are checked again when the order is placed.
 */
export async function priceCart(
	storeId: string,
	lines: OfferLine[],
	ctx: TaxContext,
	shipping: Shipping,
	couponCode: string | null,
	buyerEmail: string | null
): Promise<PricedCart> {
	const now = new Date();
	const code = couponCode ? normaliseCode(couponCode) : null;
	const rows = await db
		.select()
		.from(offers)
		.where(
			and(
				eq(offers.storeId, storeId),
				code
					? or(and(isNull(offers.code), live(now)), eq(offers.code, code))
					: and(isNull(offers.code), live(now))
			)
		);
	const used = await usage(
		storeId,
		rows.filter((o) => o.usageLimit != null).map((o) => o.id)
	);
	const problems = await buyerProblems(storeId, rows, buyerEmail);

	const automatic = rows
		.filter((o) => !o.code)
		.filter((o) => o.usageLimit == null || (used.get(o.id) ?? 0) < o.usageLimit)
		.filter((o) => !problems.has(o.id))
		.map(toRule);

	let entered: { rule: OfferRule | null; problem: string | null } | null = null;
	if (code) {
		const row = rows.find((o) => o.code === code);
		const problem =
			codeProblem(row, now, row ? (used.get(row.id) ?? 0) : 0) ??
			(row ? (problems.get(row.id) ?? null) : null);
		entered = problem || !row ? { rule: null, problem } : { rule: toRule(row), problem: null };
	}

	return { ...priceWithOffers(lines, ctx, shipping, automatic, entered), couponCode: code };
}

/** Live automatic offers, for a note in the cart ("Add ₹200 more for free delivery"). */
export async function liveAutomaticOffers(storeId: string) {
	const rows = await db
		.select()
		.from(offers)
		.where(and(eq(offers.storeId, storeId), isNull(offers.code), live(new Date())));
	return rows.map(toRule);
}

// ---------------------------------------------------------------------------
// Merchant
// ---------------------------------------------------------------------------

export type OfferStatus = 'live' | 'scheduled' | 'ended' | 'off' | 'used up';

export function offerStatus(o: OfferRow, used: number, now = new Date()): OfferStatus {
	if (!o.active) return 'off';
	if (o.endsAt && o.endsAt <= now) return 'ended';
	if (o.usageLimit != null && used >= o.usageLimit) return 'used up';
	if (o.startsAt && o.startsAt > now) return 'scheduled';
	return 'live';
}

export async function listOffers(storeId: string) {
	const rows = await db
		.select()
		.from(offers)
		.where(and(eq(offers.storeId, storeId), eq(offers.source, 'merchant')))
		.orderBy(desc(offers.active), desc(offers.createdAt));
	const counts = await usage(
		storeId,
		rows.map((r) => r.id)
	);
	const saved = rows.length
		? await db
				.select({
					id: orders.offerId,
					paise: sql<number>`coalesce(sum(${orders.discountPaise}), 0)`.mapWith(Number)
				})
				.from(orders)
				.where(
					and(
						eq(orders.storeId, storeId),
						inArray(
							orders.offerId,
							rows.map((r) => r.id)
						),
						eq(orders.status, 'paid')
					)
				)
				.groupBy(orders.offerId)
		: [];
	const discount = new Map(saved.map((s) => [s.id!, s.paise]));
	return rows.map((o) => {
		const used = counts.get(o.id) ?? 0;
		return {
			...o,
			used,
			discountGivenPaise: discount.get(o.id) ?? 0,
			status: offerStatus(o, used)
		};
	});
}

export async function getOffer(storeId: string, id: string) {
	if (!UUID.test(id)) return null;
	const [row] = await db
		.select()
		.from(offers)
		.where(and(eq(offers.storeId, storeId), eq(offers.id, id), eq(offers.source, 'merchant')));
	if (!row) return null;
	const used = (await usage(storeId, [id])).get(id) ?? 0;
	return { ...row, used, status: offerStatus(row, used) };
}

/** Products and categories the merchant can pick, all from this store. */
export async function offerPickables(storeId: string) {
	const [ps, cs] = await Promise.all([
		db
			.select({ id: products.id, name: products.name, status: products.status })
			.from(products)
			.where(and(eq(products.storeId, storeId), sql`${products.status} <> 'archived'`))
			.orderBy(products.name)
			.limit(1000),
		db
			.select({ id: categories.id, name: categories.name })
			.from(categories)
			.where(eq(categories.storeId, storeId))
			.orderBy(categories.name)
	]);
	return { products: ps, categories: cs };
}

/** Keeps only product and category ids that belong to this store. */
async function ownIds(storeId: string, v: OfferForm): Promise<OfferForm> {
	const [ps, cs] = await Promise.all([
		v.productIds.length
			? db
					.select({ id: products.id })
					.from(products)
					.where(and(eq(products.storeId, storeId), inArray(products.id, v.productIds)))
			: [],
		v.categoryIds.length
			? db
					.select({ id: categories.id })
					.from(categories)
					.where(and(eq(categories.storeId, storeId), inArray(categories.id, v.categoryIds)))
			: []
	]);
	const pSet = new Set(ps.map((p) => p.id));
	const cSet = new Set(cs.map((c) => c.id));
	return {
		...v,
		productIds: v.productIds.filter((id) => pSet.has(id)),
		categoryIds: v.categoryIds.filter((id) => cSet.has(id))
	};
}

type SaveResult = { ok: true; id: string } | { ok: false; field?: string; error: string };

export async function saveOffer(
	storeId: string,
	actorId: string,
	id: string | null,
	input: OfferForm
): Promise<SaveResult> {
	const v = await ownIds(storeId, input);
	if (v.appliesTo === 'products' && !v.productIds.length)
		return { ok: false, field: 'appliesTo', error: 'Choose at least one product.' };
	if (v.appliesTo === 'categories' && !v.categoryIds.length)
		return { ok: false, field: 'appliesTo', error: 'Choose at least one category.' };
	try {
		if (id) {
			if (!UUID.test(id)) return { ok: false, error: 'That offer was not found.' };
			const [found] = await db
				.select({ id: offers.id })
				.from(offers)
				.where(and(eq(offers.storeId, storeId), eq(offers.id, id), eq(offers.source, 'merchant')));
			if (!found) return { ok: false, error: 'That offer was not found.' };
			await db.batch([
				db
					.update(offers)
					.set({ ...v, updatedAt: new Date() })
					.where(and(eq(offers.storeId, storeId), eq(offers.id, id))),
				auditInsert({
					storeId,
					actorType: 'merchant',
					actorId,
					action: 'offer.updated',
					metadata: { offerId: id, name: v.name, code: v.code }
				})
			]);
			return { ok: true, id };
		}
		const newId = crypto.randomUUID();
		await db.batch([
			db.insert(offers).values({ id: newId, storeId, ...v }),
			auditInsert({
				storeId,
				actorType: 'merchant',
				actorId,
				action: 'offer.created',
				metadata: { offerId: newId, name: v.name, code: v.code }
			})
		]);
		return { ok: true, id: newId };
	} catch (err) {
		if (isUniqueViolation(err, 'offers_store_code_key'))
			return { ok: false, field: 'code', error: 'Another offer already uses this code.' };
		throw err;
	}
}

export async function setOfferActive(
	storeId: string,
	actorId: string,
	id: string,
	active: boolean
) {
	const found = await getOffer(storeId, id);
	if (!found) return false;
	await db.batch([
		db
			.update(offers)
			.set({ active, updatedAt: new Date() })
			.where(and(eq(offers.storeId, storeId), eq(offers.id, id))),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: active ? 'offer.enabled' : 'offer.disabled',
			metadata: { offerId: id, name: found.name }
		})
	]);
	return true;
}

/** Deletes an offer no paid order has used; a used one can only be switched off. */
export async function deleteOffer(
	storeId: string,
	actorId: string,
	id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
	const found = await getOffer(storeId, id);
	if (!found) return { ok: false, error: 'That offer was not found.' };
	const [anyOrder] = await db
		.select({ id: orders.id })
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.offerId, id)))
		.limit(1);
	if (anyOrder)
		return {
			ok: false,
			error: 'Orders have used this offer, so it is kept for your records. Switch it off instead.'
		};
	await db.batch([
		db.delete(offers).where(and(eq(offers.storeId, storeId), eq(offers.id, id))),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'offer.deleted',
			metadata: { offerId: id, name: found.name }
		})
	]);
	return { ok: true };
}
