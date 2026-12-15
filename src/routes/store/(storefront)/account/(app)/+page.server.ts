import { fail } from '@sveltejs/kit';
import { requireCustomer } from '$lib/server/identity/guards';
import { updateCustomerProfile } from '$lib/server/identity/customer';
import { listCustomerOrders } from '$lib/server/commerce/orders';
import { normalisePhone } from '$lib/tenant/gst';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store, user } = requireCustomer(locals);
	return { me: user, orders: await listCustomerOrders(store.id, user.id) };
};

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		const { store, user } = requireCustomer(locals);
		const form = await request.formData();
		const name = String(form.get('name') ?? '')
			.trim()
			.slice(0, 100);
		const rawPhone = String(form.get('phone') ?? '').trim();
		const phone = rawPhone ? normalisePhone(rawPhone) : null;
		if (name.length < 2) return fail(400, { error: 'Enter your name.' });
		if (rawPhone && !phone)
			return fail(400, { error: 'Enter a 10-digit Indian mobile number, or leave it empty.' });
		await updateCustomerProfile(store.id, user.id, { name, phone });
		return { saved: true };
	}
};
