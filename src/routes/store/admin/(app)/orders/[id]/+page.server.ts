import { error, fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { can } from '$lib/identity/merchant-access';
import { cancelPendingOrder, getOrder, nextWaitingOrder } from '$lib/server/commerce/orders';
import { listOrderEvents } from '$lib/server/commerce/events';
import {
	markDelivered,
	markPacked,
	markShipped,
	updateTracking
} from '$lib/server/commerce/fulfilment';
import { createRefund, listRefunds, syncPendingRefunds } from '$lib/server/commerce/refunds';
import {
	approveReturn,
	getReturn,
	listOrderReturns,
	markReturnReceived,
	refundReturn,
	rejectReturn,
	shipReplacement
} from '$lib/server/commerce/returns';
import { orderCosts, setDeliveryCost, setReplacementCost } from '$lib/server/commerce/expenses';
import { open } from '$lib/server/flow/links';
import { orderLinks, REFUND_ROLE, returnLinks, type OrderState } from '$lib/server/flow/order';
import { readShipmentForm } from '$lib/commerce/couriers';
import { readCost } from '$lib/commerce/expenses';
import { suggestedRefund } from '$lib/commerce/refund';
import { nextStep, type ActionDone } from '$lib/links';
import { parseRupees } from '$lib/money';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f-]{36}$/i;
const STAGE = {
	unfulfilled: 'pack',
	packed: 'ship',
	shipped: 'transit',
	delivered: 'all'
} as const;

type Found = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

/** The order as the link rules see it. */
const stateOf = (o: Found['order'], cancelling = false): OrderState => ({
	...o,
	refundable: !!o.razorpayPaymentId || o.source === 'manual',
	cancelling
});

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { store, user } = requireMerchant(locals);
	if (!UUID.test(params.id)) error(404, 'Order not found.');
	// Refunds Razorpay has not confirmed yet are looked up again on every visit.
	await syncPendingRefunds(store, params.id, url);
	const found = await getOrder(store.id, params.id);
	if (!found) error(404, 'Order not found.');
	const [events, refunds, returns, waiting, costs] = await Promise.all([
		listOrderEvents(store.id, params.id),
		listRefunds(store.id, params.id),
		listOrderReturns(store.id, params.id),
		nextWaitingOrder(store.id, params.id),
		orderCosts(store.id, params.id)
	]);
	const { accessTokenHash: _hash, ...order } = found.order;
	const leftPaise = order.totalPaise - order.refundedPaise;
	const cancelling = refunds.some((r) => r.cancelsOrder && r.status === 'pending');
	return {
		order,
		items: found.items,
		events,
		refunds,
		cancelling,
		courierCostPaise: costs.deliveryPaise,
		links: orderLinks(
			{ ...stateOf(found.order, cancelling), courierCostPaise: costs.deliveryPaise },
			user.access
		),
		returns: returns.map((r) => ({
			...r,
			courierCostPaise: costs.replacements[r.id] ?? null,
			links: returnLinks(r, user.access, {
				leftPaise,
				suggestedPaise: suggestedRefund(found.items, r.items, {
					shippingPaise: order.shippingPaise,
					includeShipping: false,
					remainingPaise: leftPaise
				})
			})
		})),
		/** The order to take next once this one is done. */
		nextOrder: waiting
			? open(
					'next-order',
					`Next: #${waiting.number} to ${waiting.fulfilment === 'packed' ? 'ship' : 'pack'}`,
					`/admin/orders/${waiting.id}`,
					{ icon: 'arrow_forward' }
				)
			: null,
		openTab: `/admin/orders?stage=${order.status === 'paid' ? STAGE[order.fulfilment] : 'all'}`
	};
};

function orderId(id: string) {
	if (!UUID.test(id)) error(404, 'Order not found.');
	return id;
}

const NOT_NOW = 'This changed meanwhile. Reload the page and try again.';
const notNow = () => fail(400, { message: NOT_NOW });
const ok = (done: string, next?: ActionDone['next']): ActionDone => ({ done, next });

/** The step that follows, for pages that show a list rather than this order. */
async function following(locals: App.Locals, id: string) {
	const { store, user } = requireMerchant(locals);
	const found = await getOrder(store.id, id);
	const next = found && nextStep(orderLinks(stateOf(found.order), user.access));
	return next ? [{ ...next, label: next.label.replace(/order$/, `#${found.order.number}`) }] : [];
}

/** The return named in the form, only if it belongs to this store and this order. */
async function returnFrom(locals: App.Locals, form: FormData, id: string) {
	const { store } = requireMerchant(locals);
	const r = await getReturn(store.id, String(form.get('returnId') ?? ''));
	if (!r || r.orderId !== orderId(id)) error(404, 'Return not found.');
	return r;
}

/** The shipping form: courier details for the customer, and what it costs the store. */
function readShipment(form: FormData) {
	const s = readShipmentForm(form);
	const cost = readCost(form, 'cost');
	if (s.ok && cost.ok) return { ok: true as const, shipment: s.value, costPaise: cost.paise };
	return {
		ok: false as const,
		errors: { ...(s.ok ? {} : s.errors), ...(cost.ok ? {} : { cost: cost.error }) }
	};
}

const note = (form: FormData) =>
	String(form.get('merchantNote') ?? '')
		.trim()
		.slice(0, 1000);

