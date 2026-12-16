/**
 * Manual shipping (Phase 3): the merchant packs an order, ships it with any
 * courier (name, AWB, tracking link), then marks it delivered. Each step
 * moves forward only from the step before, so a double click or two staff
 * members acting at once change an order only once.
 *
 * Every query is scoped by the store id from locals.store.
 */
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { orderItems, orders, refunds } from '$lib/server/db/schema-store';
import { audit } from '$lib/server/platform-ops/audit';
import { getProfile } from '$lib/server/tenant/profile';
import { formatDate } from '$lib/format';
import type { ShipmentInput } from '$lib/commerce/couriers';
import { addOrderEvent } from './events';
import { notifyCustomer, type StoreRef } from './notify';
import { rewardReferral } from '$lib/server/offers/referral';

const shipmentText = (s: ShipmentInput) =>
	[s.courier, s.awb ? `AWB ${s.awb}` : ''].filter(Boolean).join(', ');

/** A whole-order cancellation waiting for Razorpay blocks shipping. */
const noPendingCancellation = sql`not exists (
	select 1 from ${refunds} r
	where r.store_id = "orders"."store_id" and r.order_id = "orders"."id"
		and r.cancels_order and r.status = 'pending' and r.razorpay_refund_id is null
)`;

export async function markPacked(storeId: string, actorId: string, orderId: string) {
	const done = await db
		.update(orders)
		.set({ fulfilment: 'packed', packedAt: new Date(), updatedAt: new Date() })
		.where(
			and(
				eq(orders.storeId, storeId),
				eq(orders.id, orderId),
				eq(orders.status, 'paid'),
				eq(orders.fulfilment, 'unfulfilled')
			)
		)
		.returning({ id: orders.id });
	if (!done.length) return false;
	await Promise.all([
		addOrderEvent(storeId, orderId, { type: 'packed', actor: 'merchant' }),
		audit({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'order.packed',
			metadata: { orderId }
		})
	]);
	return true;
}

export async function markShipped(
	store: StoreRef,
	actorId: string,
	orderId: string,
	s: ShipmentInput,
	current: URL
) {
	const now = new Date();
	const done = await db
		.update(orders)
		.set({
			fulfilment: 'shipped',
			packedAt: sql`coalesce(${orders.packedAt}, now())`,
			shippedAt: now,
			courier: s.courier,
			awb: s.awb || null,
			trackingUrl: s.trackingUrl,
			updatedAt: now
		})
		.where(
			and(
				eq(orders.storeId, store.id),
				eq(orders.id, orderId),
				eq(orders.status, 'paid'),
				inArray(orders.fulfilment, ['unfulfilled', 'packed']),
				noPendingCancellation
			)
		)
		.returning({ id: orders.id });
	if (!done.length) return false;
	await Promise.all([
		addOrderEvent(store.id, orderId, {
			type: 'shipped',
			message: `Shipped with ${shipmentText(s)}`,
			actor: 'merchant'
		}),
		audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'order.shipped',
			metadata: { orderId, courier: s.courier }
		})
	]);
	await notifyCustomer(store, orderId, current, `order-shipped/${orderId}`, ({ number }) => ({
		subjectPart: 'has shipped',
		heading: 'Your order is on its way',
		preheader: `Order #${number} has shipped with ${s.courier}.`,
		paragraphs: [`Good news: your order #${number} has been shipped.`],
		details: [
			{ label: 'Courier', value: s.courier },
			...(s.awb ? [{ label: 'Tracking number (AWB)', value: s.awb, mono: true }] : [])
		],
		action: s.trackingUrl ? { url: s.trackingUrl, label: 'Track your parcel' } : undefined,
		tag: 'order_shipped'
	}));
	return true;
}

