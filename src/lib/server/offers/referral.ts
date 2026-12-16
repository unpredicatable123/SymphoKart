/**
 * Refer a friend (Phase 5). Each customer has an invite code; a friend's
 * first order with it gets an amount off, and when that order is delivered
 * the customer gets a coupon by email. Both are rows in `offers`, so the
 * cart, GST, invoices and usage limits treat them like any other code.
 *
 * Every query is scoped by the store id from locals.store (core rule 1).
 */
import { and, desc, eq, sql } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import {
	customerUsers,
	offers,
	orders,
	referrals,
	referralSettings
} from '$lib/server/db/schema-store';
import { stores } from '$lib/server/db/schema';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { sendEmail } from '$lib/server/communication/email';
import { referralRewardEmail } from '$lib/server/communication/templates';
import { getProfile } from '$lib/server/tenant/profile';
import { storeUrl } from '$lib/server/tenant/urls';
import { normaliseCode } from '$lib/commerce/offers';
import {
	inviteCode,
	phoneKey,
	randomCode,
	REFERRAL_DEFAULTS,
	type ReferralForm,
	type ReferralTerms
} from '$lib/commerce/referral';
import { formatRupees } from '$lib/format';

const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

const FRIEND_OFFER = 'Friend’s invite';
const REWARD_OFFER = 'Referral reward';

async function settingsRow(storeId: string) {
	const [row] = await db
		.select()
		.from(referralSettings)
		.where(eq(referralSettings.storeId, storeId))
		.limit(1);
	return row ?? null;
}

/** The terms shoppers see, or null when the store has referral switched off. */
export async function referralTerms(storeId: string): Promise<ReferralTerms | null> {
	const row = await settingsRow(storeId);
	if (!row?.enabled) return null;
	const { friendPaise, rewardPaise, minSubtotalPaise, rewardDays } = row;
	return { friendPaise, rewardPaise, minSubtotalPaise, rewardDays };
}

// ---------------------------------------------------------------------------
// Merchant
// ---------------------------------------------------------------------------

export async function getReferralSettings(storeId: string): Promise<ReferralForm> {
	const row = await settingsRow(storeId);
	if (!row) return REFERRAL_DEFAULTS;
	const { enabled, friendPaise, rewardPaise, minSubtotalPaise, rewardDays } = row;
	return { enabled, friendPaise, rewardPaise, minSubtotalPaise, rewardDays };
}

/**
 * Saves the programme and brings every invite code into line with it.
 * Coupons customers have already earned keep the amount they were promised.
 */
export async function saveReferralSettings(storeId: string, actorId: string, v: ReferralForm) {
	const now = new Date();
	await db.batch([
		db
			.insert(referralSettings)
			.values({ storeId, ...v })
			.onConflictDoUpdate({ target: referralSettings.storeId, set: { ...v, updatedAt: now } }),
		db
			.update(offers)
			.set({
				active: v.enabled,
				amountPaise: v.friendPaise,
				minSubtotalPaise: v.minSubtotalPaise,
				updatedAt: now
			})
			.where(and(eq(offers.storeId, storeId), eq(offers.source, 'referral_friend'))),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'referral.updated',
			metadata: { ...v }
		})
	]);
}

/** What the programme has done so far, for the merchant. Paid orders only. */
export async function referralStats(storeId: string) {
	const bySource = (source: 'referral_friend' | 'referral_reward') =>
		db
			.select({
				orders: sql<number>`count(*)`.mapWith(Number),
				salesPaise: sql<number>`coalesce(sum(${orders.totalPaise}), 0)`.mapWith(Number),
				discountPaise: sql<number>`coalesce(sum(${orders.discountPaise}), 0)`.mapWith(Number)
			})
			.from(orders)
			.innerJoin(offers, and(eq(offers.storeId, orders.storeId), eq(offers.id, orders.offerId)))
			.where(
				and(eq(orders.storeId, storeId), eq(orders.status, 'paid'), eq(offers.source, source))
			);
	const [[friends], [rewards], [earned], recent] = await Promise.all([
		bySource('referral_friend'),
		bySource('referral_reward'),
		db
			.select({ n: sql<number>`count(*)`.mapWith(Number) })
			.from(offers)
			.where(and(eq(offers.storeId, storeId), eq(offers.source, 'referral_reward'))),
		db
			.select({
				orderId: orders.id,
				number: orders.number,
				paidAt: orders.paidAt,
				totalPaise: orders.totalPaise,
				fulfilment: orders.fulfilment,
				friendName: sql<string>`${orders.shippingAddress}->>'name'`,
				referrerId: customerUsers.id,
				referrerName: customerUsers.name,
				settled: sql<boolean>`${referrals.orderId} is not null`,
				rewarded: sql<boolean>`${referrals.rewardOfferId} is not null`
			})
			.from(orders)
			.innerJoin(
				offers,
				and(
					eq(offers.storeId, orders.storeId),
					eq(offers.id, orders.offerId),
					eq(offers.source, 'referral_friend')
				)
			)
			.innerJoin(
				customerUsers,
				and(eq(customerUsers.storeId, offers.storeId), eq(customerUsers.id, offers.customerUserId))
			)
			.leftJoin(
				referrals,
				and(eq(referrals.storeId, orders.storeId), eq(referrals.orderId, orders.id))
			)
			.where(and(eq(orders.storeId, storeId), eq(orders.status, 'paid')))
			.orderBy(desc(orders.paidAt))
			.limit(50)
	]);
	return {
		friendOrders: friends!.orders,
		friendSalesPaise: friends!.salesPaise,
		discountPaise: friends!.discountPaise + rewards!.discountPaise,
		rewardsEarned: earned!.n,
		rewardsUsed: rewards!.orders,
		recent
	};
}

