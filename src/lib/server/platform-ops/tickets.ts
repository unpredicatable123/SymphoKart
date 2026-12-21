/**
 * Support tickets. Merchants raise and answer them from Help in their admin
 * (every query filtered by the host's store); the SymphoKart team works them
 * in Sympho Admin → Tickets, across stores. A ticket holds only what the
 * merchant writes; looking inside the store needs support access, which the
 * team asks for from the ticket.
 */
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import {
	merchantUsers,
	platformUsers,
	stores,
	supportTickets,
	ticketMessages
} from '$lib/server/db/schema';
import { auditInsert } from './audit';
import { closeTicketSupportAccess } from './support-access';
import { sendEmail } from '$lib/server/communication/email';
import {
	ticketAlertEmail,
	ticketReplyEmail,
	ticketResolvedEmail
} from '$lib/server/communication/templates';
import { platformUrl, rootUrl, storeUrl } from '$lib/server/tenant/urls';
import { ticketRef, type TicketCategory } from '$lib/tickets';

const author = alias(merchantUsers, 'ticket_author');
const assignee = alias(platformUsers, 'ticket_assignee');

const ticketColumns = {
	id: supportTickets.id,
	number: supportTickets.number,
	storeId: supportTickets.storeId,
	subject: supportTickets.subject,
	category: supportTickets.category,
	status: supportTickets.status,
	priority: supportTickets.priority,
	createdAt: supportTickets.createdAt,
	lastMessageAt: supportTickets.lastMessageAt,
	resolvedAt: supportTickets.resolvedAt,
	merchantSeenAt: supportTickets.merchantSeenAt,
	authorName: author.name,
	authorEmail: author.email,
	assignedPlatformUserId: supportTickets.assignedPlatformUserId,
	assigneeName: assignee.name,
	messageCount: sql<number>`(select count(*)::int from ${ticketMessages} where ${ticketMessages.storeId} = ${supportTickets.storeId} and ${ticketMessages.ticketId} = ${supportTickets.id})`
};

function ticketQuery() {
	return db
		.select({ ...ticketColumns, storeName: stores.name, storeSlug: stores.slug })
		.from(supportTickets)
		.innerJoin(stores, eq(stores.id, supportTickets.storeId))
		.innerJoin(
			author,
			and(
				eq(author.storeId, supportTickets.storeId),
				eq(author.id, supportTickets.createdByMerchantUserId)
			)
		)
		.leftJoin(assignee, eq(assignee.id, supportTickets.assignedPlatformUserId))
		.$dynamic();
}

export type TicketRow = Awaited<ReturnType<typeof listStoreTickets>>[number];

const msgMerchant = alias(merchantUsers, 'msg_merchant');

async function messagesOf(storeId: string, ticketId: string) {
	return db
		.select({
			id: ticketMessages.id,
			authorType: ticketMessages.authorType,
			authorName: sql<
				string | null
			>`case when ${ticketMessages.authorType} = 'platform' then ${platformUsers.name} else ${msgMerchant.name} end`,
			body: ticketMessages.body,
			createdAt: ticketMessages.createdAt
		})
		.from(ticketMessages)
		.leftJoin(platformUsers, eq(platformUsers.id, ticketMessages.platformUserId))
		.leftJoin(
			msgMerchant,
			and(
				eq(msgMerchant.storeId, ticketMessages.storeId),
				eq(msgMerchant.id, ticketMessages.merchantUserId)
			)
		)
		.where(and(eq(ticketMessages.storeId, storeId), eq(ticketMessages.ticketId, ticketId)))
		.orderBy(asc(ticketMessages.createdAt));
}

/** Tell the team inbox, when one is set. A failed alert never loses the message. */
async function alertTeam(args: {
	kind: 'new' | 'reply';
	ticketId: string;
	number: number;
	subject: string;
	storeName: string;
	from: string;
	body: string;
	current: URL;
}) {
	const to = env.PLATFORM_ALERT_EMAIL;
	if (!to) return;
	try {
		await sendEmail(
			ticketAlertEmail({
				homeUrl: rootUrl(args.current),
				to,
				kind: args.kind,
				ref: ticketRef(args.number),
				subject: args.subject,
				storeName: args.storeName,
				from: args.from,
				body: args.body,
				ticketUrl: platformUrl(args.current, `/support/tickets/${args.ticketId}`)
			})
		);
	} catch (err) {
		console.error(`[email] Ticket alert ${args.ticketId} failed:`, (err as Error).message);
	}
}

// ---------------------------------------------------------------------------
// Merchant admin: always the host's store
// ---------------------------------------------------------------------------

type StoreRef = { id: string; name: string };
type MerchantRef = { id: string; name: string; email: string };

