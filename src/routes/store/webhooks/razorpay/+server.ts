/**
 * Razorpay webhooks for one store: https://{store}.symphokart.com/webhooks/razorpay
 *
 * The store comes from the host (core rule 2), and the body must carry a
 * valid signature made with the webhook secret this store saved. A
 * delivery is handled at most once (payment_events), and marking an order
 * paid or a refund processed is itself idempotent, so Razorpay's retries are
 * harmless.
 */
import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { paymentEvents } from '$lib/server/db/schema-store';
import { requireStore } from '$lib/server/identity/guards';
import { verifyWebhookSignature } from '$lib/server/payment/razorpay';
import { findOrderByRazorpayId, recordPayment } from '$lib/server/commerce/orders';
import { applyRefundWebhook } from '$lib/server/commerce/refunds';
import type { RequestHandler } from './$types';

type PaymentEntity = {
	id?: string;
	order_id?: string;
	amount?: number;
	status?: string;
	currency?: string;
};
type RefundEntity = {
	id?: string;
	payment_id?: string;
	amount?: number;
	status?: string;
	notes?: Record<string, string>;
};
type WebhookBody = {
	event?: string;
	payload?: {
		payment?: { entity?: PaymentEntity };
		order?: { entity?: { id?: string } };
		refund?: { entity?: RefundEntity };
	};
};

const MAX_BODY = 256 * 1024;

export const POST: RequestHandler = async ({ request, locals, url }) => {
	const store = requireStore(locals);
	const raw = await request.text();
	if (raw.length > MAX_BODY) return json({ error: 'too large' }, { status: 413 });

	const signature = request.headers.get('x-razorpay-signature') ?? '';
	if (!signature || !(await verifyWebhookSignature(store.id, raw, signature))) {
		return json({ error: 'invalid signature' }, { status: 400 });
	}

	let body: WebhookBody;
	try {
		body = JSON.parse(raw) as WebhookBody;
	} catch {
		return json({ error: 'bad json' }, { status: 400 });
	}
	const type = body.event ?? 'unknown';
	const eventId = request.headers.get('x-razorpay-event-id') ?? '';

	if (eventId) {
		const [seen] = await db
			.select({ id: paymentEvents.eventId })
			.from(paymentEvents)
			.where(
				and(
					eq(paymentEvents.storeId, store.id),
					eq(paymentEvents.provider, 'razorpay'),
					eq(paymentEvents.eventId, eventId)
				)
			)
			.limit(1);
		if (seen) return json({ ok: true, duplicate: true });
	}

	if (type === 'payment.captured' || type === 'order.paid') {
		const payment = body.payload?.payment?.entity;
		const razorpayOrderId = payment?.order_id ?? body.payload?.order?.entity?.id;
		if (payment?.id && razorpayOrderId && payment.status === 'captured') {
			const order = await findOrderByRazorpayId(store.id, razorpayOrderId);
			// Only the full amount, in rupees, for an order of this store.
			if (order && payment.amount === order.totalPaise && payment.currency === 'INR') {
				await recordPayment(store, order.id, payment.id, url, { type: 'system', id: null });
			}
		}
	}
	if (type === 'refund.processed' || type === 'refund.failed' || type === 'refund.created') {
		const refund = body.payload?.refund?.entity;
		if (refund) await applyRefundWebhook(store, refund, url);
	}
	// payment.failed and other events need no action: the order stays unpaid
	// and the shopper can try again.

	if (eventId) {
		await db
			.insert(paymentEvents)
			.values({ storeId: store.id, provider: 'razorpay', eventId, type })
			.onConflictDoNothing();
	}
	return json({ ok: true });
};
