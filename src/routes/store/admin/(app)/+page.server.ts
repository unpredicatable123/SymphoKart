import { requireMerchant } from '$lib/server/identity/guards';
import { getProfile } from '$lib/server/tenant/profile';
import { catalogSummary } from '$lib/server/commerce/products';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { shippingCounts } from '$lib/server/commerce/fulfilment';
import { openReturnCount } from '$lib/server/commerce/returns';
import { pendingRefundCount } from '$lib/server/commerce/refunds';
import { lowStockVariants, salesByDay, topProducts } from '$lib/server/commerce/dashboard';
import { AREA_LABEL, can, canAccess, isArea } from '$lib/identity/merchant-access';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	const access = user.access;
	// Each part of Home loads only for roles that can open the section behind it.
	const show = {
		setup: canAccess(access, 'setup'),
		orders: canAccess(access, 'orders'),
		catalog: canAccess(access, 'catalog'),
		sales: can(access, 'sales'),
		refunds: can(access, 'refunds')
	};

	const denied = url.searchParams.get('denied');
	const deniedLabel = isArea(denied) ? AREA_LABEL[denied] : denied === 'page' ? 'that page' : null;

	const [profile, catalog, razorpay] = await Promise.all([
		show.setup ? getProfile(store.id) : null,
		show.setup || show.catalog ? catalogSummary(store.id) : null,
		show.setup || show.sales ? getRazorpayConnection(store.id) : null
	]);
	// Sales in the mode the store takes payments in now, so test money never mixes with real money.
	const mode = razorpay?.mode ?? 'live';
	const [sales, top, lowStock, queue, openReturns, pendingRefunds] = await Promise.all([
		show.sales ? salesByDay(store.id, mode) : null,
		show.sales ? topProducts(store.id, mode) : null,
		show.catalog ? lowStockVariants(store.id) : null,
		show.orders ? shippingCounts(store.id) : null,
		show.orders ? openReturnCount(store.id) : null,
		show.refunds ? pendingRefundCount(store.id) : null
	]);
	return {
		show,
		denied: deniedLabel,
		catalog,
		mode,
		sales,
		top,
		lowStock,
		queue: queue ? { ...queue, returns: openReturns ?? 0, refunds: pendingRefunds ?? 0 } : null,
		setup: show.setup
			? {
					business: !!profile?.completedAt,
					businessStarted: !!profile,
					products: (catalog?.active ?? 0) > 0,
					hasProducts: (catalog?.products ?? 0) > 0,
					payments: !!razorpay,
					paymentsMode: razorpay?.mode ?? null
				}
			: null
	};
};
