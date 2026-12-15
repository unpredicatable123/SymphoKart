/**
 * Returns and exchanges (Phase 3). The customer asks from their order page
 * within the store's return window; the merchant approves (with send-back
 * instructions) or declines, marks the parcel received, then refunds it or
 * ships a replacement.
 *
 * Every query is scoped by the store id from locals.store.
 */
import { and, count, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	orderItems,
	orders,
	returnRequests,
	type RefundLine,
	type ReturnRequest
} from '$lib/server/db/schema-store';
import { audit } from '$lib/server/platform-ops/audit';
import { sendEmail } from '$lib/server/communication/email';
import { returnRequestedMerchantEmail } from '$lib/server/communication/templates';
import { getProfile } from '$lib/server/tenant/profile';
import { rootUrl, storeUrl } from '$lib/server/tenant/urls';
import {
	returnReasonLabel,
	returnableQuantities,
	returnWindow,
	RETURN_REASONS
} from '$lib/commerce/refund';
import type { ShipmentInput } from '$lib/commerce/couriers';
import { addOrderEvent } from './events';
import { notifyCustomer, storeOwnerEmails, type StoreRef } from './notify';
import { nextCounter } from './orders';
import { createRefund, type RefundResult } from './refunds';

const RETURN_NUMBER_BASE = 1000;
export const returnLabel = (n: number) => `R-${n}`;
const UUID = /^[0-9a-f-]{36}$/i;

export const OPEN_RETURN: ReturnRequest['status'][] = ['requested', 'approved', 'received'];

export async function listOrderReturns(storeId: string, orderId: string) {
	return db
		.select()
		.from(returnRequests)
		.where(and(eq(returnRequests.storeId, storeId), eq(returnRequests.orderId, orderId)))
		.orderBy(desc(returnRequests.createdAt));
}

/** What the customer may still return from this order, and until when. */
export async function returnEligibility(
	storeId: string,
	order: { id: string; status: string; fulfilment: string; deliveredAt: Date | null },
	items: { id: string; quantity: number; refundedQuantity: number }[],
	returns: { status: string; items: RefundLine[] }[]
) {
	const profile = await getProfile(storeId);
	const days = profile?.returnWindowDays ?? 0;
	const window = returnWindow(order.deliveredAt, days);
	const left = returnableQuantities(items, returns);
	const hasOpen = returns.some((r) => (OPEN_RETURN as string[]).includes(r.status));
	const anyLeft = [...left.values()].some((n) => n > 0);
	return {
		days,
		until: window.until,
		canRequest:
			order.status === 'paid' &&
			order.fulfilment === 'delivered' &&
			window.open &&
			!hasOpen &&
			anyLeft,
		hasOpen,
		returnable: Object.fromEntries(left)
	};
}

export type ReturnInput = {
	kind: 'return' | 'exchange';
	reason: string;
	note: string;
	lines: RefundLine[];
};

export function readReturnForm(
	form: FormData,
	itemIds: string[]
): { ok: true; value: ReturnInput } | { ok: false; error: string } {
	const kind = form.get('kind') === 'exchange' ? 'exchange' : 'return';
	const reason = String(form.get('reason') ?? '');
	if (!RETURN_REASONS.some((r) => r.value === reason))
		return { ok: false, error: 'Choose a reason.' };
	const note = String(form.get('note') ?? '')
		.trim()
		.slice(0, 1000);
	const lines: RefundLine[] = [];
	for (const id of itemIds) {
		const q = Number(form.get(`qty_${id}`) ?? 0);
		if (Number.isInteger(q) && q > 0) lines.push({ orderItemId: id, quantity: q });
	}
	if (!lines.length) return { ok: false, error: 'Choose at least one item.' };
	if (reason === 'other' && !note) return { ok: false, error: 'Tell the store what went wrong.' };
	return { ok: true, value: { kind, reason, note, lines } };
}