export const actions: Actions = {
	cancel: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (!(await cancelPendingOrder(store.id, user.id, orderId(params.id))))
			return fail(400, {
				message: 'Only orders that are still awaiting payment can be cancelled.'
			});
		return ok('Order cancelled.');
	},

	pack: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		const id = orderId(params.id);
		if (!(await markPacked(store.id, user.id, id))) return notNow();
		const next = await following(locals, id);
		return ok('Packed. Now hand it to a courier.', next);
	},

	ship: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const id = orderId(params.id);
		const r = readShipment(await request.formData());
		if (!r.ok) return fail(400, { errors: r.errors });
		if (!(await markShipped(store, user.id, id, r.shipment, url))) return notNow();
		if (r.costPaise) await setDeliveryCost(store.id, user.id, id, r.costPaise);
		return ok('Shipped. The customer has been emailed the tracking details.');
	},

	tracking: async ({ locals, params, request }) => {
		const { store, user } = requireMerchant(locals);
		const r = readShipmentForm(await request.formData());
		if (!r.ok) return fail(400, { errors: r.errors });
		if (!(await updateTracking(store.id, user.id, orderId(params.id), r.value))) return notNow();
		return ok('Tracking details saved.');
	},

	deliveryCost: async ({ locals, params, request }) => {
		const { store, user } = requireMerchant(locals);
		const cost = readCost(await request.formData(), 'cost');
		if (!cost.ok) return fail(400, { errors: { cost: cost.error } });
		if (!(await setDeliveryCost(store.id, user.id, orderId(params.id), cost.paise)))
			return notNow();
		return ok(cost.paise ? 'Courier cost saved in your expenses.' : 'Courier cost removed.');
	},

	deliver: async ({ locals, params, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!(await markDelivered(store, user.id, orderId(params.id), url))) return notNow();
		return ok('Delivered. The customer has been emailed.');
	},

	refund: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!can(user.access, 'refunds')) return fail(403, { message: REFUND_ROLE });
		const id = orderId(params.id);
		const form = await request.formData();
		const cancel = form.get('cancel') === '1';
		const found = await getOrder(store.id, id);
		if (!found) error(404, 'Order not found.');

		// A cancellation refunds everything left; a refund takes the merchant's amount and units.
		const lines = found.items.map((i) => ({
			orderItemId: i.id,
			quantity: cancel ? i.quantity - i.refundedQuantity : Number(form.get(`qty_${i.id}`) ?? 0)
		}));
		if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 0))
			return fail(400, { message: 'Enter whole numbers of units.' });
		const amountPaise = cancel
			? found.order.totalPaise - found.order.refundedPaise
			: parseRupees(String(form.get('amount') ?? ''));
		if (amountPaise == null) return fail(400, { message: 'Enter the amount to refund.' });

		const result = await createRefund(
			store,
			user.id,
			id,
			{
				amountPaise,
				reason: String(form.get('reason') ?? ''),
				lines,
				restock: cancel || form.get('restock') === 'on',
				cancel
			},
			url
		);
		if (!result.ok) return fail(400, { message: result.error });
		return ok(
			result.state === 'unconfirmed'
				? 'Sent to Razorpay, but it did not confirm the refund yet. Open this order again in a few minutes to see the result.'
				: cancel
					? 'Order cancelled and refunded. The customer has been emailed.'
					: 'Refund started. The customer has been emailed.'
		);
	},

	returnApprove: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const r = await returnFrom(locals, form, params.id);
		if (!(await approveReturn(store, user.id, r.id, note(form), url))) return notNow();
		return ok('Approved. The customer has been emailed your instructions.');
	},

	returnReject: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const r = await returnFrom(locals, form, params.id);
		const n = note(form);
		if (!n)
			return fail(400, { errors: { merchantNote: 'Tell the customer why you are declining it.' } });
		if (!(await rejectReturn(store, user.id, r.id, n, url))) return notNow();
		return ok('Declined. The customer has been emailed your reason.');
	},

	returnReceived: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const r = await returnFrom(locals, await request.formData(), params.id);
		if (!(await markReturnReceived(store, user.id, r.id, url))) return notNow();
		return ok('Marked as received.');
	},

	returnRefund: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!can(user.access, 'refunds')) return fail(403, { message: REFUND_ROLE });
		const form = await request.formData();
		const r = await returnFrom(locals, form, params.id);
		const amountPaise = parseRupees(String(form.get('amount') ?? ''));
		if (amountPaise == null)
			return fail(400, { errors: { amount: 'Enter the amount to refund.' } });
		const result = await refundReturn(
			store,
			user.id,
			r.id,
			{ amountPaise, restock: form.get('restock') === 'on' },
			url
		);
		if (!result.ok) return fail(400, { message: result.error });
		return ok(
			result.state === 'unconfirmed'
				? 'Sent to Razorpay, which has not confirmed it yet. Check this order in a few minutes.'
				: 'Refund started and the return is complete. The customer has been emailed.'
		);
	},

	returnReplacement: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const found = await returnFrom(locals, form, params.id);
		const r = readShipment(form);
		if (!r.ok) return fail(400, { errors: r.errors });
		if (!(await shipReplacement(store, user.id, found.id, r.shipment, url))) return notNow();
		if (r.costPaise) await setReplacementCost(store.id, user.id, found.id, r.costPaise);
		return ok('Replacement shipped. The customer has been emailed the tracking details.');
	}
};
