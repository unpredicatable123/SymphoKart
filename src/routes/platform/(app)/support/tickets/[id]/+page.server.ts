import { error, fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	getTicket,
	platformReply,
	teamMembers,
	updateTicket
} from '$lib/server/platform-ops/tickets';
import { ticketSupportRequests } from '$lib/server/platform-ops/support-access';
import { supportAccessActions } from '$lib/server/platform-ops/support-access-actions';
import { isTicketPriority, isTicketStatus, parseReply } from '$lib/tickets';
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
	const [access, team] = await Promise.all([
		ticketSupportRequests(t.ticket.storeId, t.ticket.id),
		teamMembers()
	]);
	return {
		...t,
		access,
		team,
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
		const resolve = form.get('resolve') === 'on';
		const sent = await platformReply({
			id: (await ticketOr404(params.id)).ticket.id,
			platformUser: me,
			body: parsed.body,
			resolve,
			current: url
		});
		return {
			tone: sent === 'failed' ? ('warning' as const) : ('success' as const),
			message:
				sent === 'failed'
					? 'Reply saved, but the email to the merchant could not be sent. They will see it in Help.'
					: resolve
						? 'Reply sent and the ticket marked resolved.'
						: 'Reply sent. The merchant has been emailed.'
		};
	},

	update: async ({ locals, params, request }) => {
		const me = requirePlatformUser(locals);
		const form = await request.formData();
		const status = form.get('status');
		const priority = form.get('priority');
		const assignee = String(form.get('assignee') ?? '');
		if (
			!isTicketStatus(status) ||
			!isTicketPriority(priority) ||
			(assignee && !UUID.test(assignee))
		)
			return fail(400, {
				tone: 'danger' as const,
				message: 'Choose a status, priority and owner.'
			});
		const ok = await updateTicket((await ticketOr404(params.id)).ticket.id, me.id, {
			status,
			priority,
			assignee: assignee || null
		});
		if (!ok) error(404, 'There is no such ticket.');
		return { tone: 'success' as const, message: 'Ticket updated.' };
	},

	...supportAccessActions
};
