import { fail, redirect } from '@sveltejs/kit';
import { createCustomerSession, registerCustomer } from '$lib/server/identity/customer';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { passwordProblem } from '$lib/server/identity/password';
import { requireStore, safeNext } from '$lib/server/identity/guards';
import { normalisePhone } from '$lib/tenant/gst';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.customerUser) redirect(303, safeNext(url.searchParams.get('next'), '/account'));
	return {};
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const actions: Actions = {
	default: async ({ request, cookies, url, locals }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const values = {
			name: String(form.get('name') ?? '')
				.trim()
				.slice(0, 100),
			email: String(form.get('email') ?? '')
				.trim()
				.slice(0, 254),
			phone: String(form.get('phone') ?? '').trim()
		};
		const password = String(form.get('password') ?? '');
		const errors: Record<string, string> = {};
		if (values.name.length < 2) errors.name = 'Enter your name.';
		if (!EMAIL.test(values.email)) errors.email = 'Enter a valid email address.';
		const phone = values.phone ? normalisePhone(values.phone) : null;
		if (values.phone && !phone)
			errors.phone = 'Enter a 10-digit Indian mobile number, or leave it empty.';
		const pw = passwordProblem(password);
		if (pw) errors.password = pw;
		if (Object.keys(errors).length) return fail(400, { values, errors });

		const result = await registerCustomer(store.id, { ...values, phone, password });
		if (!result.ok) {
			return fail(400, {
				values,
				errors: { email: 'There is already an account with this email. Sign in instead.' }
			});
		}
		const { token, expiresAt } = await createCustomerSession(store.id, result.id);
		setSessionCookie(cookies, 'customer', token, expiresAt);
		redirect(303, safeNext(url.searchParams.get('next'), '/account'));
	}
};
