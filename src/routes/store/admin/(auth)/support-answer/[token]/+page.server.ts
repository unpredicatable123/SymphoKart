import { fail } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import {
	approveSupportRequest,
	declineSupportRequest,
	findEmailAnswer
} from '$lib/server/platform-ops/support-access';
import { supportStatus } from '$lib/support-access';
import type { Actions, PageServerLoad } from './$types';

/**
 * The page the Approve and Decline buttons in a support access email open.
 * No sign-in: the signed link proves it came from the owner's inbox (see
 * findEmailAnswer). Opening it changes nothing; only the confirm button
 * does, because mail scanners open every link in an email.
 */
export const load: PageServerLoad = async ({ locals, params, url, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
	const request = await findEmailAnswer(store.id, params.token);
	return {
		storeName: store.name,
		answer: url.searchParams.get('answer') === 'decline' ? 'decline' : 'approve',
		request: request
			? {
					requestedBy: request.requestedBy,
					reason: request.reason,
					durationHours: request.durationHours,
					expiresAt: request.expiresAt,
					declineReason: request.declineReason,
					ticketId: request.ticketId,
					state: supportStatus(request, Date.now())
				}
			: null
	};
};

export const actions: Actions = {
	approve: async ({ locals, params }) => {
		const store = requireStore(locals);
		const request = await findEmailAnswer(store.id, params.token);
		if (!request) return fail(404, { error: 'This link does not work.' });
		const expiresAt = await approveSupportRequest(store.id, request.ownerId, request.id, 'email');
		if (!expiresAt)
			return fail(409, {
				error: 'This request can no longer be approved. It may have been withdrawn or be too old.'
			});
		return { done: 'approved' as const };
	},

	decline: async ({ locals, params, request: req }) => {
		const store = requireStore(locals);
		const request = await findEmailAnswer(store.id, params.token);
		if (!request) return fail(404, { error: 'This link does not work.' });
		const reason =
			String((await req.formData()).get('declineReason') ?? '')
				.replace(/\s+/g, ' ')
				.trim()
				.slice(0, 300) || null;
		if (!(await declineSupportRequest(store.id, request.ownerId, request.id, reason, 'email')))
			return fail(409, { error: 'This request has already been answered or withdrawn.' });
		return { done: 'declined' as const };
	}
};
