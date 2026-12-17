import { fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { createManualOrder, sellableVariants } from '$lib/server/commerce/manual-orders';
import { getProfile } from '$lib/server/tenant/profile';
import {
	emptyManualOrder,
	readManualOrderForm,
	validateManualOrder
} from '$lib/commerce/manual-order';
import { paiseToInput } from '$lib/money';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [variants, profile] = await Promise.all([sellableVariants(store.id), getProfile(store.id)]);
	return {
		variants,
		// Enough of the business profile to show the GST the order will carry.
		tax: {
			ready: !!(profile?.completedAt && profile.stateCode),
			gstRegistered: profile?.gstRegistered ?? false,
			pricesIncludeGst: profile?.pricesIncludeGst ?? true,
			sellerStateCode: profile?.stateCode ?? ''
		},
		draft: { ...emptyManualOrder(), shipping: paiseToInput(profile?.shippingFeePaise || null) },
		openTab: '/admin/orders?stage=all'
	};
};

export const actions: Actions = {
	create: async ({ request, locals, url }) => {
		const { store, user } = requireMerchant(locals);
		const values = readManualOrderForm(await request.formData());
		const { value, errors } = validateManualOrder(values);
		if (!value) return fail(400, { values, errors, message: null });
		const result = await createManualOrder(store, user.id, value, url);
		if (!result.ok) return fail(400, { values, errors: {}, message: result.error });
		redirect(303, `/admin/orders/${result.orderId}?created=1`);
	}
};