// ---------------------------------------------------------------------------
// Customer
// ---------------------------------------------------------------------------

/** The customer's own invite code, made the first time they open the page. */
export async function ensureInviteCode(
	storeId: string,
	customer: { id: string; name: string },
	terms: ReferralTerms
): Promise<string> {
	const mine = and(
		eq(offers.storeId, storeId),
		eq(offers.source, 'referral_friend'),
		eq(offers.customerUserId, customer.id)
	);
	for (let attempt = 0; attempt < 5; attempt++) {
		const [row] = await db.select({ code: offers.code }).from(offers).where(mine).limit(1);
		if (row?.code) return row.code;
		try {
			await db.insert(offers).values({
				storeId,
				name: FRIEND_OFFER,
				code: inviteCode(customer.name, bytes(5)),
				kind: 'amount',
				amountPaise: terms.friendPaise,
				minSubtotalPaise: terms.minSubtotalPaise,
				perCustomerLimit: 1,
				firstOrderOnly: true,
				source: 'referral_friend',
				customerUserId: customer.id
			});
		} catch (err) {
			// The code was taken, or another tab just made it: look again.
			if (
				!isUniqueViolation(err, 'offers_store_code_key') &&
				!isUniqueViolation(err, 'offers_referral_friend_key')
			)
				throw err;
		}
	}
	throw new Error('Could not create an invite code');
}

/** How the customer's invites are doing, and the coupons they have earned. */
export async function customerReferrals(storeId: string, customerId: string) {
	const [friendOrders, rewards] = await Promise.all([
		db
			.select({
				// A first name is all a friend's order should reveal.
				friend: sql<string>`split_part(trim(${orders.shippingAddress}->>'name'), ' ', 1)`,
				paidAt: orders.paidAt,
				settled: sql<boolean>`${referrals.orderId} is not null`,
				rewarded: sql<boolean>`${referrals.rewardOfferId} is not null`
			})
			.from(orders)
			.innerJoin(
				offers,
				and(
					eq(offers.storeId, orders.storeId),
					eq(offers.id, orders.offerId),
					eq(offers.source, 'referral_friend'),
					eq(offers.customerUserId, customerId)
				)
			)
			.leftJoin(
				referrals,
				and(eq(referrals.storeId, orders.storeId), eq(referrals.orderId, orders.id))
			)
			.where(and(eq(orders.storeId, storeId), eq(orders.status, 'paid')))
			.orderBy(desc(orders.paidAt))
			.limit(50),
		db
			.select({
				id: offers.id,
				code: offers.code,
				amountPaise: offers.amountPaise,
				minSubtotalPaise: offers.minSubtotalPaise,
				endsAt: offers.endsAt,
				used: sql<boolean>`exists (select 1 from ${orders} o where o.store_id = ${offers.storeId} and o.offer_id = ${offers.id} and o.status = 'paid')`
			})
			.from(offers)
			.where(
				and(
					eq(offers.storeId, storeId),
					eq(offers.source, 'referral_reward'),
					eq(offers.customerUserId, customerId)
				)
			)
			.orderBy(desc(offers.createdAt))
			.limit(50)
	]);
	const now = new Date();
	return {
		friendOrders,
		rewards: rewards.map((r) => ({
			id: r.id,
			code: r.code!,
			amountPaise: r.amountPaise!,
			minSubtotalPaise: r.minSubtotalPaise,
			endsAt: r.endsAt,
			status: r.used
				? ('used' as const)
				: r.endsAt && r.endsAt <= now
					? ('expired' as const)
					: ('ready' as const)
		}))
	};
}

// ---------------------------------------------------------------------------
// Friend
// ---------------------------------------------------------------------------