export async function createTicket(
	store: StoreRef,
	user: MerchantRef,
	value: { subject: string; category: TicketCategory; body: string },
	current: URL
) {
	const id = randomUUID();
	const [, , [ticket]] = await db.batch([
		db.insert(supportTickets).values({
			id,
			storeId: store.id,
			subject: value.subject,
			category: value.category,
			createdByMerchantUserId: user.id
		}),
		db.insert(ticketMessages).values({
			storeId: store.id,
			ticketId: id,
			authorType: 'merchant',
			merchantUserId: user.id,
			body: value.body
		}),
		db
			.select({ number: supportTickets.number })
			.from(supportTickets)
			.where(and(eq(supportTickets.storeId, store.id), eq(supportTickets.id, id))),
		auditInsert({
			storeId: store.id,
			actorType: 'merchant',
			actorId: user.id,
			action: 'ticket.created',
			metadata: { ticketId: id }
		})
	]);
	if (!ticket) throw new Error('Ticket was not saved');
	await alertTeam({
		kind: 'new',
		ticketId: id,
		number: ticket.number,
		subject: value.subject,
		storeName: store.name,
		from: `${user.name} <${user.email}>`,
		body: value.body,
		current
	});
	return { id, number: ticket.number };
}

export async function listStoreTickets(storeId: string) {
	return ticketQuery()
		.where(eq(supportTickets.storeId, storeId))
		.orderBy(desc(supportTickets.lastMessageAt))
		.limit(200);
}

export async function getStoreTicket(storeId: string, id: string) {
	const [ticket] = await ticketQuery()
		.where(and(eq(supportTickets.storeId, storeId), eq(supportTickets.id, id)))
		.limit(1);
	if (!ticket) return null;
	return { ticket, messages: await messagesOf(storeId, id) };
}

/** A merchant reply always puts the ticket back in the team's queue, even a resolved one. */
export async function merchantReply(
	store: StoreRef,
	user: MerchantRef,
	id: string,
	body: string,
	current: URL
) {
	const now = new Date();
	const [updated] = await db
		.update(supportTickets)
		.set({ status: 'open', lastMessageAt: now, resolvedAt: null })
		.where(and(eq(supportTickets.storeId, store.id), eq(supportTickets.id, id)))
		.returning({ number: supportTickets.number, subject: supportTickets.subject });
	if (!updated) return false;
	await db.insert(ticketMessages).values({
		storeId: store.id,
		ticketId: id,
		authorType: 'merchant',
		merchantUserId: user.id,
		body
	});
	await alertTeam({
		kind: 'reply',
		ticketId: id,
		number: updated.number,
		subject: updated.subject,
		storeName: store.name,
		from: `${user.name} <${user.email}>`,
		body,
		current
	});
	return true;
}

/**
 * "Still a problem": the merchant reopens a ticket the team resolved. It goes
 * back to the team's queue with a note in the conversation, and the team inbox
 * is told. Only the SymphoKart team closes tickets.
 */
export async function merchantReopen(store: StoreRef, user: MerchantRef, id: string, current: URL) {
	const body = 'Reopened: the problem is still there.';
	const [row] = await db
		.update(supportTickets)
		.set({ status: 'open', resolvedAt: null, lastMessageAt: new Date() })
		.where(
			and(
				eq(supportTickets.storeId, store.id),
				eq(supportTickets.id, id),
				eq(supportTickets.status, 'resolved')
			)
		)
		.returning({ number: supportTickets.number, subject: supportTickets.subject });
	if (!row) return false;
	await db.batch([
		db.insert(ticketMessages).values({
			storeId: store.id,
			ticketId: id,
			authorType: 'merchant',
			merchantUserId: user.id,
			body
		}),
		auditInsert({
			storeId: store.id,
			actorType: 'merchant',
			actorId: user.id,
			action: 'ticket.reopened',
			metadata: { ticketId: id }
		})
	]);
	await alertTeam({
		kind: 'reply',
		ticketId: id,
		number: row.number,
		subject: row.subject,
		storeName: store.name,
		from: `${user.name} <${user.email}>`,
		body,
		current
	});
	return true;
}

/** Someone at the store opened the ticket: whatever SymphoKart sent is no longer new. */
export async function markTicketSeen(storeId: string, id: string) {
	await db
		.update(supportTickets)
		.set({ merchantSeenAt: new Date() })
		.where(and(eq(supportTickets.storeId, storeId), eq(supportTickets.id, id)));
}

/** Tickets with a reply or a resolution from SymphoKart not opened yet: the number beside Help. */
export async function unseenTicketCount(storeId: string): Promise<number> {
	const [row] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(supportTickets)
		.where(
			and(
				eq(supportTickets.storeId, storeId),
				sql`${supportTickets.status} in ('answered', 'resolved')`,
				sql`(${supportTickets.merchantSeenAt} is null or ${supportTickets.merchantSeenAt} < ${supportTickets.lastMessageAt})`
			)
		);
	return row?.n ?? 0;
}

