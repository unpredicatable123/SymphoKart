import { fail, redirect } from '@sveltejs/kit';
import { authenticatePlatformUser, createPlatformSession } from '$lib/server/identity/platform';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { audit } from '$lib/server/platform-ops/audit';
import { safeNext } from '$lib/server/identity/guards';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.platformUser) redirect(303, safeNext(url.searchParams.get('next'), '/'));
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, url, locals }) => {
		if (locals.host.kind !== 'platform') return fail(404);

		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, error: 'Enter your email and password.' });
		}

		const user = await authenticatePlatformUser(email, password);
		if (!user) {
			return fail(400, { email, error: 'That email and password do not match an account.' });
		}

		const { token, expiresAt } = await createPlatformSession(user.id);
		setSessionCookie(cookies, 'platform', token, expiresAt);
		await audit({ actorType: 'platform', actorId: user.id, action: 'platform.signed_in' });

		redirect(303, safeNext(url.searchParams.get('next'), '/'));
	}
};
