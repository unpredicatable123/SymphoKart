/**
 * Refunds and GST credit notes (Phase 3). The money goes back through the
 * merchant's own Razorpay account (core rule 4).
 *
 * How a refund stays safe without interactive transactions:
 * 1. Reserve: one statement adds the amount to orders.refunded_paise and the
 *    units to order_items.refunded_quantity, and inserts the refund row.
 *    Check constraints stop either going above what was paid or bought, so
 *    two refunds at once can never over-refund.
 * 2. Ask Razorpay, with our refund id in the notes.
 * 3. Accepted: one statement records Razorpay's id, puts stock back and
 *    cancels the order if asked, and only the first caller to do so wins.
 *    Refused: the reservation is released. No clear answer: the refund
 *    stays pending and is looked up again later (order page or webhook).
 */
import { and, asc, count, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { orderItems, orders, refunds, type RefundLine } from '$lib/server/db/schema-store';
import { audit } from '$lib/server/platform-ops/audit';
import {
	createRazorpayRefund,
	fetchRazorpayRefund,
	findRazorpayRefund,
	type RazorpayRefund
} from '$lib/server/payment/razorpay';
import { creditNoteNumber } from '$lib/commerce/refund';
import { financialYear } from '$lib/commerce/tax';
import { formatINR } from '$lib/format';
import { addOrderEvent } from './events';
import { notifyCustomer, type StoreRef } from './notify';
import { nextCounter } from './orders';

export type RefundRequest = {
	amountPaise: number;
	reason: string;
	lines: RefundLine[];
	restock: boolean;
	/** Cancel the whole order (only before it ships). */
	cancel?: boolean;
	returnId?: string | null;
};

export type RefundResult =
	| { ok: true; refundId: string; state: 'processed' | 'pending' | 'unconfirmed' }
	| { ok: false; error: string };

const UUID = /^[0-9a-f-]{36}$/i;

function isCheckViolation(err: unknown) {
	const text = err instanceof Error ? `${err.message} ${String(err.cause ?? '')}` : String(err);
	return /refunded_check|check constraint/i.test(text);
}

/** Reserve, ask Razorpay, then record the answer. */
export async function createRefund(
	store: StoreRef,
	actorId: string,
	orderId: string,
	req: RefundRequest,
	current: URL
): Promise<RefundResult> {
	const storeId = store.id;
	if (!Number.isInteger(req.amountPaise) || req.amountPaise < 100)
		return { ok: false, error: 'A refund must be at least ₹1.' };
	const lines = req.lines.filter((l) => l.quantity > 0);
	if (lines.some((l) => !UUID.test(l.orderItemId) || !Number.isInteger(l.quantity)))
		return { ok: false, error: 'Choose the items to refund again.' };

	const [order] = await db
		.select({
			status: orders.status,
			fulfilment: orders.fulfilment,
			totalPaise: orders.totalPaise,
			refundedPaise: orders.refundedPaise,
			paymentId: orders.razorpayPaymentId,
			source: orders.source
		})
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
		.limit(1);
	// A manual order was paid outside SymphoKart: the merchant gives the money back themselves.
	const byHand = order?.source === 'manual';
	if (!order || (!order.paymentId && !byHand))
		return { ok: false, error: 'This order has no payment to refund.' };
	if (
		req.cancel &&
		(order.status !== 'paid' || !['unfulfilled', 'packed'].includes(order.fulfilment))
	)
		return { ok: false, error: 'Only paid orders that have not shipped can be cancelled.' };
	if (req.amountPaise > order.totalPaise - order.refundedPaise)
		return {
			ok: false,
			error: `You can refund at most ${formatINR(order.totalPaise - order.refundedPaise)} on this order.`
		};

	const refundId = crypto.randomUUID();
	const reason = req.reason.trim().slice(0, 300);
	const values = lines.map((l) => sql`(${l.orderItemId}::uuid, ${l.quantity}::int)`);
	const itemsCte = values.length
		? sql`, items as (
				update order_items oi
				set refunded_quantity = oi.refunded_quantity + req.q
				from (values ${sql.join(values, sql`, `)}) as req(id, q), reserved
				where oi.store_id = ${storeId} and oi.order_id = reserved.id and oi.id = req.id
				returning oi.id
			)`
		: sql``;
	const cancelCond = req.cancel
		? sql`and o.status = 'paid' and o.fulfilment in ('unfulfilled', 'packed')`
		: sql``;

	let reservedRows: Record<string, unknown>[];
	try {
		const result = await db.execute(sql`
			with reserved as (
				update orders o
				set refunded_paise = o.refunded_paise + ${req.amountPaise}, updated_at = now()
				where o.store_id = ${storeId} and o.id = ${orderId}
					and o.paid_at is not null
					and (o.razorpay_payment_id is not null or o.source = 'manual')
					and o.refunded_paise + ${req.amountPaise} <= o.total_paise
					${cancelCond}
				returning o.id
			)${itemsCte}, ins as (
				insert into refunds (id, store_id, order_id, return_id, amount_paise, reason, items, restock,
					cancels_order, status, created_by_merchant_user_id)
				select ${refundId}::uuid, ${storeId}::uuid, reserved.id, ${req.returnId ?? null}::uuid,
					${req.amountPaise}, ${reason}, ${JSON.stringify(lines)}::jsonb, ${req.restock},
					${req.cancel ?? false}, 'pending', ${actorId}::uuid
				from reserved
				returning id
			)
			select (select count(*) from reserved)::int as reserved
				${values.length ? sql`, (select count(*) from items)::int as items` : sql``}`);
		reservedRows = result.rows;
	} catch (err) {
		if (isCheckViolation(err))
			return {
				ok: false,
				error: 'Some of those units were already refunded. Reload and try again.'
			};
		throw err;
	}
	const row = reservedRows[0] ?? {};
	if (!row.reserved)
		return { ok: false, error: 'The order changed meanwhile. Reload it and try again.' };
	if (values.length && row.items !== values.length) {
		// An item id that is not on this order: undo the reservation.
		await releaseRefund(storeId, refundId);
		return { ok: false, error: 'Choose the items to refund again.' };
	}

	if (byHand) {
		await audit({
			storeId,
			actorType: 'merchant',
			actorId,
			action: req.cancel ? 'order.cancelled_refunded' : 'order.refunded',
			metadata: { orderId, refundId, amountPaise: req.amountPaise, byHand: true }
		});
		await acceptRefund(store, refundId, { id: null, status: 'processed' }, current);
		return { ok: true, refundId, state: 'processed' };
	}

	const answer = await createRazorpayRefund(storeId, order.paymentId!, {
		amountPaise: req.amountPaise,
		refundId
	});
	if (!answer.ok && answer.rejected) {
		await releaseRefund(storeId, refundId);
		return { ok: false, error: `Razorpay did not refund it: ${answer.error}` };
	}
	if (!answer.ok || answer.refund.status !== 'failed') {
		await audit({
			storeId,
			actorType: 'merchant',
			actorId,
			action: req.cancel ? 'order.cancelled_refunded' : 'order.refunded',
			metadata: { orderId, refundId, amountPaise: req.amountPaise }
		});
	}
	if (!answer.ok) {
		await addOrderEvent(storeId, orderId, {
			type: 'refund_unconfirmed',
			message: `Refund of ${formatINR(req.amountPaise)} sent to Razorpay without a clear answer`,
			actor: 'merchant',
			visibleToCustomer: false
		});
		return { ok: true, refundId, state: 'unconfirmed' };
	}
	if (answer.refund.status === 'failed') {
		await releaseRefund(storeId, refundId);
		return { ok: false, error: 'Razorpay could not process this refund.' };
	}

	await acceptRefund(store, refundId, answer.refund, current);
	return { ok: true, refundId, state: answer.refund.status };
}

/**
 * Razorpay accepted the refund. Exactly once per refund: records its id,
 * puts stock back, cancels the order if asked, numbers the credit note and
 * tells the customer.
 */
async function acceptRefund(
	store: StoreRef,
	refundId: string,
	/** id null: a manual order, refunded by the merchant outside SymphoKart. */
	r: Pick<RazorpayRefund, 'status'> & { id: string | null },
	current: URL
) {
	const storeId = store.id;
	const processed = r.status === 'processed';
	const byHand = r.id === null;
	const result = await db.execute(sql`
		with ref as (
			update refunds
			set razorpay_refund_id = ${r.id},
				status = ${processed ? 'processed' : 'pending'}::refund_status,
				processed_at = ${processed ? sql`now()` : sql`null`},
				restocked_at = case when restock then now() end
			where store_id = ${storeId} and id = ${refundId}
				and razorpay_refund_id is null and status = 'pending'
			returning id, order_id, items, restock, cancels_order, amount_paise
		), stock as (
			update product_variants v
			set stock = v.stock + x.quantity, updated_at = now()
			from ref, jsonb_to_recordset(ref.items) as x("orderItemId" uuid, quantity int), order_items oi
			where ref.restock and oi.store_id = ${storeId} and oi.id = x."orderItemId"
				and v.store_id = ${storeId} and v.id = oi.variant_id and v.track_inventory
			returning v.id
		), cancel as (
			update orders o
			set status = 'cancelled', cancelled_at = now(), updated_at = now()
			from ref
			where ref.cancels_order and o.store_id = ${storeId} and o.id = ref.order_id and o.status = 'paid'
			returning o.id
		)
		select ref.order_id, ref.cancels_order, ref.amount_paise from ref`);
	const won = result.rows[0] as
		{ order_id: string; cancels_order: boolean; amount_paise: number } | undefined;
	if (!won) return;
	const orderId = won.order_id;
	const amount = formatINR(won.amount_paise);

	await assignCreditNote(storeId, refundId);
	await addOrderEvent(storeId, orderId, {
		type: won.cancels_order ? 'cancelled' : 'refund',
		message: won.cancels_order
			? `Order cancelled and ${amount} refunded`
			: byHand
				? `${amount} refunded by the store`
				: `${amount} refunded to the original payment method`,
		actor: 'merchant'
	});
	await notifyCustomer(store, orderId, current, `refund/${refundId}`, ({ number }) =>
		won.cancels_order
			? {
					subjectPart: 'was cancelled',
					heading: 'Your order was cancelled',
					preheader: `Order #${number} was cancelled and ${amount} refunded.`,
					paragraphs: [
						`Your order #${number} has been cancelled and a refund of ${amount} has been started.`,
						byHand
							? 'The store will return it to you the way you paid.'
							: 'It goes back to the card, UPI or bank account you paid with, usually within 5 to 7 working days.'
					],
					tag: 'order_cancelled'
				}
			: {
					subjectPart: `refund of ${amount}`,
					heading: `We have refunded ${amount}`,
					preheader: `A refund of ${amount} for order #${number} is on its way.`,
					paragraphs: [
						`A refund of ${amount} for your order #${number} has been started.`,
						byHand
							? 'The store will return it to you the way you paid.'
							: 'It goes back to the card, UPI or bank account you paid with, usually within 5 to 7 working days.'
					],
					tag: 'order_refunded'
				}
	);
}

/** GST-registered sellers issue a credit note against the invoice for every refund. */
async function assignCreditNote(storeId: string, refundId: string) {
	const [row] = await db
		.select({
			gstRegistered: orders.gstRegistered,
			invoiceNumber: orders.invoiceNumber,
			creditNote: refunds.creditNoteNumber
		})
		.from(refunds)
		.innerJoin(orders, and(eq(orders.storeId, refunds.storeId), eq(orders.id, refunds.orderId)))
		.where(and(eq(refunds.storeId, storeId), eq(refunds.id, refundId)))
		.limit(1);
	if (!row || !row.gstRegistered || !row.invoiceNumber || row.creditNote) return;
	const fy = financialYear(new Date());
	const n = await nextCounter(storeId, `credit-note:${fy}`);
	await db
		.update(refunds)
		.set({ creditNoteNumber: creditNoteNumber(fy, n) })
		.where(
			and(
				eq(refunds.storeId, storeId),
				eq(refunds.id, refundId),
				sql`${refunds.creditNoteNumber} is null`
			)
		);
}

/**
 * A refund that did not happen: give the amount and units back to the order.
 * Stock that already went back stays (the goods are where they are).
 */
async function releaseRefund(storeId: string, refundId: string) {
	const result = await db.execute(sql`
		with ref as (
			update refunds set status = 'failed'
			where store_id = ${storeId} and id = ${refundId} and status = 'pending'
			returning order_id, amount_paise, items
		), o as (
			update orders o
			set refunded_paise = greatest(o.refunded_paise - ref.amount_paise, 0), updated_at = now()
			from ref
			where o.store_id = ${storeId} and o.id = ref.order_id
			returning o.id
		), items as (
			update order_items oi
			set refunded_quantity = greatest(oi.refunded_quantity - x.quantity, 0)
			from ref, jsonb_to_recordset(ref.items) as x("orderItemId" uuid, quantity int)
			where oi.store_id = ${storeId} and oi.id = x."orderItemId"
			returning oi.id
		)
		select ref.order_id, ref.amount_paise from ref`);
	return result.rows[0] as { order_id: string; amount_paise: number } | undefined;
}

async function markProcessed(storeId: string, refundId: string) {
	const done = await db
		.update(refunds)
		.set({ status: 'processed', processedAt: new Date() })
		.where(
			and(
				eq(refunds.storeId, storeId),
				eq(refunds.id, refundId),
				eq(refunds.status, 'pending'),
				sql`${refunds.razorpayRefundId} is not null`
			)
		)
		.returning({ orderId: refunds.orderId });
	if (done.length) await assignCreditNote(storeId, refundId);
}

async function failAccepted(storeId: string, refundId: string) {
	const released = await releaseRefund(storeId, refundId);
	if (released) {
		await addOrderEvent(storeId, released.order_id, {
			type: 'refund_failed',
			message: `Refund of ${formatINR(released.amount_paise)} failed at Razorpay`,
			actor: 'system',
			visibleToCustomer: false
		});
	}
}

/** Applies Razorpay's latest word on one of our refunds. */
async function applyRazorpayState(
	store: StoreRef,
	ours: { id: string; razorpayRefundId: string | null },
	r: RazorpayRefund,
	current: URL
) {
	if (!ours.razorpayRefundId && r.status !== 'failed')
		await acceptRefund(store, ours.id, r, current);
	if (r.status === 'processed') await markProcessed(store.id, ours.id);
	if (r.status === 'failed') await failAccepted(store.id, ours.id);
}

/** Pending refunds older than this with no trace at Razorpay are given up. */
const LOST_AFTER_MS = 15 * 60 * 1000;

/** Asks Razorpay about this order's pending refunds. Called when the merchant opens the order. */
export async function syncPendingRefunds(store: StoreRef, orderId: string, current: URL) {
	const pending = await db
		.select({
			id: refunds.id,
			razorpayRefundId: refunds.razorpayRefundId,
			createdAt: refunds.createdAt,
			paymentId: orders.razorpayPaymentId
		})
		.from(refunds)
		.innerJoin(orders, and(eq(orders.storeId, refunds.storeId), eq(orders.id, refunds.orderId)))
		.where(
			and(
				eq(refunds.storeId, store.id),
				eq(refunds.orderId, orderId),
				eq(refunds.status, 'pending')
			)
		)
		.limit(10);
	for (const p of pending) {
		if (p.razorpayRefundId) {
			const r = await fetchRazorpayRefund(store.id, p.razorpayRefundId);
			if (r) await applyRazorpayState(store, p, r, current);
		} else if (p.paymentId) {
			const r = await findRazorpayRefund(store.id, p.paymentId, p.id);
			if (r === 'none') {
				if (Date.now() - p.createdAt.getTime() > LOST_AFTER_MS) await failAccepted(store.id, p.id);
			} else if (r) await applyRazorpayState(store, p, r, current);
		}
	}
}

/** For webhooks: refund.processed and refund.failed from this store's Razorpay. */
export async function applyRefundWebhook(
	store: StoreRef,
	entity: { id?: string; status?: string; amount?: number; notes?: Record<string, string> },
	current: URL
) {
	if (!entity.id || typeof entity.amount !== 'number') return;
	const noteId = entity.notes?.symphokart_refund_id;
	const [ours] = await db
		.select({
			id: refunds.id,
			razorpayRefundId: refunds.razorpayRefundId,
			amountPaise: refunds.amountPaise
		})
		.from(refunds)
		.where(
			and(
				eq(refunds.storeId, store.id),
				noteId && UUID.test(noteId)
					? sql`(${refunds.razorpayRefundId} = ${entity.id} or ${refunds.id} = ${noteId}::uuid)`
					: eq(refunds.razorpayRefundId, entity.id)
			)
		)
		.limit(1);
	// A refund made directly in the Razorpay dashboard is not ours to track.
	if (!ours || ours.amountPaise !== entity.amount) return;
	if (ours.razorpayRefundId && ours.razorpayRefundId !== entity.id) return;
	const status =
		entity.status === 'processed' || entity.status === 'failed' ? entity.status : 'pending';
	await applyRazorpayState(
		store,
		ours,
		{ id: entity.id, status, amount: entity.amount, notes: entity.notes },
		current
	);
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function listRefunds(storeId: string, orderId: string) {
	return db
		.select({
			id: refunds.id,
			amountPaise: refunds.amountPaise,
			reason: refunds.reason,
			items: refunds.items,
			restock: refunds.restock,
			cancelsOrder: refunds.cancelsOrder,
			status: refunds.status,
			creditNoteNumber: refunds.creditNoteNumber,
			returnId: refunds.returnId,
			createdAt: refunds.createdAt,
			processedAt: refunds.processedAt
		})
		.from(refunds)
		.where(and(eq(refunds.storeId, storeId), eq(refunds.orderId, orderId)))
		.orderBy(asc(refunds.createdAt));
}

export type RefundRow = Awaited<ReturnType<typeof listRefunds>>[number];

/** A refund with a credit note, for the printable page. */
export async function getCreditNote(storeId: string, orderId: string, refundId: string) {
	if (!UUID.test(refundId)) return null;
	const [row] = await db
		.select()
		.from(refunds)
		.where(
			and(eq(refunds.storeId, storeId), eq(refunds.orderId, orderId), eq(refunds.id, refundId))
		)
		.limit(1);
	if (!row?.creditNoteNumber) return null;
	const items = await db
		.select()
		.from(orderItems)
		.where(and(eq(orderItems.storeId, storeId), eq(orderItems.orderId, orderId)))
		.orderBy(asc(orderItems.position));
	return { refund: row, items };
}

/** Refunds still waiting on Razorpay, for the dashboard. */
export async function pendingRefundCount(storeId: string) {
	const [row] = await db
		.select({ n: count() })
		.from(refunds)
		.where(and(eq(refunds.storeId, storeId), eq(refunds.status, 'pending')));
	return row?.n ?? 0;
}
