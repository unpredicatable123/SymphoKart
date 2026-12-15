import { requireMerchant } from '$lib/server/identity/guards';
import { getProfile } from '$lib/server/tenant/profile';
import { catalogSummary } from '$lib/server/commerce/products';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { shippingCounts } from '$lib/server/commerce/fulfilment';
import { openReturnCount } from '$lib/server/commerce/returns';
import { pendingRefundCount } from '$lib/server/commerce/refunds';
import { lowStockVariants, salesByDay, topProducts } from '$lib/server/commerce/dashboard';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [profile, catalog, razorpay] = await Promise.all([
		getProfile(store.id),
		catalogSummary(store.id),
		getRazorpayConnection(store.id)
	]);
	// Sales in the mode the store takes payments in now, so test money never mixes with real money.
	const mode = razorpay?.mode ?? 'live';
	const [sales, top, lowStock, queue, openReturns, pendingRefunds] = await Promise.all([
		salesByDay(store.id, mode),
		topProducts(store.id, mode),
		lowStockVariants(store.id),
		shippingCounts(store.id),
		openReturnCount(store.id),
		pendingRefundCount(store.id)
	]);
	return {
		catalog,
		mode,
		sales,
		top,
		lowStock,
		queue: { ...queue, returns: openReturns, refunds: pendingRefunds },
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
