import { fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { offerPickables, saveOffer } from '$lib/server/offers/offers';
import { readOfferForm } from '$lib/commerce/offers';
import { valuesFromForm, valuesFromOffer } from '../form-values';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	return { pickables: await offerPickables(store.id), initial: valuesFromOffer(null) };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const { value, errors, ok } = readOfferForm(form);
		if (!ok) return fail(400, { errors, values: valuesFromForm(form) });
		const result = await saveOffer(store.id, user.id, null, value);
		if (!result.ok)
			return fail(400, {
				errors: { [result.field ?? 'form']: result.error },
				values: valuesFromForm(form)
			});
		redirect(303, '/admin/offers?saved=1');
	}
};
