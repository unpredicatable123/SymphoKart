/**
 * What can be done with an order, and with a return on it, right now.
 * Pure rules: state + role in, links out. The same conditions are enforced
 * again in SQL when the action runs (fulfilment.ts, refunds.ts, returns.ts).
 */
import type { Link } from '$lib/links';
import { can, type MerchantAccess } from '$lib/identity/merchant-access';
import { formatINR } from '$lib/format';
import { paiseToInput } from '$lib/money';
import { act, courierCostField, forAccess, open, shipmentFields } from './links';
import { deliveryPaidBy } from '$lib/commerce/expenses';

export type OrderState = {
	id: string;
	number: number;
	status: 'pending' | 'paid' | 'cancelled';
	fulfilment: 'unfulfilled' | 'packed' | 'shipped' | 'delivered';
	/** Paid through Razorpay, so it can be refunded through Razorpay. */
	refundable: boolean;
	/** A cancellation is waiting for Razorpay: nothing may ship meanwhile. */
	cancelling: boolean;
	totalPaise: number;
	refundedPaise: number;
	invoiceNumber: string | null;
	customerUserId: string | null;
	paidAt: Date | null;
	courier?: string | null;
	awb?: string | null;
	trackingUrl?: string | null;
	/** What the customer paid for delivery; 0 means the store pays. */
	shippingPaise: number;
	/** What the courier charged: null when nobody entered it, left out by lists. */
	courierCostPaise?: number | null;
};

const whoPays = (o: Pick<OrderState, 'shippingPaise'>) =>
	deliveryPaidBy(o.shippingPaise) === 'customer'
		? `The customer paid ${formatINR(o.shippingPaise)} for delivery.`
		: 'Delivery was free for the customer, so your store pays this.';

export const REFUND_ROLE = 'Refunds and cancellations are done by the store owner or a manager.';

export function orderLinks(o: OrderState, access: MerchantAccess | null): Link[] {
	const at = `/admin/orders/${o.id}`;
	const links: Link[] = [];
	const left = o.totalPaise - o.refundedPaise;
	const shippable =
		o.status === 'paid' &&
		!o.cancelling &&
		(o.fulfilment === 'unfulfilled' || o.fulfilment === 'packed');

	if (shippable && o.fulfilment === 'unfulfilled')
		links.push(
			act('pack', 'Mark packed', `${at}?/pack`, {
				tone: 'primary',
				icon: 'inventory_2'
			})
		);
	if (shippable)
		links.push(
			act('ship', o.fulfilment === 'packed' ? 'Ship order' : 'Ship now', `${at}?/ship`, {
				tone: o.fulfilment === 'packed' ? 'primary' : 'secondary',
				icon: 'local_shipping',
				fields: [
					...shipmentFields(o),
					courierCostField(`${whoPays(o)} Only you see the cost; you can add it later.`)
				],
				hint: 'Ship with any courier. The customer is emailed the courier and tracking details.'
			})
		);
	if (o.fulfilment === 'shipped') {
		links.push(
			act('deliver', 'Mark delivered', `${at}?/deliver`, {
				tone: 'primary',
				icon: 'where_to_vote',
				confirm: `Has order #${o.number} reached the customer? They are emailed, and their return window starts.`
			}),
			act('tracking', 'Change tracking', `${at}?/tracking`, {
				icon: 'edit_location',
				fields: shipmentFields(o)
			})
		);
	}
	if (
		o.courierCostPaise !== undefined &&
		(o.fulfilment === 'shipped' || o.fulfilment === 'delivered')
	)
		links.push(
			act(
				'delivery-cost',
				o.courierCostPaise == null ? 'Enter courier cost' : 'Change cost',
				`${at}?/deliveryCost`,
				{
					icon: 'payments',
					submit: 'Save cost',
					fields: [
						courierCostField(
							`${whoPays(o)} Recorded in your expenses; leave it empty to remove it.`,
							paiseToInput(o.courierCostPaise)
						)
					]
				}
			)
		);
	if (o.trackingUrl && (o.fulfilment === 'shipped' || o.fulfilment === 'delivered'))
		links.push(
			open('track', 'Open tracking page', o.trackingUrl, { icon: 'open_in_new', external: true })
		);

	if (o.status === 'pending')
		links.push(
			act('cancel', 'Cancel order', `${at}?/cancel`, {
				tone: 'destructive',
				icon: 'block',
				confirm: `Cancel unpaid order #${o.number}? Do this only if the customer gave up paying.`
			})
		);

	if (o.paidAt && o.refundable && left > 0) {
		if (!can(access, 'refunds')) links.push(open('refund', 'Refund', at, { blocked: REFUND_ROLE }));
		else {
			links.push(act('refund', 'Refund part of this order', `${at}?/refund`, { icon: 'undo' }));
			if (shippable)
				links.push(
					act('cancel-refund', 'Cancel and refund', `${at}?/refund`, {
						tone: 'destructive',
						icon: 'block',
						data: { cancel: '1' },
						confirm: `Cancel order #${o.number} and refund ${formatINR(left)}? Its items go back into stock. This cannot be undone.`
					})
				);
		}
	}

	if (o.invoiceNumber)
		links.push(open('invoice', 'Invoice', `${at}/invoice`, { icon: 'receipt_long', reload: true }));
	if (o.customerUserId || o.paidAt)
		links.push(
			open(
				'customer',
				'All their orders',
				`/admin/customers/${o.customerUserId ? `a-${o.customerUserId}` : `o-${o.id}`}`,
				{ icon: 'person' }
			)
		);
	return forAccess(links, access);
}

