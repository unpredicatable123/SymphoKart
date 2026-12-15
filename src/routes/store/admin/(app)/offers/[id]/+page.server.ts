import { error, fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { deleteOffer, getOffer, offerPickables, saveOffer } from '$lib/server/offers/offers';
import { readOfferForm } from '$lib/commerce/offers';
import { valuesFromForm, valuesFromOffer } from '../form-values';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store } = requireMerchant(locals);
	const offer = await getOffer(store.id, params.id);
	if (!offer) error(404, 'This offer was not found.');
	return { offer, pickables: await offerPickables(store.id), initial: valuesFromOffer(offer) };
};

export const actions: Actions = {
	save: async ({ locals, request, params }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const { value, errors, ok } = readOfferForm(form);
		if (!ok) return fail(400, { errors, values: valuesFromForm(form) });
		const result = await saveOffer(store.id, user.id, params.id, value);
		if (!result.ok)
			return fail(400, {
				errors: { [result.field ?? 'form']: result.error },
				values: valuesFromForm(form)
			});
		redirect(303, '/admin/offers?saved=1');
	},
	delete: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		const result = await deleteOffer(store.id, user.id, params.id);
		if (!result.ok) return fail(400, { deleteError: result.error });
		redirect(303, '/admin/offers?deleted=1');
	}
};