/** A live invite for this store: who it is from and what it gives. */
export async function findInvite(storeId: string, rawCode: string) {
	const [row] = await db
		.select({
			code: offers.code,
			amountPaise: offers.amountPaise,
			minSubtotalPaise: offers.minSubtotalPaise,
			customerUserId: offers.customerUserId,
			name: customerUsers.name
		})
		.from(offers)
		.innerJoin(
			customerUsers,
			and(eq(customerUsers.storeId, offers.storeId), eq(customerUsers.id, offers.customerUserId))
		)
		.where(
			and(
				eq(offers.storeId, storeId),
				eq(offers.source, 'referral_friend'),
				eq(offers.active, true),
				eq(offers.code, normaliseCode(rawCode))
			)
		)
		.limit(1);
	return row
		? {
				...row,
				code: row.code!,
				amountPaise: row.amountPaise!,
				name: row.name.trim().split(/\s+/)[0]!
			}
		: null;
}

/**
 * Called when an order is delivered. If it was placed with an invite code,
 * the customer who shared it gets their coupon, once per order. Orders that
 * go to the customer's own phone number earn nothing. A failure here never
 * undoes the delivery.
 */
export async function rewardReferral(
	store: { id: string; slug: string },
	orderId: string,
	current: URL
) {
	const storeId = store.id;
	try {
		const [order] = await db
			.select({
				phone: sql<string>`${orders.shippingAddress}->>'phone'`,
				friend: sql<string>`split_part(trim(${orders.shippingAddress}->>'name'), ' ', 1)`,
				referrerId: customerUsers.id,
				referrerName: customerUsers.name,
				referrerEmail: customerUsers.email,
				referrerPhone: customerUsers.phone
			})
			.from(orders)
			.innerJoin(
				offers,
				and(
					eq(offers.storeId, orders.storeId),
					eq(offers.id, orders.offerId),
					eq(offers.source, 'referral_friend')
				)
			)
			.innerJoin(
				customerUsers,
				and(eq(customerUsers.storeId, offers.storeId), eq(customerUsers.id, offers.customerUserId))
			)
			.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId), eq(orders.status, 'paid')))
			.limit(1);
		if (!order) return;

		const settings = await settingsRow(storeId);
		if (!settings) return;
		const ownPhones = await db
			.selectDistinct({ phone: sql<string>`${orders.shippingAddress}->>'phone'` })
			.from(orders)
			.where(
				and(
					eq(orders.storeId, storeId),
					eq(orders.customerUserId, order.referrerId),
					eq(orders.status, 'paid')
				)
			);
		const key = phoneKey(order.phone);
		const self = [order.referrerPhone, ...ownPhones.map((p) => p.phone)].some(
			(p) => !!key && phoneKey(p) === key
		);

		if (self) {
			await db
				.insert(referrals)
				.values({ storeId, orderId, referrerId: order.referrerId })
				.onConflictDoNothing();
			return;
		}

		const rewardId = crypto.randomUUID();
		const code = `THANKS-${randomCode(8, bytes(8))}`;
		const endsAt = new Date(Date.now() + settings.rewardDays * 24 * 60 * 60 * 1000);
		try {
			// One transaction: the primary key on the order stops a second reward.
			await db.batch([
				db.insert(referrals).values({
					storeId,
					orderId,
					referrerId: order.referrerId,
					rewardOfferId: rewardId
				}),
				db.insert(offers).values({
					id: rewardId,
					storeId,
					name: REWARD_OFFER,
					code,
					kind: 'amount',
					amountPaise: settings.rewardPaise,
					minSubtotalPaise: settings.minSubtotalPaise,
					endsAt,
					usageLimit: 1,
					perCustomerLimit: 1,
					source: 'referral_reward',
					customerUserId: order.referrerId
				})
			]);
		} catch (err) {
			if (isUniqueViolation(err)) return;
			throw err;
		}

		const [[named], profile] = await Promise.all([
			db.select({ name: stores.name }).from(stores).where(eq(stores.id, storeId)).limit(1),
			getProfile(storeId)
		]);
		await sendEmail({
			...referralRewardEmail({
				storeName: named!.name,
				storeUrl: storeUrl(current, store.slug),
				replyTo: profile?.supportEmail ?? null,
				to: order.referrerEmail,
				customerName: order.referrerName,
				friendName: order.friend,
				amount: formatRupees(settings.rewardPaise),
				minimum: formatRupees(settings.minSubtotalPaise),
				code,
				endsAt,
				accountUrl: storeUrl(current, store.slug, '/account/refer')
			}),
			idempotencyKey: `referral-reward/${orderId}`
		});
	} catch (err) {
		console.error(
			`[referral] Reward for order ${orderId} failed:`,
			err instanceof Error ? err.message : err
		);
	}
}
