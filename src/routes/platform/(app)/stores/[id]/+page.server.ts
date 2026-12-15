import { error, fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { getStoreForPlatform, setStoreStatus } from '$lib/server/tenant/stores';
import { resendOwnerInvite } from '$lib/server/tenant/onboarding';
import { listActivity } from '$lib/server/platform-ops/activity';
import { storeDisplayHost, storeUrl } from '$lib/server/tenant/urls';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params, url }) => {
	if (!UUID.test(params.id)) error(404, 'Store not found');
	const [detail, activity] = await Promise.all([
		getStoreForPlatform(params.id),
		listActivity({ storeId: params.id, limit: 10 })
	]);
	if (!detail) error(404, 'Store not found');

	return {
		...detail,
		host: storeDisplayHost(detail.store.slug),
		storefrontUrl: storeUrl(url, detail.store.slug),
		onboarded: url.searchParams.get('onboarded'),
		activity: activity.entries
	};
};

export const actions: Actions = {
	resendInvite: async ({ params, locals, url }) => {
		const user = requirePlatformUser(locals);
		if (!UUID.test(params.id)) return fail(404);
		const result = await resendOwnerInvite(params.id, user.id, url);
		if (!result.ok) return fail(400, { message: result.reason, tone: 'warning' as const });
		if (result.delivery === 'sent') {
			return {
				message: 'A new invite is on its way. Earlier links no longer work.',
				tone: 'success' as const
			};
		}
		if (result.delivery === 'saved') {
			return {
				message:
					'A new invite was saved to the dev mailbox (RESEND_API_KEY is not set, so nothing was sent). Open the newest .html file in .mail/ in your browser. Earlier links no longer work.',
				tone: 'info' as const
			};
		}
		return {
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
