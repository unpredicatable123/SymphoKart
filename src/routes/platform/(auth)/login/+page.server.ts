import { fail, redirect } from '@sveltejs/kit';
import {
	authenticatePlatformUser,
	createPlatformSession,
	requestMeta
} from '$lib/server/identity/platform';
import { isTwoStepEnabled, setLoginChallenge } from '$lib/server/identity/platform-two-step';
import {
	clearAttempts,
	isThrottled,
	recordAttempt,
	throttleMessage
} from '$lib/server/identity/throttle';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { audit } from '$lib/server/platform-ops/audit';
import { safeNext } from '$lib/server/identity/guards';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.platformUser) redirect(303, safeNext(url.searchParams.get('next'), '/'));
	return {
		notice:
			url.searchParams.get('reset') === '1'
				? 'Your password is changed. Sign in with the new one.'
				: url.searchParams.get('expired') === '1'
					? 'That sign-in took too long. Please start again.'
					: null
	};
};

export const actions: Actions = {
	default: async (event) => {
		const { request, cookies, url, locals } = event;
		if (locals.host.kind !== 'platform') return fail(404);

		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, error: 'Enter your email and password.' });
		}

		const meta = requestMeta(event);
		// Checked before the password, so a blocked attacker learns nothing more.
		if (await isThrottled('password', email, meta.ip)) {
			return fail(429, { email, error: throttleMessage('password') });
		}

		const result = await authenticatePlatformUser(email, password);
		if (!result.ok) {
			await Promise.all([
				recordAttempt('password', email, meta.ip),
				audit({
					actorType: 'platform',
					actorId: result.userId,
					action: 'platform.sign_in_failed',
					metadata: { email: email.toLowerCase(), ip: meta.ip }
				})
			]);
			return fail(400, { email, error: 'That email and password do not match an account.' });
		}

		const { user } = result;
		await clearAttempts('password', email);
		const next = safeNext(url.searchParams.get('next'), '/');

		if (await isTwoStepEnabled(user.id)) {
			setLoginChallenge(cookies, user.id);
			redirect(303, `/login/two-step?next=${encodeURIComponent(next)}`);
		}

		const { token, expiresAt } = await createPlatformSession(user.id, meta);
		setSessionCookie(cookies, 'platform', token, expiresAt);
		await audit({
			actorType: 'platform',
			actorId: user.id,
			action: 'platform.signed_in',
			metadata: { ip: meta.ip }
		});

		redirect(303, next);
	}
};
