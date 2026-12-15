import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	getProfile,
	readAddress,
	readBusiness,
	saveAddress,
	saveBusiness
} from '$lib/server/tenant/profile';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	return { profile: await getProfile(store.id) };
};

export const actions: Actions = {
	business: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const { values, errors } = readBusiness(await request.formData());
		if (Object.keys(errors).length) return fail(400, { business: { values, errors } });

		// A new GSTIN must agree with the saved address's state.
		const profile = await getProfile(store.id);
		if (
			values.gstRegistered &&
			profile?.stateCode &&
			values.gstin.slice(0, 2) !== profile.stateCode
		) {
			return fail(400, {
				business: {
					values,
					errors: {
						gstin:
							'This GSTIN is registered in a different state from your business address. Update the address first, or check the GSTIN.'
					}
				}
			});
		}
		await saveBusiness(store.id, user.id, values);
		return { saved: 'business' as const };
	},

	address: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const profile = await getProfile(store.id);
		if (!profile) return fail(400, { address: { message: 'Save your business details first.' } });
		const { values, errors } = readAddress(await request.formData(), profile.gstin);
		if (Object.keys(errors).length) return fail(400, { address: { values, errors } });
		await saveAddress(store.id, user.id, values, !profile.completedAt);
		return { saved: 'address' as const };
	}
};