export type ReturnState = {
	id: string;
	number: number;
	orderId: string;
	kind: 'return' | 'exchange';
	status: 'requested' | 'approved' | 'received' | 'rejected' | 'completed';
};

/**
 * Return and exchange steps, all done on the order's own page. `money` is what
 * the refund form starts from; lists leave it out and link to the order instead.
 */
export function returnLinks(
	r: ReturnState,
	access: MerchantAccess | null,
	money?: { suggestedPaise: number; leftPaise: number }
): Link[] {
	const order = `/admin/orders/${r.orderId}`;
	const data = { returnId: r.id };
	const links: Link[] = [];
	const back = r.status === 'approved' || r.status === 'received';

	if (r.status === 'requested')
		links.push(
			act('approve', 'Approve', `${order}?/returnApprove`, {
				tone: 'primary',
				icon: 'thumb_up',
				data,
				fields: [
					{
						name: 'merchantNote',
						label: 'Instructions for the customer',
						type: 'textarea',
						maxlength: 1000,
						placeholder: 'e.g. Pack the item in its box. Our courier will pick it up in 2 days.',
						hint: 'Emailed to the customer and shown on their order page.'
					}
				]
			})
		);
	if (r.status === 'approved')
		links.push(
			act('received', 'Mark received', `${order}?/returnReceived`, {
				tone: 'primary',
				icon: 'move_to_inbox',
				data,
				confirm: 'Have the items reached you? The customer is emailed.'
			})
		);
	if (back && r.kind === 'return') {
		const tone = r.status === 'received' ? 'primary' : 'secondary';
		if (!can(access, 'refunds'))
			links.push(
				open('refund', 'Refund', order, {
					blocked: 'The store owner or a manager refunds the customer and completes the return.'
				})
			);
		else if (!money)
			links.push(open('refund', 'Refund', `${order}#return-${r.id}`, { tone, icon: 'undo' }));
		else
			links.push(
				act('refund', 'Refund and complete', `${order}?/returnRefund`, {
					tone,
					icon: 'undo',
					data,
					hint: 'Goes back through your Razorpay account to how the customer paid. This cannot be undone.',
					fields: [
						{
							name: 'amount',
							label: 'Amount',
							type: 'money',
							required: true,
							value: paiseToInput(money.suggestedPaise || null),
							hint: `The value of the returned units. Up to ${formatINR(money.leftPaise)} left on the order.`
						},
						{
							name: 'restock',
							label: 'Put the returned units back in stock',
							type: 'checkbox',
							checked: r.status === 'received'
						}
					]
				})
			);
	}
	if (back && r.kind === 'exchange')
		links.push(
			act('replacement', 'Ship replacement', `${order}?/returnReplacement`, {
				tone: r.status === 'received' ? 'primary' : 'secondary',
				icon: 'local_shipping',
				data,
				fields: [
					...shipmentFields(),
					courierCostField('Recorded in your expenses. Only you see it.')
				],
				hint: 'If the replacement is a different size or colour, correct the stock count too.'
			})
		);
	if (r.status === 'requested' || back)
		links.push(
			act('decline', 'Decline', `${order}?/returnReject`, {
				tone: 'destructive',
				icon: 'thumb_down',
				data,
				fields: [
					{
						name: 'merchantNote',
						label: 'Reason for the customer',
						type: 'textarea',
						required: true,
						maxlength: 1000,
						hint: 'Emailed to the customer.'
					}
				]
			})
		);
	return forAccess(links, access);
}
