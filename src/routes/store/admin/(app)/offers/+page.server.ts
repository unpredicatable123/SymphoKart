import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { listOffers, setOfferActive } from '$lib/server/offers/offers';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	return { offers: await listOffers(store.id) };
};

export const actions: Actions = {
	toggle: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const active = form.get('active') === 'true';
		if (!(await setOfferActive(store.id, user.id, id, active)))
			return fail(404, { error: 'That offer was not found.' });
		return { done: active ? 'Offer switched on.' : 'Offer switched off.' };
	}
};
