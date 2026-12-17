import { requireMerchant } from '$lib/server/identity/guards';
import { catalogSummary } from '$lib/server/commerce/products';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { pendingRefundCount } from '$lib/server/commerce/refunds';
import { lowStockVariants, salesByDay, topProducts } from '$lib/server/commerce/dashboard';
import { pendingSupportCount } from '$lib/server/platform-ops/support-access';
import { answeredTicketCount } from '$lib/server/platform-ops/tickets';
import { subscriptionNotice } from '$lib/server/billing/renewals';
import { homeTasks } from '$lib/server/flow/tasks';
import { loadSetupFlow, workCounts } from '$lib/server/flow/workspace';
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

	const [flow, catalog, razorpay, work] = await Promise.all([
		// A suspended store needs its subscription renewed first, not setting up.
		show.setup && store.status !== 'suspended' ? loadSetupFlow(store, access) : null,
		show.catalog ? catalogSummary(store.id) : null,
		show.sales ? getRazorpayConnection(store.id) : null,
		workCounts(store.id, access)
	]);
	// Sales in the mode the store takes payments in now, so test money never mixes with real money.
	const mode = razorpay?.mode ?? 'live';
	const [sales, top, lowStock, pendingRefunds] = await Promise.all([
		show.sales ? salesByDay(store.id, mode) : null,
		show.sales ? topProducts(store.id, mode) : null,
		show.catalog ? lowStockVariants(store.id) : null,
		show.refunds ? pendingRefundCount(store.id) : 0
	]);
	// Only the owner answers SymphoKart support requests (core rule 5).
	const supportRequests =
		access === 'owner' && !locals.supportViewer ? await pendingSupportCount(store.id) : 0;
	const ticketReplies = canAccess(access, 'help') ? await answeredTicketCount(store.id) : 0;
	// SymphoKart's bill: only the owner sees it and renews.
	const billing =
		canAccess(access, 'subscription') &&
		!locals.supportViewer &&
		store.status !== 'awaiting_payment'
			? await subscriptionNotice(store.id)
			: null;
	return {
		billing,
		isOwner: access === 'owner',
		denied: deniedLabel,
		catalog,
		mode,
		sales,
		top,
		lowStock,
		pendingRefunds,
		/** Work waiting for this person, most urgent first, each with its link. */
		tasks: homeTasks({
			supportRequests,
			ticketReplies,
			orders: show.orders ? work : null,
			outOfStock: show.catalog ? work.outOfStock : null
		}),
		/** What is left before the store can open; null once it has. */
		setup: flow && !flow.complete ? flow : null
	};
};
