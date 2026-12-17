import { requireMerchant } from '$lib/server/identity/guards';
import { canAccess } from '$lib/identity/merchant-access';
import { loadSetupFlow, menuFor, setupStepFor, workCounts } from '$lib/server/flow/workspace';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, route, url }) => {
	const { store, user } = requireMerchant(locals);
	const viewer = locals.supportViewer;
	// Reading the address makes this run again on every page, so the counts stay current.
	const step = url.pathname.startsWith('/admin') ? setupStepFor(route.id) : null;
	const [counts, flow] = await Promise.all([
		workCounts(store.id, user.access),
		step && store.status === 'setup' && !viewer && canAccess(user.access, 'setup')
			? loadSetupFlow(store, user.access)
			: null
	]);
	return {
		user,
		now: Date.now(),
		/** The menu this person can use, with the work waiting in each part. */
		nav: menuFor(user.access, counts),
		/** On a setup page of a store that is not open yet: where they are and what comes next. */
		setupBar: flow && step ? { ...flow, current: step } : null,
		/** Set while a SymphoKart team member views the store read-only. */
		support: viewer ? { name: viewer.name, expiresAt: viewer.expiresAt } : null
	};
};
