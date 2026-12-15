import { fail, redirect } from '@sveltejs/kit';
import { requestMeta } from '$lib/server/identity/platform';
import {
	completePlatformPasswordReset,
	findOpenPasswordReset
} from '$lib/server/identity/platform-account';
import { passwordProblem } from '$lib/server/identity/password';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const reset = await findOpenPasswordReset(params.token);
	return { email: reset?.email ?? null };
};

export const actions: Actions = {
	default: async (event) => {
		if (event.locals.host.kind !== 'platform') return fail(404);
		const reset = await findOpenPasswordReset(event.params.token);
		if (!reset) return fail(410, { error: 'This link has expired or was already used.' });

		const form = await event.request.formData();
		const password = String(form.get('password') ?? '');
		const confirm = String(form.get('confirm') ?? '');

		const errors: Record<string, string> = {};
		const pw = passwordProblem(password);
		if (pw) errors.password = pw;
		else if (password !== confirm) errors.confirm = 'The two passwords do not match.';
		if (Object.keys(errors).length) return fail(400, { errors });

		const ok = await completePlatformPasswordReset(reset, password, requestMeta(event));
		if (!ok) return fail(410, { error: 'This link has expired or was already used.' });

		// No automatic sign-in: the next sign-in still asks for a two-step code.
		redirect(303, '/login?reset=1');
	}
};
