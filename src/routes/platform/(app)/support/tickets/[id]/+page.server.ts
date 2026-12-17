import { error, fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	getTicket,
	platformReply,
	reopenTicket,
	resendResolution,
	resolveTicket
} from '$lib/server/platform-ops/tickets';
import { ticketSupportRequests } from '$lib/server/platform-ops/support-access';
import { supportAccessActions } from '$lib/server/platform-ops/support-access-actions';
import { MESSAGE_MAX, parseReply } from '$lib/tickets';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ticketOr404(id: string) {
	const t = UUID.test(id) ? await getTicket(id) : null;
	if (!t) error(404, 'There is no such ticket.');
	return t;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const me = requirePlatformUser(locals);
	const t = await ticketOr404(params.id);
	const access = await ticketSupportRequests(t.ticket.storeId, t.ticket.id);
	return {
		...t,
		access,
		meId: me.id,
		/** From the list's Support access button: open the request form. */
		askAccess: url.searchParams.has('access'),
		now: Date.now()
	};
};

export const actions: Actions = {
	reply: async ({ locals, params, request, url }) => {
		const me = requirePlatformUser(locals);
		const form = await request.formData();
		const parsed = parseReply(form);
		if (!parsed.ok) return fail(400, { replyError: parsed.error, body: parsed.body });
		const sent = await platformReply({
			id: (await ticketOr404(params.id)).ticket.id,
			platformUser: me,
			body: parsed.body,
			current: url
		});
		return {
			tone: sent === 'failed' ? ('warning' as const) : ('success' as const),
			message:
				sent === 'failed'
					? 'Reply saved, but the email to the merchant could not be sent. They will see it in Help.'
					: 'Reply sent. The merchant has been emailed.'
		};
	},

	/** Close the ticket with what was fixed, and email the merchant. */
	resolve: async ({ locals, params, request, url }) => {
		const me = requirePlatformUser(locals);
		const note = String((await request.formData()).get('note') ?? '').trim();
		if (note.length < 3 || note.length > MESSAGE_MAX)
			return fail(400, {
				resolveError: `Say what was fixed (3 to ${MESSAGE_MAX} characters).`,
				note
			});
		const result = await resolveTicket({
			id: (await ticketOr404(params.id)).ticket.id,
			platformUser: me,
			note,
			current: url
		});
		if (!result) error(404, 'There is no such ticket.');
		if (result.delivery === 'already')
			return { tone: 'info' as const, message: 'This ticket is already resolved.' };
		const access = result.accessEnded ? ' Support access to the store has ended.' : '';
		return result.delivery === 'failed'
			? {
					tone: 'warning' as const,
					resend: true,
					message: `Resolved, but the email could not be sent. Resend it below.${access}`
				}
			: {
					tone: 'success' as const,
					message: `Resolved and the merchant emailed.${access}`
				};
	},

	resend: async ({ locals, params, url }) => {
		const me = requirePlatformUser(locals);
		const delivery = await resendResolution({
			id: (await ticketOr404(params.id)).ticket.id,
			platformUser: me,
			current: url
		});
		if (!delivery) return fail(400, { tone: 'danger' as const, message: 'Nothing to resend.' });
		return delivery === 'failed'
			? {
					tone: 'warning' as const,
					resend: true,
					message: 'The email could not be sent. Try again shortly.'
				}
			: { tone: 'success' as const, message: 'Resolution email sent again.' };
	},

	reopen: async ({ locals, params }) => {
		const me = requirePlatformUser(locals);
		await reopenTicket((await ticketOr404(params.id)).ticket.id, me.id);
		return { tone: 'success' as const, message: 'Ticket reopened.' };
	},

	...supportAccessActions
};
