/**
 * "Resend link" and "Delete" for stores whose owner has not accepted the
 * invite. Shared by the dashboard, the stores list and the store page, so
 * the three always behave the same.
 */
import { fail, type RequestEvent } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { deletePendingStore, resendOwnerInvite } from './onboarding';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tone = 'success' | 'info' | 'warning' | 'danger';
const msg = (tone: Tone, message: string) => ({ tone, message });

export async function resendLink(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));

	const result = await resendOwnerInvite(storeId, user.id, event.url);
	if (!result.ok) return fail(400, msg('warning', result.reason));
	if (result.delivery === 'failed') {
		return fail(
			502,
			msg('danger', 'A new link was created, but the email could not be sent. Try again shortly.')
		);
	}
	return result.delivery === 'saved'
		? msg(
				'info',
				'New link saved to the dev mailbox (.mail/), because RESEND_API_KEY is not set. Earlier links no longer work.'
			)
		: msg('success', 'A new link is on its way. Earlier links no longer work.');
}

export async function deleteStore(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));
	const result = await deletePendingStore(storeId, user.id);
	if (!result.ok) return fail(400, msg('warning', result.reason));
	return {
		...msg('success', `${result.name} was deleted. Its address is free again.`),
		deleted: true
	};
}

const storeIdFrom = async (event: RequestEvent) =>
	String((await event.request.formData()).get('storeId') ?? '');

/** Form actions for list pages, where the store id comes from the form. */
export const pendingStoreActions = {
	resendInvite: async (event: RequestEvent) => resendLink(event, await storeIdFrom(event)),
	deleteStore: async (event: RequestEvent) => deleteStore(event, await storeIdFrom(event))
};