/** The customer asks for a return or exchange. */
export async function requestReturn(
	store: StoreRef,
	orderId: string,
	input: ReturnInput,
	customerUserId: string | null,
	current: URL
): Promise<{ ok: true } | { ok: false; error: string }> {
	const storeId = store.id;
	const [order] = await db
		.select()
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
		.limit(1);
	if (!order) return { ok: false, error: 'Order not found.' };
	const items = await db
		.select()
		.from(orderItems)
		.where(and(eq(orderItems.storeId, storeId), eq(orderItems.orderId, orderId)));
	const existing = await listOrderReturns(storeId, orderId);
	const e = await returnEligibility(storeId, order, items, existing);
	if (!e.canRequest)
		return {
			ok: false,
			error: e.hasOpen
				? 'You already have a request open for this order.'
				: 'This order can no longer be returned.'
		};
	for (const l of input.lines) {
		if ((e.returnable[l.orderItemId] ?? 0) < l.quantity)
			return { ok: false, error: 'You chose more units than can be returned.' };
	}

	const number = RETURN_NUMBER_BASE + (await nextCounter(storeId, 'return'));
	const [created] = await db
		.insert(returnRequests)
		.values({
			storeId,
			orderId,
			number,
			kind: input.kind,
			reason: input.reason,
			note: input.note,
			items: input.lines
		})
		.returning({ id: returnRequests.id });
	const label = returnLabel(number);
	await Promise.all([
		addOrderEvent(storeId, orderId, {
			type: 'return_requested',
			message: `${input.kind === 'exchange' ? 'Exchange' : 'Return'} ${label} requested: ${returnReasonLabel(input.reason)}`,
			actor: 'customer'
		}),
		audit({
			storeId,
			actorType: customerUserId ? 'customer' : 'system',
			actorId: customerUserId,
			action: 'return.requested',
			metadata: { orderId, returnId: created!.id }
		})
	]);

	try {
		const byId = new Map(items.map((i) => [i.id, i]));
		for (const to of await storeOwnerEmails(storeId)) {
			await sendEmail({
				...returnRequestedMerchantEmail({
					homeUrl: rootUrl(current),
					to,
					storeName: order.seller.storeName,
					orderNumber: order.number,
					returnLabel: label,
					kind: input.kind,
					customerName: order.shippingAddress.name,
					reason: returnReasonLabel(input.reason),
					items: input.lines.map((l) => {
						const i = byId.get(l.orderItemId);
						return {
							name: i ? `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''}` : 'Item',
							quantity: l.quantity
						};
					}),
					adminReturnUrl: storeUrl(current, store.slug, `/admin/returns/${created!.id}`)
				}),
				idempotencyKey: `merchant-return/${created!.id}/${to}`
			});
		}
	} catch (err) {
		console.error(
			`Return request email failed for order ${orderId}:`,
			err instanceof Error ? err.message : err
		);
	}
	return { ok: true };
}

// ---------------------------------------------------------------------------
// Merchant side
// ---------------------------------------------------------------------------

export async function getReturn(storeId: string, returnId: string) {
	if (!UUID.test(returnId)) return null;
	const [r] = await db
		.select()
		.from(returnRequests)
		.where(and(eq(returnRequests.storeId, storeId), eq(returnRequests.id, returnId)))
		.limit(1);
	return r ?? null;
}

/** Moves a return from one of `from` to `to`; true for the caller that did it. */
async function transition(
	storeId: string,
	returnId: string,
	from: ReturnRequest['status'][],
	set: Partial<typeof returnRequests.$inferInsert>
) {
	const done = await db
		.update(returnRequests)
		.set({ ...set, updatedAt: new Date() })
		.where(
			and(
				eq(returnRequests.storeId, storeId),
				eq(returnRequests.id, returnId),
				inArray(returnRequests.status, from)
			)
		)
		.returning();
	return done[0] ?? null;
}

const noun = (r: { kind: string }) => (r.kind === 'exchange' ? 'exchange' : 'return');

export async function approveReturn(
	store: StoreRef,
	actorId: string,
	returnId: string,
	merchantNote: string,
	current: URL
) {
	const r = await transition(store.id, returnId, ['requested'], {
		status: 'approved',
		merchantNote
	});
	if (!r) return false;
	const label = returnLabel(r.number);
	await Promise.all([
		addOrderEvent(store.id, r.orderId, {
			type: 'return_approved',
			message: `${label} approved`,
			actor: 'merchant'
		}),
		audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'return.approved',
			metadata: { returnId }
		})
	]);
	await notifyCustomer(store, r.orderId, current, `return-approved/${returnId}`, ({ number }) => ({
		subjectPart: `${noun(r)} approved`,
		heading: `Your ${noun(r)} was approved`,
		preheader: `Your ${noun(r)} request ${label} for order #${number} was approved.`,
		paragraphs: [
			`Your ${noun(r)} request ${label} for order #${number} has been approved.`,
			merchantNote
				? 'Here is how to send the items back:'
				: 'The store will contact you about sending the items back.'
		],
		merchantNote: merchantNote || undefined,
		tag: 'return_approved'
	}));
	return true;
}

export async function rejectReturn(
	store: StoreRef,
	actorId: string,
	returnId: string,
	merchantNote: string,
	current: URL
) {
	const r = await transition(store.id, returnId, ['requested', 'approved', 'received'], {
		status: 'rejected',
		merchantNote,
		resolvedAt: new Date()
	});
	if (!r) return false;
	const label = returnLabel(r.number);
	await Promise.all([
		addOrderEvent(store.id, r.orderId, {
			type: 'return_rejected',
			message: `${label} declined`,
			actor: 'merchant'
		}),
		audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'return.rejected',
			metadata: { returnId }
		})
	]);
	await notifyCustomer(store, r.orderId, current, `return-rejected/${returnId}`, ({ number }) => ({
		subjectPart: `${noun(r)} request`,
		heading: `About your ${noun(r)} request`,
		preheader: `An update on ${label} for order #${number}.`,
		paragraphs: [
			`The store could not accept your ${noun(r)} request ${label} for order #${number}.`,
			'Reply to this email if you have questions.'
		],
		merchantNote,
		tag: 'return_rejected'
	}));
	return true;
}

