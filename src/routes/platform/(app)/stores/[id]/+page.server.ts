import { error, fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/guards';
import { getStoreForPlatform, resendOwnerInvite, setStoreStatus } from '$lib/server/stores';
import { storeDisplayHost, storeUrl } from '$lib/server/urls';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params, url }) => {
	if (!UUID.test(params.id)) error(404, 'Store not found');
	const detail = await getStoreForPlatform(params.id);
	if (!detail) error(404, 'Store not found');

	return {
		...detail,
		host: storeDisplayHost(detail.store.slug),
		storefrontUrl: storeUrl(url, detail.store.slug),
		onboarded: url.searchParams.get('onboarded')
	};
};

export const actions: Actions = {
	resendInvite: async ({ params, locals, url }) => {
		const user = requirePlatformUser(locals);
		if (!UUID.test(params.id)) return fail(404);
		const result = await resendOwnerInvite(params.id, user.id, url);
		if (!result.ok) return fail(400, { message: result.reason, tone: 'warning' as const });
		return result.emailed
			? {
					message: 'A new invite is on its way. Earlier links no longer work.',
					tone: 'success' as const
				}
			: {
					message: 'The new invite was created but the email could not be sent. Try again shortly.',
					tone: 'danger' as const
				};
	},

	suspend: async ({ params, locals }) => {
		const user = requirePlatformUser(locals);
		if (!UUID.test(params.id)) return fail(404);
		await setStoreStatus(params.id, 'suspended', user.id);
		return {
			message: 'The store is suspended. Its storefront is offline.',
			tone: 'warning' as const
		};
	},

	reinstate: async ({ params, locals }) => {
		const user = requirePlatformUser(locals);
		if (!UUID.test(params.id)) return fail(404);
		await setStoreStatus(params.id, 'setup', user.id);
		return { message: 'The store is reinstated.', tone: 'success' as const };
	}
};
