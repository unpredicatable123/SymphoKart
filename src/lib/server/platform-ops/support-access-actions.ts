/**
 * Support access form actions for Sympho Admin, shared by the Tickets list
 * and the ticket page (both render SupportAccessPanel). Every action names
 * its ticket; the store always comes from the ticket, never from the form.
 */
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { getTicket } from './tickets';
import {
	cancelSupportRequest,
	endSupportAccessAsPlatform,
	openSupportVisit,
	requestSupportAccess,
	SupportError
} from './support-access';
import { parseSupportRequest } from '$lib/support-access';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const idFrom = (form: FormData, key: string) => {
	const id = String(form.get(key) ?? '');
	return UUID.test(id) ? id : null;
};

export const supportAccessActions = {
	requestAccess: async ({ locals, request, url }: RequestEvent) => {
		const me = requirePlatformUser(locals);
		const form = await request.formData();
		const ticketId = idFrom(form, 'ticketId');
		const t = ticketId ? await getTicket(ticketId) : null;
		if (!t) return fail(404, { tone: 'danger' as const, message: 'There is no such ticket.' });
		form.set('storeId', t.ticket.storeId);
		const parsed = parseSupportRequest(form);
		if (!parsed.ok)
			return fail(400, { ticketId, accessErrors: parsed.errors, accessValues: parsed.values });
		try {
			const { delivery } = await requestSupportAccess({
				...parsed.value,
				ticketId: t.ticket.id,
				platformUser: me,
				current: url
			});
			return {
				ticketId,
				tone: delivery === 'failed' ? ('warning' as const) : ('success' as const),
				message:
					delivery === 'failed'
						? `Access to ${t.ticket.storeName} requested, but the email to the owner could not be sent. They can still answer it on the ticket in their admin.`
						: `Access to ${t.ticket.storeName} requested. The owner has been emailed and answers on the ticket.`
			};
		} catch (err) {
			if (err instanceof SupportError)
				return fail(409, { ticketId, tone: 'danger' as const, message: err.message });
			throw err;
		}
	},

	cancelAccess: async ({ locals, request }: RequestEvent) => {
		const me = requirePlatformUser(locals);
		const id = idFrom(await request.formData(), 'requestId');
		if (!id || !(await cancelSupportRequest(id, me.id)))
			return fail(409, {
				tone: 'warning' as const,
				message: 'Only your own unanswered requests can be withdrawn.'
			});
		return { tone: 'success' as const, message: 'Access request withdrawn.' };
	},

	endAccess: async ({ locals, request }: RequestEvent) => {
		const me = requirePlatformUser(locals);
		const id = idFrom(await request.formData(), 'requestId');
		if (!id || !(await endSupportAccessAsPlatform(id, me.id)))
			return fail(409, { tone: 'warning' as const, message: 'That access has already ended.' });
		return {
			tone: 'success' as const,
			message: 'Access ended. The owner can see this in their log.'
		};
	},

	/** Plain form post (no enhance): the answer is a redirect to the store's own host. */
	openStore: async ({ locals, request, url }: RequestEvent) => {
		const me = requirePlatformUser(locals);
		const id = idFrom(await request.formData(), 'requestId');
		const to = id ? await openSupportVisit(id, me.id, url) : null;
		if (!to)
			return fail(409, {
				tone: 'warning' as const,
				message: 'That access is not open any more, or it was asked for by someone else.'
			});
		redirect(303, to);
	}
};
