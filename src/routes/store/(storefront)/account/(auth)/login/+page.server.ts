import { fail, redirect } from '@sveltejs/kit';
import { authenticateCustomer, createCustomerSession } from '$lib/server/identity/customer';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { requireStore, safeNext } from '$lib/server/identity/guards';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.customerUser) redirect(303, safeNext(url.searchParams.get('next'), '/account'));
	return { reset: url.searchParams.has('reset') };
};

export const actions: Actions = {
	default: async ({ request, cookies, url, locals }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');
		if (!email || !password) return fail(400, { email, error: 'Enter your email and password.' });

		const user = await authenticateCustomer(store.id, email, password);
		if (!user) {
			return fail(400, {
				email,
				error: `That email and password do not match an account at ${store.name}.`
			});
		}
		const { token, expiresAt } = await createCustomerSession(store.id, user.id);
		setSessionCookie(cookies, 'customer', token, expiresAt);
		redirect(303, safeNext(url.searchParams.get('next'), '/account'));
	}
};
