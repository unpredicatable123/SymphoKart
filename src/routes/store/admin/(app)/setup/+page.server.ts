import { fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	getProfile,
	readAddress,
	readBusiness,
	saveAddress,
	saveBusiness
} from '$lib/server/tenant/profile';
import { loadSetupFlow } from '$lib/server/flow/workspace';
import type { Actions, PageServerLoad } from './$types';

/** Setup wizard: 1. business details and GST, 2. address and contact. */
export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const profile = await getProfile(store.id);
	// Step 2 needs step 1 saved first.
	const step = url.searchParams.get('step') === '2' && profile ? 2 : 1;
	return { profile, step };
};

export const actions: Actions = {
	business: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const { values, errors } = readBusiness(await request.formData());
		if (Object.keys(errors).length) return fail(400, { business: { values, errors } });
		await saveBusiness(store.id, user.id, values);
		redirect(303, '/admin/setup?step=2');
	},

	address: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const profile = await getProfile(store.id);
		if (!profile) redirect(303, '/admin/setup');
		const { values, errors } = readAddress(await request.formData(), profile.gstin);
		if (Object.keys(errors).length) return fail(400, { address: { values, errors } });
		await saveAddress(store.id, user.id, values, true);
		// On to whatever is still missing, not back to Home.
		const { next } = await loadSetupFlow(store, user.access);
		const to = next && !next.link.blocked ? next.link.href : '/admin';
		redirect(303, `${to}${to.includes('?') ? '&' : '?'}setup=done`);
	}
};