/** Corrects courier details after shipping. No email: the customer sees it on their order page. */
export async function updateTracking(
	storeId: string,
	actorId: string,
	orderId: string,
	s: ShipmentInput
) {
	const done = await db
		.update(orders)
		.set({
			courier: s.courier,
			awb: s.awb || null,
			trackingUrl: s.trackingUrl,
			updatedAt: new Date()
		})
		.where(
			and(eq(orders.storeId, storeId), eq(orders.id, orderId), eq(orders.fulfilment, 'shipped'))
		)
		.returning({ id: orders.id });
	if (!done.length) return false;
	await Promise.all([
		addOrderEvent(storeId, orderId, {
			type: 'tracking_updated',
			message: `Tracking details changed to ${shipmentText(s)}`,
			actor: 'merchant'
		}),
		audit({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'order.tracking_updated',
			metadata: { orderId }
		})
	]);
	return true;
}

export async function markDelivered(
	store: StoreRef,
	actorId: string,
	orderId: string,
	current: URL
) {
	const now = new Date();
	const done = await db
		.update(orders)
		.set({ fulfilment: 'delivered', deliveredAt: now, updatedAt: now })
		.where(
			and(eq(orders.storeId, store.id), eq(orders.id, orderId), eq(orders.fulfilment, 'shipped'))
		)
		.returning({ id: orders.id });
	if (!done.length) return false;
	await Promise.all([
		addOrderEvent(store.id, orderId, { type: 'delivered', actor: 'merchant' }),
		audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'order.delivered',
			metadata: { orderId }
		})
	]);
	const profile = await getProfile(store.id);
	const days = profile?.returnWindowDays ?? 0;
	const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
	await notifyCustomer(store, orderId, current, `order-delivered/${orderId}`, ({ number }) => ({
		subjectPart: 'was delivered',
		heading: 'Your order was delivered',
		preheader: `Order #${number} has been delivered.`,
		paragraphs: [
			`Your order #${number} has been delivered. We hope you enjoy it.`,
			days > 0
				? `If something is not right, you can ask for a return or exchange from your order page until ${formatDate(until)}.`
				: 'If something is not right, reply to this email.'
		],
		tag: 'order_delivered'
	}));
	await rewardReferral(store, orderId, current);
	return true;
}

// ---------------------------------------------------------------------------
// Shipping queue
// ---------------------------------------------------------------------------

export type ShippingTab = 'pack' | 'ship' | 'transit';

const TAB_STATE = { pack: 'unfulfilled', ship: 'packed', transit: 'shipped' } as const;

export async function shippingCounts(storeId: string) {
	const rows = await db
		.select({ fulfilment: orders.fulfilment, n: count() })
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.status, 'paid')))
		.groupBy(orders.fulfilment);
	const n = (f: string) => rows.find((r) => r.fulfilment === f)?.n ?? 0;
	return { pack: n('unfulfilled'), ship: n('packed'), transit: n('shipped') };
}

export async function listShippingQueue(storeId: string, tab: ShippingTab) {
	return (
		db
			.select({
				id: orders.id,
				number: orders.number,
				customerName: sql<string>`${orders.shippingAddress}->>'name'`,
				city: sql<string>`${orders.shippingAddress}->>'city'`,
				stateCode: sql<string>`${orders.shippingAddress}->>'stateCode'`,
				pincode: sql<string>`${orders.shippingAddress}->>'pincode'`,
				totalPaise: orders.totalPaise,
				gatewayMode: orders.gatewayMode,
				paidAt: orders.paidAt,
				packedAt: orders.packedAt,
				shippedAt: orders.shippedAt,
				courier: orders.courier,
				awb: orders.awb,
				trackingUrl: orders.trackingUrl,
				units:
					sql<number>`(select coalesce(sum(quantity), 0) from ${orderItems} oi where oi.store_id = "orders"."store_id" and oi.order_id = "orders"."id")`.mapWith(
						Number
					)
			})
			.from(orders)
			.where(
				and(
					eq(orders.storeId, storeId),
					eq(orders.status, 'paid'),
					eq(orders.fulfilment, TAB_STATE[tab])
				)
			)
			// Oldest first: the order waiting longest goes out first.
			.orderBy(tab === 'transit' ? desc(orders.shippedAt) : orders.paidAt)
			.limit(200)
	);
}
