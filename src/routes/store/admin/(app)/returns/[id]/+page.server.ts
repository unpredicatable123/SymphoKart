import { error, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getReturn } from '$lib/server/commerce/returns';
import type { PageServerLoad } from './$types';

/** Returns are handled on their order's page. Emails link here, so it leads there. */
export const load: PageServerLoad = async ({ locals, params }) => {
	const { store } = requireMerchant(locals);
	const r = await getReturn(store.id, params.id);
	if (!r) error(404, 'Return not found.');
	redirect(303, `/admin/orders/${r.orderId}#return-${r.id}`);
};
