import { fail, redirect } from '@sveltejs/kit';
import { authenticateMerchant, createMerchantSession } from '$lib/server/identity/merchant';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { audit } from '$lib/server/platform-ops/audit';
import { requireStore, safeNext } from '$lib/server/identity/guards';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.merchantUser)
		redirect(303, safeNext(url.searchParams.get('next'), '/admin', '/admin'));
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, url, locals }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, error: 'Enter your email and password.' });
		}

		const user = await authenticateMerchant(store.id, email, password);
		if (!user) {
			return fail(400, {
				email,
				error: 'That email and password do not match an account for this store.'
			});
		}

		const { token, expiresAt } = await createMerchantSession(store.id, user.id);
		setSessionCookie(cookies, 'merchant', token, expiresAt);
		await audit({
			storeId: store.id,
			actorType: 'merchant',
			actorId: user.id,
			action: 'merchant.signed_in'
		});

		redirect(303, safeNext(url.searchParams.get('next'), '/admin', '/admin'));
	}
};