export async function markReturnReceived(
	store: StoreRef,
	actorId: string,
	returnId: string,
	current: URL
) {
	const r = await transition(store.id, returnId, ['approved'], { status: 'received' });
	if (!r) return false;
	const label = returnLabel(r.number);
	await Promise.all([
		addOrderEvent(store.id, r.orderId, {
			type: 'return_received',
			message: `Items for ${label} received by the store`,
			actor: 'merchant'
		}),
		audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'return.received',
			metadata: { returnId }
		})
	]);
	await notifyCustomer(store, r.orderId, current, `return-received/${returnId}`, ({ number }) => ({
		subjectPart: `${noun(r)} received`,
		heading: 'We have your parcel',
		preheader: `The store received the items for ${label}.`,
		paragraphs: [
			`The store has received the items you sent back for order #${number} (${label}).`,
			r.kind === 'exchange'
				? 'They will send your replacement soon.'
				: 'Your refund will follow shortly.'
		],
		tag: 'return_received'
	}));
	return true;
}

/** Refunds a return through Razorpay and completes it. */
export async function refundReturn(
	store: StoreRef,
	actorId: string,
	returnId: string,
	o: { amountPaise: number; restock: boolean },
	current: URL
): Promise<RefundResult> {
	const r = await getReturn(store.id, returnId);
	if (!r || r.kind !== 'return' || !['approved', 'received'].includes(r.status))
		return { ok: false, error: 'This return cannot be refunded now.' };
	const result = await createRefund(
		store,
		actorId,
		r.orderId,
		{
			amountPaise: o.amountPaise,
			reason: `Return ${returnLabel(r.number)}`,
			lines: r.items,
			restock: o.restock,
			returnId
		},
		current
	);
	if (result.ok) {
		await transition(store.id, returnId, ['approved', 'received'], {
			status: 'completed',
			refundId: result.refundId,
			resolvedAt: new Date()
		});
		await audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'return.completed',
			metadata: { returnId }
		});
	}
	return result;
}

/** Ships the replacement for an exchange and completes it. */
export async function shipReplacement(
	store: StoreRef,
	actorId: string,
	returnId: string,
	s: ShipmentInput,
	current: URL
) {
	const found = await getReturn(store.id, returnId);
	if (found?.kind !== 'exchange') return false;
	const r = await transition(store.id, returnId, ['approved', 'received'], {
		status: 'completed',
		replacementCourier: s.courier,
		replacementAwb: s.awb || null,
		replacementTrackingUrl: s.trackingUrl,
		resolvedAt: new Date()
	});
	if (!r) return false;
	const label = returnLabel(r.number);
	const shipment = [s.courier, s.awb ? `AWB ${s.awb}` : ''].filter(Boolean).join(', ');
	await Promise.all([
		addOrderEvent(store.id, r.orderId, {
			type: 'replacement_shipped',
			message: `Replacement for ${label} shipped with ${shipment}`,
			actor: 'merchant'
		}),
		audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId,
			action: 'return.completed',
			metadata: { returnId }
		})
	]);
	await notifyCustomer(store, r.orderId, current, `replacement/${returnId}`, ({ number }) => ({
		subjectPart: 'replacement shipped',
		heading: 'Your replacement is on its way',
		preheader: `The replacement for order #${number} has shipped.`,
		paragraphs: [`The replacement for your order #${number} (${label}) has been shipped.`],
		details: [
			{ label: 'Courier', value: s.courier },
			...(s.awb ? [{ label: 'Tracking number (AWB)', value: s.awb, mono: true }] : [])
		],
		action: s.trackingUrl ? { url: s.trackingUrl, label: 'Track your parcel' } : undefined,
		tag: 'replacement_shipped'
	}));
	return true;
}

// ---------------------------------------------------------------------------
// Returns list
// ---------------------------------------------------------------------------

export type ReturnTab = 'open' | 'closed' | 'all';

export async function listReturns(storeId: string, tab: ReturnTab) {
	const where: SQL[] = [eq(returnRequests.storeId, storeId)];
	if (tab === 'open') where.push(inArray(returnRequests.status, OPEN_RETURN));
	if (tab === 'closed') where.push(inArray(returnRequests.status, ['rejected', 'completed']));
	return db
		.select({
			id: returnRequests.id,
			number: returnRequests.number,
			kind: returnRequests.kind,
			reason: returnRequests.reason,
			status: returnRequests.status,
			items: returnRequests.items,
			createdAt: returnRequests.createdAt,
			orderId: orders.id,
			orderNumber: orders.number,
			customerName: sql<string>`${orders.shippingAddress}->>'name'`
		})
		.from(returnRequests)
		.innerJoin(
			orders,
			and(eq(orders.storeId, returnRequests.storeId), eq(orders.id, returnRequests.orderId))
		)
		.where(and(...where))
		.orderBy(desc(returnRequests.createdAt))
		.limit(200);
}

export async function openReturnCount(storeId: string) {
	const [row] = await db
		.select({ n: count() })
		.from(returnRequests)
		.where(and(eq(returnRequests.storeId, storeId), inArray(returnRequests.status, OPEN_RETURN)));
	return row?.n ?? 0;
}
