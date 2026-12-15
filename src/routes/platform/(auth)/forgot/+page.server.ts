import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { requestMeta } from '$lib/server/identity/platform';
import { requestPlatformPasswordReset } from '$lib/server/identity/platform-account';
import { isThrottled, recordAttempt, throttleMessage } from '$lib/server/identity/throttle';
import type { Actions, PageServerLoad } from './$types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const load: PageServerLoad = ({ locals }) => {
	if (locals.platformUser) redirect(303, '/account');
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		if (event.locals.host.kind !== 'platform') return fail(404);
		const email = String((await event.request.formData()).get('email') ?? '').trim();
		if (!EMAIL.test(email)) return fail(400, { email, error: 'Enter a valid email address.' });

		const meta = requestMeta(event);
		if (await isThrottled('reset_request', email, meta.ip)) {
			return fail(429, { email, error: throttleMessage('reset_request') });
		}
		await recordAttempt('reset_request', email, meta.ip);
		await requestPlatformPasswordReset(email, meta, event.url);

		// The same answer whether or not the account exists.
		return { sent: true, email, devMailbox: dev };
	}
};
