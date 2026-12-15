import { fail } from '@sveltejs/kit';
import { requireCustomer } from '$lib/server/identity/guards';
import {
	addAddress,
	deleteAddress,
	listAddresses,
	MAX_ADDRESSES,
	setDefaultAddress,
	updateAddress
} from '$lib/server/commerce/addresses';
import { readAddressForm } from '$lib/commerce/checkout-input';
import { STATES } from '$lib/tenant/gst';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store, user } = requireCustomer(locals);
	return {
		addresses: await listAddresses(store.id, user.id),
		max: MAX_ADDRESSES,
		states: STATES.filter((s) => Number(s.code) <= 38).map((s) => ({
			value: s.code,
			label: s.name
		}))
	};
};

export const actions: Actions = {
	save: async ({ locals, request }) => {
		const { store, user } = requireCustomer(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const makeDefault = form.get('isDefault') === 'on';
		const { values, errors, ok } = readAddressForm(form);
		if (!ok) return fail(400, { id, values, errors, error: null as string | null });
		if (id) {
			if (!(await updateAddress(store.id, user.id, id, values, makeDefault)))
				return fail(404, { id, values, errors: {}, error: 'That address was not found.' });
			return { saved: 'Address updated.' };
		}
		const result = await addAddress(store.id, user.id, values, makeDefault);
		if (!result.ok) return fail(400, { id, values, errors: {}, error: result.error });
		return { saved: 'Address saved.' };
	},

	makeDefault: async ({ locals, request }) => {
		const { store, user } = requireCustomer(locals);
		const id = String((await request.formData()).get('id') ?? '');
		if (!(await setDefaultAddress(store.id, user.id, id)))
			return fail(404, { listError: 'That address was not found.' });
		return { saved: 'Default address changed.' };
	},

	remove: async ({ locals, request }) => {
		const { store, user } = requireCustomer(locals);
		const id = String((await request.formData()).get('id') ?? '');
		if (!(await deleteAddress(store.id, user.id, id)))
			return fail(404, { listError: 'That address was not found.' });
		return { saved: 'Address removed.' };
	}
};
