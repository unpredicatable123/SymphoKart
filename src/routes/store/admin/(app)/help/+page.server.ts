import { fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { createTicket, listStoreTickets } from '$lib/server/platform-ops/tickets';
import { parseNewTicket } from '$lib/tickets';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	return { tickets: await listStoreTickets(store.id), now: Date.now() };
};

export const actions: Actions = {
	create: async ({ locals, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const parsed = parseNewTicket(await request.formData());
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: parsed.values });
		const { id } = await createTicket(store, user, parsed.value, url);
		redirect(303, `/admin/help/${id}?new=1`);
	}
};
