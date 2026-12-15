import { fail } from '@sveltejs/kit';
import { requireCustomer } from '$lib/server/identity/guards';
import { changeCustomerPassword, updateCustomerProfile } from '$lib/server/identity/customer';
import { readSessionCookie } from '$lib/server/identity/cookies';
import { passwordProblem } from '$lib/server/identity/password';
import { normalisePhone } from '$lib/tenant/gst';
import type { Actions } from './$types';

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		const { store, user } = requireCustomer(locals);
		const form = await request.formData();
		const name = String(form.get('name') ?? '')
			.trim()
			.slice(0, 100);
		const rawPhone = String(form.get('phone') ?? '').trim();
		const phone = rawPhone ? normalisePhone(rawPhone) : null;
		if (name.length < 2) return fail(400, { profileError: 'Enter your name.' });
		if (rawPhone && !phone)
			return fail(400, {
				profileError: 'Enter a 10-digit Indian mobile number, or leave it empty.'
			});
		await updateCustomerProfile(store.id, user.id, { name, phone });
		return { profileSaved: true };
	},

	password: async ({ locals, request, cookies }) => {
		const { store, user } = requireCustomer(locals);
		const token = readSessionCookie(cookies, 'customer');
		if (!token) return fail(401, { passwordError: 'Sign in again to change your password.' });
		const form = await request.formData();
		const current = String(form.get('current') ?? '');
		const next = String(form.get('password') ?? '');
		const problem = passwordProblem(next);
		if (problem) return fail(400, { passwordError: problem });
		if (next !== String(form.get('confirm') ?? ''))
			return fail(400, { passwordError: 'The two new passwords do not match.' });
		if (!(await changeCustomerPassword(store.id, user.id, token, current, next)))
			return fail(400, { passwordError: 'Your current password is not right.' });
		return { passwordSaved: true };
	}
};
