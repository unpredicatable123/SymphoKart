import { requireMerchant } from '$lib/server/identity/guards';
import { getProfile } from '$lib/server/tenant/profile';
import { catalogSummary } from '$lib/server/commerce/products';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { orderSummary } from '$lib/server/commerce/orders';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [profile, catalog, razorpay, orders] = await Promise.all([
		getProfile(store.id),
		catalogSummary(store.id),
		getRazorpayConnection(store.id),
		orderSummary(store.id)
	]);
	return {
		catalog,
		orders,
		setup: {
			business: !!profile?.completedAt,
			businessStarted: !!profile,
			products: catalog.active > 0,
			hasProducts: catalog.products > 0,
			payments: !!razorpay,
			paymentsMode: razorpay?.mode ?? null
		}
	};
};
