import { requireMerchant } from '$lib/server/identity/guards';
import { getProfile } from '$lib/server/tenant/profile';
import { catalogSummary } from '$lib/server/commerce/products';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [profile, catalog, razorpay] = await Promise.all([
		getProfile(store.id),
		catalogSummary(store.id),
		getRazorpayConnection(store.id)
	]);
	return {
		catalog,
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
