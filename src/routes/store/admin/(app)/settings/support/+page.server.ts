import { error, fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	approveSupportRequest,
	declineSupportRequest,
	endSupportAccessAsMerchant,
	storeSupportRequests,
	supportLog
} from '$lib/server/platform-ops/support-access';
import { formatDateTime } from '$lib/format';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only the store owner decides who from SymphoKart may look inside (core rule 5). */
function owner(locals: App.Locals) {
	const { store, user } = requireMerchant(locals);
	if (user.access !== 'owner' || locals.supportViewer)
		error(403, 'Only the store owner can do this.');
	return { store, user };
}

const requestId = (form: FormData) => {
	const id = String(form.get('requestId') ?? '');
	return UUID.test(id) ? id : null;
};

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = owner(locals);
	const [requests, log] = await Promise.all([storeSupportRequests(store.id), supportLog(store.id)]);
	return { requests, log, now: Date.now() };
};

export const actions: Actions = {
	approve: async ({ locals, request }) => {
		const { store, user } = owner(locals);
		const id = requestId(await request.formData());
		const expiresAt = id ? await approveSupportRequest(store.id, user.id, id) : null;
		if (!expiresAt) {
			return fail(409, {
				tone: 'warning' as const,
				message: 'That request can no longer be approved. It may have been cancelled or be too old.'
			});
		}
		return {
			tone: 'success' as const,
			message: `Approved. SymphoKart support can view your store read-only until ${formatDateTime(expiresAt)}.`
		};
	},

	decline: async ({ locals, request }) => {
		const { store, user } = owner(locals);
		const form = await request.formData();
		const id = requestId(form);
		const reason =
			String(form.get('declineReason') ?? '')
				.replace(/\s+/g, ' ')
				.trim()
				.slice(0, 300) || null;
		if (!id || !(await declineSupportRequest(store.id, user.id, id, reason))) {
			return fail(409, {
				tone: 'warning' as const,
				message: 'That request has already been answered or withdrawn.'
			});
		}
		return {
			tone: 'success' as const,
			message: 'Declined. SymphoKart support cannot view your store.'
		};
	},

	end: async ({ locals, request }) => {
		const { store, user } = owner(locals);
		const id = requestId(await request.formData());
		if (!id || !(await endSupportAccessAsMerchant(store.id, user.id, id))) {
			return fail(409, { tone: 'warning' as const, message: 'That access has already ended.' });
		}
		return {
			tone: 'success' as const,
			message: 'Access ended. SymphoKart support is signed out of your store straight away.'
		};
	}
};
