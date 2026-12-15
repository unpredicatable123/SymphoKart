import { fail, redirect } from '@sveltejs/kit';
import { completePasswordReset, findOpenReset } from '$lib/server/identity/customer';
import { passwordProblem } from '$lib/server/identity/password';
import { requireStore } from '$lib/server/identity/guards';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	return { valid: !!(await findOpenReset(store.id, params.token)) };
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const store = requireStore(locals);
		const reset = await findOpenReset(store.id, params.token);
		if (!reset)
			return fail(400, { error: 'This link has expired or was already used. Ask for a new one.' });
		const form = await request.formData();
		const password = String(form.get('password') ?? '');
		const problem = passwordProblem(password);
		if (problem) return fail(400, { error: problem });
		if (password !== String(form.get('confirm') ?? ''))
			return fail(400, { error: 'The two passwords do not match.' });
		await completePasswordReset(store.id, reset, password);
		redirect(303, '/account/login?reset=1');
	}
};