/** Tickets waiting on the merchant, for the Home alert. */
export async function answeredTicketCount(storeId: string): Promise<number> {
	const [row] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(supportTickets)
		.where(and(eq(supportTickets.storeId, storeId), eq(supportTickets.status, 'answered')));
	return row?.n ?? 0;
}

// ---------------------------------------------------------------------------
// Sympho Admin: across stores
// ---------------------------------------------------------------------------

export const TICKET_FILTERS = ['open', 'answered', 'resolved', 'all'] as const;
export type TicketFilter = (typeof TICKET_FILTERS)[number];

export async function listTickets(opts: { filter: TicketFilter; q: string }) {
	const where: SQL[] = [];
	if (opts.filter !== 'all') {
		where.push(eq(supportTickets.status, opts.filter));
	}
	const q = opts.q.trim();
	if (q) {
		const like = `%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
		const num = Number(q.replace(/^t-?/i, ''));
		const match = or(
			ilike(supportTickets.subject, like),
			ilike(stores.name, like),
			ilike(stores.slug, like),
			ilike(author.email, like),
			Number.isInteger(num) && num > 0 ? eq(supportTickets.number, num) : undefined
		);
		if (match) where.push(match);
	}
	return ticketQuery()
		.where(where.length ? and(...where) : undefined)
		.orderBy(
			// Urgent first among those that need a reply, then the longest waiting.
			sql`case ${supportTickets.priority} when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end`,
			desc(supportTickets.lastMessageAt)
		)
		.limit(200);
}

export async function ticketCounts(): Promise<Record<TicketFilter, number>> {
	const [row] = await db
		.select({
			open: sql<number>`count(*) filter (where ${supportTickets.status} = 'open')::int`,
			answered: sql<number>`count(*) filter (where ${supportTickets.status} = 'answered')::int`,
			resolved: sql<number>`count(*) filter (where ${supportTickets.status} = 'resolved')::int`,
			all: sql<number>`count(*)::int`
		})
		.from(supportTickets);
	return row ?? { open: 0, answered: 0, resolved: 0, all: 0 };
}

export async function getTicket(id: string) {
	const [ticket] = await ticketQuery().where(eq(supportTickets.id, id)).limit(1);
	if (!ticket) return null;
	return { ticket, messages: await messagesOf(ticket.storeId, id) };
}

export async function platformReply(args: {
	id: string;
	platformUser: { id: string; name: string };
	body: string;
	current: URL;
}) {
	const t = await getTicket(args.id);
	if (!t) return null;
	const now = new Date();
	await db.batch([
		db.insert(ticketMessages).values({
			storeId: t.ticket.storeId,
			ticketId: args.id,
			authorType: 'platform',
			platformUserId: args.platformUser.id,
			body: args.body
		}),
		db
			.update(supportTickets)
			.set({
				status: 'answered',
				lastMessageAt: now,
				resolvedAt: null,
				// Whoever answers an unassigned ticket takes it.
				assignedPlatformUserId: sql`coalesce(${supportTickets.assignedPlatformUserId}, ${args.platformUser.id}::uuid)`
			})
			.where(and(eq(supportTickets.storeId, t.ticket.storeId), eq(supportTickets.id, args.id))),
		auditInsert({
			storeId: t.ticket.storeId,
			actorType: 'platform',
			actorId: args.platformUser.id,
			action: 'ticket.replied',
			metadata: { ticketId: args.id }
		})
	]);

	try {
		await sendEmail(
			ticketReplyEmail({
				homeUrl: rootUrl(args.current),
				to: t.ticket.authorEmail,
				name: t.ticket.authorName,
				ref: ticketRef(t.ticket.number),
				subject: t.ticket.subject,
				storeName: t.ticket.storeName,
				repliedBy: args.platformUser.name,
				body: args.body,
				ticketUrl: storeUrl(args.current, t.ticket.storeSlug, `/admin/help/${args.id}`)
			})
		);
		return 'sent' as const;
	} catch (err) {
		console.error(`[email] Ticket reply ${args.id} failed:`, (err as Error).message);
		return 'failed' as const;
	}
}

/** Who hears that a ticket is resolved: whoever raised it, and the store owner if that was a staff member. */
async function resolutionRecipients(storeId: string, authorEmail: string, authorName: string) {
	const [owner] = await db
		.select({ email: merchantUsers.email, name: merchantUsers.name })
		.from(merchantUsers)
		.where(and(eq(merchantUsers.storeId, storeId), eq(merchantUsers.role, 'owner')))
		.limit(1);
	const list = [{ email: authorEmail, name: authorName }];
	if (owner && owner.email.toLowerCase() !== authorEmail.toLowerCase()) list.push(owner);
	return list;
}

/** The problem as the merchant first described it, shortened for an email. */
const problemOf = (messages: { authorType: string; body: string }[]) => {
	const first = messages.find((m) => m.authorType === 'merchant')?.body.trim() ?? '';
	return first.length > 600 ? `${first.slice(0, 600).trimEnd()}…` : first;
};

async function emailResolution(
	t: NonNullable<Awaited<ReturnType<typeof getTicket>>>['ticket'],
	problem: string,
	resolvedBy: string,
	note: string,
	accessEnded: boolean,
	current: URL
): Promise<'sent' | 'failed'> {
	const to = await resolutionRecipients(t.storeId, t.authorEmail, t.authorName);
	try {
		for (const r of to) {
			await sendEmail(
				ticketResolvedEmail({
					homeUrl: rootUrl(current),
					to: r.email,
					name: r.name,
					ref: ticketRef(t.number),
					subject: t.subject,
					storeName: t.storeName,
					resolvedBy,
					problem,
					note,
					accessEnded,
					ticketUrl: storeUrl(current, t.storeSlug, `/admin/help/${t.id}`)
				})
			);
		}
		return 'sent';
	} catch (err) {
		console.error(`[email] Ticket resolved ${t.id} failed:`, (err as Error).message);
		return 'failed';
	}
}

/**
 * The team resolves a ticket: what was fixed goes into the conversation, the
 * ticket closes, any support access on it ends, and the merchant is emailed.
 * A failed email never undoes the resolution; it can be sent again.
 */
export async function resolveTicket(args: {
	id: string;
	platformUser: { id: string; name: string };
	note: string;
	current: URL;
}) {
	const t = await getTicket(args.id);
	if (!t) return null;
	if (t.ticket.status === 'resolved') return { delivery: 'already' as const, accessEnded: false };
	const now = new Date();
	await db.batch([
		db.insert(ticketMessages).values({
			storeId: t.ticket.storeId,
			ticketId: args.id,
			authorType: 'platform',
			platformUserId: args.platformUser.id,
			body: args.note
		}),
		db
			.update(supportTickets)
			.set({
				status: 'resolved',
				resolvedAt: now,
				lastMessageAt: now,
				assignedPlatformUserId: sql`coalesce(${supportTickets.assignedPlatformUserId}, ${args.platformUser.id}::uuid)`
			})
			.where(and(eq(supportTickets.storeId, t.ticket.storeId), eq(supportTickets.id, args.id)))
	]);
	const accessEnded =
		(await closeTicketSupportAccess(t.ticket.storeId, args.id, {
			type: 'platform',
			id: args.platformUser.id
		})) > 0;
	const delivery = await emailResolution(
		t.ticket,
		problemOf(t.messages),
		args.platformUser.name,
		args.note,
		accessEnded,
		args.current
	);
	await auditInsert({
		storeId: t.ticket.storeId,
		actorType: 'platform',
		actorId: args.platformUser.id,
		action: 'ticket.resolved_emailed',
		metadata: { ticketId: args.id, emailed: delivery === 'sent', accessEnded }
	});
	return { delivery, accessEnded };
}

/** Send the resolution email again, with the team's last message as what was fixed. */
export async function resendResolution(args: {
	id: string;
	platformUser: { id: string; name: string };
	current: URL;
}) {
	const t = await getTicket(args.id);
	if (!t || t.ticket.status !== 'resolved') return null;
	const last = [...t.messages].reverse().find((m) => m.authorType === 'platform');
	if (!last) return null;
	const delivery = await emailResolution(
		t.ticket,
		problemOf(t.messages),
		last.authorName ?? args.platformUser.name,
		last.body,
		false,
		args.current
	);
	if (delivery === 'sent') {
		await auditInsert({
			storeId: t.ticket.storeId,
			actorType: 'platform',
			actorId: args.platformUser.id,
			action: 'ticket.resolved_emailed',
			metadata: { ticketId: args.id, emailed: true, resent: true }
		});
	}
	return delivery;
}

/** The team opens a resolved ticket again (no email: the next reply tells the merchant). */
export async function reopenTicket(id: string, platformUserId: string) {
	const [row] = await db
		.update(supportTickets)
		.set({ status: 'open', resolvedAt: null })
		.where(and(eq(supportTickets.id, id), eq(supportTickets.status, 'resolved')))
		.returning({ storeId: supportTickets.storeId });
	if (!row) return false;
	await auditInsert({
		storeId: row.storeId,
		actorType: 'platform',
		actorId: platformUserId,
		action: 'ticket.reopened',
		metadata: { ticketId: id }
	});
	return true;
}
