/**
 * How an order's state reads, for the merchant admin and the storefront.
 * Payment (status), fulfilment and refunds are stored separately; these
 * labels combine them so every page says the same thing.
 */
import type { BadgeTone } from '$lib/components/Badge.svelte';

type OrderLike = {
	status: 'pending' | 'paid' | 'cancelled';
	fulfilment: 'unfulfilled' | 'packed' | 'shipped' | 'delivered';
	totalPaise: number;
	refundedPaise: number;
};

export const PAYMENT_STATUS: Record<OrderLike['status'], { label: string; tone: BadgeTone }> = {
	paid: { label: 'Paid', tone: 'success' },
	pending: { label: 'Awaiting payment', tone: 'warning' },
	cancelled: { label: 'Cancelled', tone: 'neutral' }
};

export const FULFILMENT_STATUS: Record<
	OrderLike['fulfilment'],
	{ label: string; customer: string; tone: BadgeTone }
> = {
	unfulfilled: { label: 'To pack', customer: 'Confirmed', tone: 'warning' },
	packed: { label: 'Packed', customer: 'Being packed', tone: 'info' },
	shipped: { label: 'Shipped', customer: 'Shipped', tone: 'info' },
	delivered: { label: 'Delivered', customer: 'Delivered', tone: 'success' }
};

/** "Refunded" or "Partly refunded", or null. */
export function refundLabel(o: Pick<OrderLike, 'totalPaise' | 'refundedPaise'>): string | null {
	if (o.refundedPaise <= 0) return null;
	return o.refundedPaise >= o.totalPaise ? 'Refunded' : 'Partly refunded';
}

/** The one status a customer sees for their order. */
export function customerStatus(o: OrderLike): { label: string; tone: BadgeTone } {
	if (o.status === 'pending') return { label: 'Awaiting payment', tone: 'warning' };
	if (o.status === 'cancelled') return { label: 'Cancelled', tone: 'neutral' };
	const f = FULFILMENT_STATUS[o.fulfilment];
	return { label: f.customer, tone: o.fulfilment === 'unfulfilled' ? 'success' : f.tone };
}

/** Timeline wording for an event type; the event's own message adds detail. */
export const EVENT_LABEL: Record<string, { text: string; icon: string }> = {
	paid: { text: 'Payment received', icon: 'payments' },
	packed: { text: 'Packed', icon: 'inventory_2' },
	shipped: { text: 'Shipped', icon: 'local_shipping' },
	tracking_updated: { text: 'Tracking updated', icon: 'edit_location' },
	delivered: { text: 'Delivered', icon: 'where_to_vote' },
	cancelled: { text: 'Cancelled', icon: 'block' },
	refund: { text: 'Refund started', icon: 'currency_rupee' },
	refund_unconfirmed: { text: 'Refund awaiting Razorpay', icon: 'hourglass_top' },
	refund_failed: { text: 'Refund failed', icon: 'error' },
	return_requested: { text: 'Return requested', icon: 'assignment_return' },
	return_approved: { text: 'Return approved', icon: 'thumb_up' },
	return_rejected: { text: 'Return declined', icon: 'thumb_down' },
	return_received: { text: 'Return received', icon: 'move_to_inbox' },
	replacement_shipped: { text: 'Replacement shipped', icon: 'local_shipping' }
};

export const RETURN_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
	requested: { label: 'Requested', tone: 'warning' },
	approved: { label: 'Approved', tone: 'info' },
	received: { label: 'Received', tone: 'info' },
	rejected: { label: 'Declined', tone: 'neutral' },
	completed: { label: 'Completed', tone: 'success' }
};

export const REFUND_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
	pending: { label: 'Processing', tone: 'warning' },
	processed: { label: 'Refunded', tone: 'success' },
	failed: { label: 'Failed', tone: 'danger' }
};
