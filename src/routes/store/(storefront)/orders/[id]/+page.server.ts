import { error, fail } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { getOrderForShopper, orderPath } from '$lib/server/commerce/orders';
import { shopperRefund, shopperView } from '$lib/server/commerce/order-view';
import { listOrderEvents } from '$lib/server/commerce/events';
import { listRefunds } from '$lib/server/commerce/refunds';
import {
	listOrderReturns,
	readReturnForm,
	requestReturn,
	returnEligibility
} from '$lib/server/commerce/returns';
import { reviewablesForOrder, saveReview } from '$lib/server/commerce/reviews';
import { readReviewForm } from '$lib/commerce/review';
import type { Actions, PageServerLoad } from './$types';

/** The order, if this visitor may see it: by the email link's token or their account. */
async function shopperOrder({
	locals,
	params,
	url
}: {
	locals: App.Locals;
	params: { id: string };
	url: URL;
}) {
	const store = requireStore(locals);
	const found = await getOrderForShopper(store.id, params.id, {
		token: url.searchParams.get('t'),
		customerUserId: locals.customerUser?.id ?? null
	});
	if (!found) error(404, 'We could not find this order. Use the link in your order email.');
	return { store, found };
}

export const load: PageServerLoad = async (event) => {
	event.setHeaders({ 'cache-control': 'private, no-store' });
	const { store, found } = await shopperOrder(event);
	const id = event.params.id;
	const [events, refunds, returns, reviewables] = await Promise.all([
		listOrderEvents(store.id, id, true),
		listRefunds(store.id, id),
		listOrderReturns(store.id, id),
		reviewablesForOrder(store.id, found.order, found.items)
	]);
	const eligibility = await returnEligibility(store.id, found.order, found.items, returns);
	return {
		...shopperView(found),
		invoicePath: orderPath(store.id, id, '/invoice'),
		events,
		refunds: refunds.filter((r) => r.status !== 'failed').map(shopperRefund),
		returns: returns.map(({ storeId: _s, orderId: _o, refundId: _r, ...r }) => r),
		eligibility,
		reviewables
	};
};

export const actions: Actions = {
	return: async (event) => {
		const { store, found } = await shopperOrder(event);
		const form = await event.request.formData();
		const input = readReturnForm(
			form,
			found.items.map((i) => i.id)
		);
		if (!input.ok) return fail(400, { returnError: input.error });
		const result = await requestReturn(
			store,
			found.order.id,
			input.value,
			event.locals.customerUser?.id ?? null,
			event.url
		);
		if (!result.ok) return fail(400, { returnError: result.error });
		return { requested: true };
	},

	review: async (event) => {
		const { store, found } = await shopperOrder(event);
		const form = await event.request.formData();
		const productId = String(form.get('productId') ?? '');
		const input = readReviewForm(form);
		if (!input.ok) return fail(400, { reviewFor: productId, reviewError: input.errors[0] });
		const result = await saveReview(store.id, found.order, found.items, productId, input.value);
		if (!result.ok) return fail(400, { reviewFor: productId, reviewError: result.error });
		return { reviewFor: productId, reviewSaved: result.created ? 'created' : 'updated' };
	}
};
