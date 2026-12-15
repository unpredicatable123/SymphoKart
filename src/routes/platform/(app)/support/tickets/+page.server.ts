import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	listTickets,
	ticketCounts,
	TICKET_FILTERS,
	type TicketFilter
} from '$lib/server/platform-ops/tickets';
import { supportRequestsForTickets } from '$lib/server/platform-ops/support-access';
import { supportAccessActions } from '$lib/server/platform-ops/support-access-actions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const me = requirePlatformUser(locals);
	const show = url.searchParams.get('show') ?? 'open';
	const filter: TicketFilter = (TICKET_FILTERS as readonly string[]).includes(show)
		? (show as TicketFilter)
		: 'open';
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const [tickets, counts] = await Promise.all([
		listTickets({ filter, q, me: me.id }),
		ticketCounts(me.id)
	]);
	const requests = await supportRequestsForTickets(tickets.map((t) => t.id));
	return { tickets, counts, requests, filter, q, meId: me.id, now: Date.now() };
};

/** The Support access panel opens inside the list, so its actions live here too. */
export const actions: Actions = { ...supportAccessActions };
