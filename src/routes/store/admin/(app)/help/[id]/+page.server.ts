import { error, fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getStoreTicket, merchantReply, merchantResolve } from '$lib/server/platform-ops/tickets';
import {
	approveSupportRequest,
	closeTicketSupportAccess,
	declineSupportRequest,
	endSupportAccessAsMerchant,
	ticketSupportRequests
} from '$lib/server/platform-ops/support-access';
import { parseReply } from '$lib/tickets';
import { formatDateTime } from '$lib/format';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ticket, only ever from the host's store. */
async function ticketOr404(storeId: string, id: string) {
	const t = UUID.test(id) ? await getStoreTicket(storeId, id) : null;
	if (!t) error(404, 'There is no such ticket.');
	return t;
}

/** Only the store owner lets SymphoKart in (core rule 5). */
function owner(locals: App.Locals) {
	const { store, user } = requireMerchant(locals);
	if (user.access !== 'owner' || locals.supportViewer)
		error(403, 'Only the store owner can answer support access requests.');
	return { store, user };
}

const requestId = (form: FormData) => {
	const id = String(form.get('requestId') ?? '');
	return UUID.test(id) ? id : null;
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { store, user } = requireMerchant(locals);
	const t = await ticketOr404(store.id, params.id);
	return {
		...t,
		access: await ticketSupportRequests(store.id, t.ticket.id),
		isOwner: user.access === 'owner',
		created: url.searchParams.has('new'),
		now: Date.now()
	};
};

export const actions: Actions = {
	reply: async ({ locals, params, request, url }) => {
		const { store, user } = requireMerchant(locals);
		const parsed = parseReply(await request.formData());
		if (!parsed.ok) return fail(400, { replyError: parsed.error, body: parsed.body });
		const { ticket } = await ticketOr404(store.id, params.id);
		await merchantReply(store, user, ticket.id, parsed.body, url);
		return { tone: 'success' as const, message: 'Reply sent to SymphoKart.' };
	},

	resolve: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		const { ticket } = await ticketOr404(store.id, params.id);
		await merchantResolve(store.id, user.id, ticket.id);
		// Resolved means SymphoKart no longer needs to look inside the store.
		const closed = await closeTicketSupportAccess(store.id, ticket.id, user.id);
		return {
			tone: 'success' as const,
			message: closed
				? 'Marked as resolved, and SymphoKart’s access to your store has ended.'
				: 'Marked as resolved. Reply any time to open it again.'
		};
	},

	approve: async ({ locals, request }) => {
		const { store, user } = owner(locals);
		const id = requestId(await request.formData());
		const expiresAt = id ? await approveSupportRequest(store.id, user.id, id) : null;
		if (!expiresAt)
			return fail(409, {
				tone: 'warning' as const,
				message: 'That request can no longer be approved. It may have been withdrawn or be too old.'
			});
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
		if (!id || !(await declineSupportRequest(store.id, user.id, id, reason)))
			return fail(409, {
				tone: 'warning' as const,
				message: 'That request has already been answered or withdrawn.'
			});
		return {
			tone: 'success' as const,
			message: 'Declined. SymphoKart support cannot view your store.'
		};
	},

	endAccess: async ({ locals, request }) => {
		const { store, user } = owner(locals);
		const id = requestId(await request.formData());
		if (!id || !(await endSupportAccessAsMerchant(store.id, user.id, id)))
			return fail(409, { tone: 'warning' as const, message: 'That access has already ended.' });
		return {
			tone: 'success' as const,
			message: 'Access ended. SymphoKart support is signed out of your store straight away.'
		};
	}
};
