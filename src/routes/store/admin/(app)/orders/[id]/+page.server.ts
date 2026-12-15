import { error, fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { can } from '$lib/identity/merchant-access';
import { cancelPendingOrder, getOrder } from '$lib/server/commerce/orders';
import { listOrderEvents } from '$lib/server/commerce/events';
import {
	markDelivered,
	markPacked,
	markShipped,
	updateTracking
} from '$lib/server/commerce/fulfilment';
import { createRefund, listRefunds, syncPendingRefunds } from '$lib/server/commerce/refunds';
import { listOrderReturns } from '$lib/server/commerce/returns';
import { readShipmentForm } from '$lib/commerce/couriers';
import { parseRupees } from '$lib/money';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f-]{36}$/i;

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { store, user } = requireMerchant(locals);
	if (!UUID.test(params.id)) error(404, 'Order not found.');
	// Refunds Razorpay has not confirmed yet are looked up again on every visit.
	await syncPendingRefunds(store, params.id, url);
	const found = await getOrder(store.id, params.id);
	if (!found) error(404, 'Order not found.');
	const [events, refunds, returns] = await Promise.all([
		listOrderEvents(store.id, params.id),
		listRefunds(store.id, params.id),
		listOrderReturns(store.id, params.id)
	]);
	const { accessTokenHash: _hash, ...order } = found.order;
	return {
		order,
		items: found.items,
		events,
		refunds,
		returns,
		canRefund: can(user.access, 'refunds')
	};
};

function orderId(id: string) {
	if (!UUID.test(id)) error(404, 'Order not found.');
	return id;
}

const NOT_NOW = 'The order changed meanwhile. Reload it and try again.';

export const actions: Actions = {
	cancel: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (!(await cancelPendingOrder(store.id, user.id, orderId(params.id))))
			return fail(400, {
				message: 'Only orders that are still awaiting payment can be cancelled.'
			});
		return { done: 'Order cancelled.' };
	},

	pack: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (!(await markPacked(store.id, user.id, orderId(params.id))))
			return fail(400, { message: NOT_NOW });
		return { done: 'Marked as packed.' };
	},

	ship: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const r = readShipmentForm(form);
		if (!r.ok) return fail(400, { shipErrors: r.errors, shipValues: Object.fromEntries(form) });
		if (!(await markShipped(store, user.id, orderId(params.id), r.value, url)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Marked as shipped. The customer has been emailed the tracking details.' };
	},

	tracking: async ({ locals, params, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const r = readShipmentForm(form);
		if (!r.ok) return fail(400, { shipErrors: r.errors, shipValues: Object.fromEntries(form) });
		if (!(await updateTracking(store.id, user.id, orderId(params.id), r.value)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Tracking details saved.' };
	},

	deliver: async ({ locals, params, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!(await markDelivered(store, user.id, orderId(params.id), url)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Marked as delivered.' };
	},

	refund: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!can(user.access, 'refunds'))
			return fail(403, { refundError: 'Your role cannot refund or cancel paid orders.' });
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
			return fail(400, { refundError: 'Enter whole numbers of units.' });
		const amountPaise = cancel
			? found.order.totalPaise - found.order.refundedPaise
			: parseRupees(String(form.get('amount') ?? ''));
		if (amountPaise == null) return fail(400, { refundError: 'Enter the amount to refund.' });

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
		if (!result.ok) return fail(400, { refundError: result.error });
		return {
			done:
				result.state === 'unconfirmed'
					? 'Sent to Razorpay, but it did not confirm the refund yet. Open this order again in a few minutes to see the result.'
					: cancel
						? 'Order cancelled and refunded. The customer has been emailed.'
						: 'Refund started. The customer has been emailed.'
		};
	}
};
