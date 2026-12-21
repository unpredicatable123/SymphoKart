/**
 * Support access form actions for Sympho Admin, shared by the Tickets list
 * and the ticket page (both render SupportAccessPanel). Every action names
 * its ticket; the store always comes from the ticket, never from the form.
 */
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { getTicket, resolveTicket } from './tickets';
import {
	cancelSupportRequest,
	extendSupportAccess,
	openSupportVisit,
	requestSupportAccess,
	SupportError
} from './support-access';
import { parseSupportRequest, SUPPORT_DURATIONS, type SupportDuration } from '$lib/support-access';
import { formatDateTime } from '$lib/format';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const idFrom = (form: FormData, key: string) => {
	const id = String(form.get(key) ?? '');
	return UUID.test(id) ? id : null;
};

/** What the merchant is told when access ends because the problem is fixed. */
const RESOLVED_NOTE =
	'The problem you raised has been fixed and checked in your store. Our support access to your store has ended.';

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

	/**
	 * The issue is fixed: one click ends access early and resolves the ticket.
	 * Nothing more is asked; the ticket closes for both sides and the merchant
	 * is emailed the problem they raised and that it is fixed (resolveTicket
	 * ends every access on the ticket).
	 */
	endAndResolve: async ({ locals, request, url }: RequestEvent) => {
		const me = requirePlatformUser(locals);
		const ticketId = idFrom(await request.formData(), 'ticketId');
		if (!ticketId)
			return fail(404, { tone: 'danger' as const, message: 'There is no such ticket.' });
		const note = RESOLVED_NOTE;
		const result = await resolveTicket({ id: ticketId, platformUser: me, note, current: url });
		if (!result) return fail(404, { tone: 'danger' as const, message: 'There is no such ticket.' });
		if (result.delivery === 'already')
			return { tone: 'info' as const, message: 'This ticket is already resolved.' };
		return result.delivery === 'failed'
			? {
					tone: 'warning' as const,
					resend: true,
					message:
						'Access ended and the ticket is resolved, but the email could not be sent. Resend it from the ticket.'
				}
			: {
					tone: 'success' as const,
					message: 'Access ended, the ticket is resolved and the merchant has been emailed.'
				};
	},

	/** More time on access the owner approved: starts at once, and the owner is emailed. */
	extendAccess: async ({ locals, request, url }: RequestEvent) => {
		const me = requirePlatformUser(locals);
		const form = await request.formData();
		const id = idFrom(form, 'requestId');
		const hours = Number(form.get('hours'));
		if (!id || !(SUPPORT_DURATIONS as readonly number[]).includes(hours))
			return fail(400, { tone: 'danger' as const, message: 'Choose how much time to add.' });
		const result = await extendSupportAccess({
			id,
			platformUser: me,
			hours: hours as SupportDuration,
			current: url
		});
		if (!result)
			return fail(409, {
				tone: 'warning' as const,
				message: 'That access has ended. Ask the owner again for new access.'
			});
		const until = formatDateTime(result.until);
		return result.delivery === 'failed'
			? {
					tone: 'warning' as const,
					message: `Access extended until ${until}, but the email to the owner could not be sent.`
				}
			: {
					tone: 'success' as const,
					message: `Access extended until ${until}. The owner has been emailed.`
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
