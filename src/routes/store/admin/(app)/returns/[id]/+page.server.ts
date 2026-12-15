import { error, fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { can } from '$lib/identity/merchant-access';
import { getOrder } from '$lib/server/commerce/orders';
import {
	approveReturn,
	getReturn,
	markReturnReceived,
	refundReturn,
	rejectReturn,
	shipReplacement
} from '$lib/server/commerce/returns';
import { readShipmentForm } from '$lib/commerce/couriers';
import { suggestedRefund } from '$lib/commerce/refund';
import { parseRupees } from '$lib/money';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store, user } = requireMerchant(locals);
	const r = await getReturn(store.id, params.id);
	const found = r ? await getOrder(store.id, r.orderId) : null;
	if (!r || !found) error(404, 'Return not found.');
	const o = found.order;
	return {
		ret: r,
		order: {
			id: o.id,
			number: o.number,
			email: o.email,
			customerName: o.shippingAddress.name,
			phone: o.shippingAddress.phone,
			deliveredAt: o.deliveredAt,
			totalPaise: o.totalPaise,
			refundedPaise: o.refundedPaise,
			gatewayMode: o.gatewayMode
		},
		items: found.items,
		canRefund: can(user.access, 'refunds'),
		suggestedPaise: suggestedRefund(found.items, r.items, {
			shippingPaise: o.shippingPaise,
			includeShipping: false,
			remainingPaise: o.totalPaise - o.refundedPaise
		})
	};
};

const NOT_NOW = 'This request changed meanwhile. Reload and try again.';
const note = (form: FormData) =>
	String(form.get('merchantNote') ?? '')
		.trim()
		.slice(0, 1000);

export const actions: Actions = {
	approve: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		if (!(await approveReturn(store, user.id, params.id, note(form), url)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Approved. The customer has been emailed your instructions.' };
	},
	reject: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const n = note(form);
		if (!n) return fail(400, { rejectError: 'Tell the customer why you are declining it.' });
		if (!(await rejectReturn(store, user.id, params.id, n, url)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Declined. The customer has been emailed your reason.' };
	},
	received: async ({ locals, params, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!(await markReturnReceived(store, user.id, params.id, url)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Marked as received.' };
	},
	refund: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		if (!can(user.access, 'refunds'))
			return fail(403, { refundError: 'Your role cannot refund. Ask the owner or a manager.' });
		const form = await request.formData();
		const amountPaise = parseRupees(String(form.get('amount') ?? ''));
		if (amountPaise == null) return fail(400, { refundError: 'Enter the amount to refund.' });
		const result = await refundReturn(
			store,
			user.id,
			params.id,
			{ amountPaise, restock: form.get('restock') === 'on' },
			url
		);
		if (!result.ok) return fail(400, { refundError: result.error });
		return {
			done:
				result.state === 'unconfirmed'
					? 'Sent to Razorpay, which has not confirmed it yet. Check the order in a few minutes.'
					: 'Refund started and the return is complete. The customer has been emailed.'
		};
	},
	replacement: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const r = readShipmentForm(form);
		if (!r.ok) return fail(400, { shipErrors: r.errors, shipValues: Object.fromEntries(form) });
		if (!(await shipReplacement(store, user.id, params.id, r.value, url)))
			return fail(400, { message: NOT_NOW });
		return { done: 'Replacement shipped. The customer has been emailed the tracking details.' };
	}
};
