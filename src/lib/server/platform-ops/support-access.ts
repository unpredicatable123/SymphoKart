/**
 * Support access (README core rule 5). The SymphoKart team asks to look
 * inside a store; the store owner approves or declines; approved access is
 * read-only, ends by itself, and every page viewed goes to the audit log,
 * which the owner can read.
 *
 * Platform functions act across stores (Sympho Admin). Merchant functions
 * take the store id from the request's host and filter every query by it.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, inArray, isNull, like, lt, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '$lib/server/db';
import {
	auditLog,
	merchantUsers,
	platformUsers,
	stores,
	supportAccessRequests,
	supportSessions,
	supportTickets
} from '$lib/server/db/schema';
import { auditInsert } from './audit';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { supportExtendedEmail, supportRequestEmail } from '$lib/server/communication/templates';
import { formatDateTime } from '$lib/format';
import { ticketRef } from '$lib/tickets';
import { rootUrl, storeUrl } from '$lib/server/tenant/urls';
import { generateToken, hashToken } from '$lib/server/identity/tokens';
import { derivedKey } from '$lib/server/identity/derived-keys';
import {
	durationText,
	ENTRY_TTL_MS,
	PENDING_TTL_HOURS,
	type SupportDuration,
	type SupportStoredStatus
} from '$lib/support-access';

const HOUR = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Answering from the email: the request email carries a signed link so the
// owner can approve or decline without signing in. The signature covers the
// store, the request and the owner, so a link works only on its own store's
// host, only for that request and only while that person owns the store. It
// needs no expiry of its own: it works only while the request is pending and
// not yet stale (3 days). The link opens a confirm page; opening it changes
// nothing, because mail scanners open links.
// ---------------------------------------------------------------------------

const answerKey = () => derivedKey('support-email-answer');

const answerSig = (key: Buffer, storeId: string, requestId: string, ownerId: string) =>
	createHmac('sha256', key).update(`${storeId}.${requestId}.${ownerId}`).digest('base64url');

/** The token for a request's email links, or null when no signing key is set. */
function answerToken(storeId: string, requestId: string, ownerId: string): string | null {
	const key = answerKey();
	return key ? `${requestId}.${answerSig(key, storeId, requestId, ownerId)}` : null;
}

export type EmailAnswerRequest = {
	id: string;
	ownerId: string;
	ticketId: string | null;
	requestedBy: string;
	reason: string;
	durationHours: number;
	status: SupportStoredStatus;
	createdAt: Date;
	expiresAt: Date | null;
	endedAt: Date | null;
	declineReason: string | null;
};

/** The request an email link answers, on this store only; null if the link is not genuine. */
export async function findEmailAnswer(
	storeId: string,
	token: string
): Promise<EmailAnswerRequest | null> {
	const key = answerKey();
	const [requestId, sig] = token.split('.');
	if (!key || !requestId || !sig || !/^[0-9a-f-]{36}$/i.test(requestId)) return null;
	const [row] = await db
		.select({
			id: supportAccessRequests.id,
			ownerId: merchantUsers.id,
			ticketId: supportAccessRequests.ticketId,
			requestedBy: platformUsers.name,
			reason: supportAccessRequests.reason,
			durationHours: supportAccessRequests.durationHours,
			status: supportAccessRequests.status,
			createdAt: supportAccessRequests.createdAt,
			expiresAt: supportAccessRequests.expiresAt,
			endedAt: supportAccessRequests.endedAt,
			declineReason: supportAccessRequests.declineReason
		})
		.from(supportAccessRequests)
		.innerJoin(platformUsers, eq(platformUsers.id, supportAccessRequests.platformUserId))
		.innerJoin(
			merchantUsers,
			and(
				eq(merchantUsers.storeId, supportAccessRequests.storeId),
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'active')
			)
		)
		.where(and(eq(supportAccessRequests.id, requestId), eq(supportAccessRequests.storeId, storeId)))
		.limit(1);
	if (!row) return null;
	const want = Buffer.from(answerSig(key, storeId, row.id, row.ownerId));
	const got = Buffer.from(sig);
	return want.length === got.length && timingSafeEqual(want, got) ? row : null;
}

export type SupportRequestRow = {
	id: string;
	storeId: string;
	storeName: string;
	storeSlug: string;
	requestedBy: string;
	platformUserId: string;
	ticketId: string | null;
	reason: string;
	durationHours: number;
	status: SupportStoredStatus;
	createdAt: Date;
	decidedAt: Date | null;
	declineReason: string | null;
	expiresAt: Date | null;
	endedAt: Date | null;
};

const requestColumns = {
	id: supportAccessRequests.id,
	storeId: supportAccessRequests.storeId,
	storeName: stores.name,
	storeSlug: stores.slug,
	requestedBy: platformUsers.name,
	platformUserId: supportAccessRequests.platformUserId,
	ticketId: supportAccessRequests.ticketId,
	reason: supportAccessRequests.reason,
	durationHours: supportAccessRequests.durationHours,
	status: supportAccessRequests.status,
	createdAt: supportAccessRequests.createdAt,
	decidedAt: supportAccessRequests.decidedAt,
	declineReason: supportAccessRequests.declineReason,
	expiresAt: supportAccessRequests.expiresAt,
	endedAt: supportAccessRequests.endedAt
};

/** Pending and not yet stale, or approved and not yet over. */
const isOpen = () =>
	sql`(
		(${supportAccessRequests.status} = 'pending'
			and ${supportAccessRequests.createdAt} > now() - make_interval(hours => ${PENDING_TTL_HOURS}))
		or (${supportAccessRequests.status} = 'approved' and ${supportAccessRequests.expiresAt} > now())
	)`;

// ---------------------------------------------------------------------------
// Sympho Admin
// ---------------------------------------------------------------------------

export class SupportError extends Error {}

export async function requestSupportAccess(args: {
	storeId: string;
	/** The ticket the request is made from; the owner answers it there. */
	ticketId: string | null;
	platformUser: { id: string; name: string };
	reason: string;
	durationHours: SupportDuration;
	current: URL;
}): Promise<{ id: string; delivery: Delivery | 'failed' }> {
	const [store] = await db
		.select({
			id: stores.id,
			name: stores.name,
			slug: stores.slug,
			ownerId: merchantUsers.id,
			ownerEmail: merchantUsers.email,
			ownerName: merchantUsers.name
		})
		.from(stores)
		.innerJoin(
			merchantUsers,
			and(
				eq(merchantUsers.storeId, stores.id),
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'active')
			)
		)
		.where(eq(stores.id, args.storeId))
		.limit(1);
	if (!store) {
		throw new SupportError(
			'That store’s owner has not joined yet, so nobody can approve a request.'
		);
	}

	const [open] = await db
		.select({ id: supportAccessRequests.id })
		.from(supportAccessRequests)
		.where(and(eq(supportAccessRequests.storeId, store.id), isOpen()))
		.limit(1);
	if (open) {
		throw new SupportError(
			`${store.name} already has an open request. Cancel or end it before asking again.`
		);
	}

	const [created] = await db
		.insert(supportAccessRequests)
		.values({
			storeId: store.id,
			platformUserId: args.platformUser.id,
			ticketId: args.ticketId,
			reason: args.reason,
			durationHours: args.durationHours
		})
		.returning({ id: supportAccessRequests.id });

	if (!created) throw new Error('Support request was not saved');

	await auditInsert({
		storeId: store.id,
		actorType: 'platform',
		actorId: args.platformUser.id,
		action: 'support.requested',
		metadata: { requestId: created.id, ticketId: args.ticketId, durationHours: args.durationHours }
	});

	const token = answerToken(store.id, created.id, store.ownerId);
	const answerUrl = (answer: 'approve' | 'decline') =>
		storeUrl(args.current, store.slug, `/admin/support-answer/${token}?answer=${answer}`);

	let delivery: Delivery | 'failed';
	try {
		delivery = await sendEmail({
			...supportRequestEmail({
				homeUrl: rootUrl(args.current),
				to: store.ownerEmail,
				ownerName: store.ownerName,
				storeName: store.name,
				requestedBy: args.platformUser.name,
				reason: args.reason,
				duration: durationText(args.durationHours),
				reviewUrl: storeUrl(
					args.current,
					store.slug,
					args.ticketId ? `/admin/help/${args.ticketId}` : '/admin/settings/support'
				),
				answerUrls: token
					? { approve: answerUrl('approve'), decline: answerUrl('decline') }
					: undefined
			}),
			idempotencyKey: `support-request-${created.id}`
		});
	} catch (err) {
		console.error('Support request email failed', err instanceof Error ? err.message : err);
		delivery = 'failed';
	}
	return { id: created.id, delivery };
}

/** Withdraw a request the owner has not answered. Only the person who asked. */
export async function cancelSupportRequest(id: string, platformUserId: string) {
	const [row] = await db
		.update(supportAccessRequests)
		.set({ status: 'cancelled', endedAt: new Date() })
		.where(
			and(
				eq(supportAccessRequests.id, id),
				eq(supportAccessRequests.platformUserId, platformUserId),
				eq(supportAccessRequests.status, 'pending')
			)
		)
		.returning({ storeId: supportAccessRequests.storeId });
	if (!row) return false;
	await auditInsert({
		storeId: row.storeId,
		actorType: 'platform',
		actorId: platformUserId,
		action: 'support.cancelled',
		metadata: { requestId: id }
	});
	return true;
}

/** The most access can run ahead of now, however often time is added. */
const MAX_AHEAD_HOURS = 72;

/**
 * Add time to access the owner already approved, from Sympho Admin. Only the
 * owner's first approval is asked for; added time starts at once and the
 * owner is emailed, and can still end access at any time. Only the person
 * who asked, only while access is open, and never more than 3 days ahead.
 */
export async function extendSupportAccess(args: {
	id: string;
	platformUser: { id: string; name: string };
	hours: SupportDuration;
	current: URL;
}): Promise<{ until: Date; delivery: Delivery | 'failed' } | null> {
	const now = new Date();
	const [row] = await db
		.update(supportAccessRequests)
		.set({
			expiresAt: sql`least(${supportAccessRequests.expiresAt} + make_interval(hours => ${args.hours}), now() + make_interval(hours => ${MAX_AHEAD_HOURS}))`
		})
		.where(
			and(
				eq(supportAccessRequests.id, args.id),
				eq(supportAccessRequests.platformUserId, args.platformUser.id),
				eq(supportAccessRequests.status, 'approved'),
				gt(supportAccessRequests.expiresAt, now)
			)
		)
		.returning({
			storeId: supportAccessRequests.storeId,
			ticketId: supportAccessRequests.ticketId,
			expiresAt: supportAccessRequests.expiresAt
		});
	if (!row?.expiresAt) return null;

	await auditInsert({
		storeId: row.storeId,
		actorType: 'platform',
		actorId: args.platformUser.id,
		action: 'support.extended',
		metadata: { requestId: args.id, hours: args.hours, until: row.expiresAt.toISOString() }
	});

	const [info] = await db
		.select({
			storeName: stores.name,
			storeSlug: stores.slug,
			ownerEmail: merchantUsers.email,
			ownerName: merchantUsers.name,
			number: supportTickets.number,
			subject: supportTickets.subject
		})
		.from(stores)
		.innerJoin(
			merchantUsers,
			and(
				eq(merchantUsers.storeId, stores.id),
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'active')
			)
		)
		.leftJoin(
			supportTickets,
			and(
				eq(supportTickets.storeId, stores.id),
				row.ticketId ? eq(supportTickets.id, row.ticketId) : sql`false`
			)
		)
		.where(eq(stores.id, row.storeId))
		.limit(1);
	if (!info) return { until: row.expiresAt, delivery: 'failed' };

	let delivery: Delivery | 'failed';
	try {
		delivery = await sendEmail({
			...supportExtendedEmail({
				homeUrl: rootUrl(args.current),
				to: info.ownerEmail,
				ownerName: info.ownerName,
				storeName: info.storeName,
				extendedBy: args.platformUser.name,
				added: durationText(args.hours),
				until: formatDateTime(row.expiresAt),
				ref: info.number ? ticketRef(info.number) : 'Support',
				subject: info.subject ?? 'your support request',
				ticketUrl: storeUrl(
					args.current,
					info.storeSlug,
					row.ticketId ? `/admin/help/${row.ticketId}` : '/admin/settings/support'
				)
			}),
			idempotencyKey: `support-extended-${args.id}-${row.expiresAt.getTime()}`
		});
	} catch (err) {
		console.error('Support extended email failed', err instanceof Error ? err.message : err);
		delivery = 'failed';
	}
	return { until: row.expiresAt, delivery };
}

/**
 * Start a support visit: a one-time token for the store's admin host, which
 * /admin/support/enter swaps for the sk_support cookie. Only the person who
 * asked, and only while access is open.
 */
export async function openSupportVisit(
	id: string,
	platformUserId: string,
	current: URL
): Promise<string | null> {
	const [req] = await db
		.select({ storeId: supportAccessRequests.storeId, slug: stores.slug })
		.from(supportAccessRequests)
		.innerJoin(stores, eq(stores.id, supportAccessRequests.storeId))
		.where(
			and(
				eq(supportAccessRequests.id, id),
				eq(supportAccessRequests.platformUserId, platformUserId),
				eq(supportAccessRequests.status, 'approved'),
				gt(supportAccessRequests.expiresAt, new Date())
			)
		)
		.limit(1);
	if (!req) return null;

	const token = generateToken();
	await db.batch([
		// Unclaimed tokens from earlier clicks are of no use: clear them.
		db
			.delete(supportSessions)
			.where(
				and(
					eq(supportSessions.platformUserId, platformUserId),
					isNull(supportSessions.claimedAt),
					lt(supportSessions.createdAt, new Date(Date.now() - ENTRY_TTL_MS))
				)
			),
		db.insert(supportSessions).values({
			id: hashToken(token),
			requestId: id,
			storeId: req.storeId,
			platformUserId
		})
	]);
	return storeUrl(current, req.slug, `/admin/support/enter?token=${encodeURIComponent(token)}`);
}

// ---------------------------------------------------------------------------
// The store's admin host: entering, the read-only viewer, leaving
// ---------------------------------------------------------------------------

export type SupportViewer = {
	requestId: string;
	platformUserId: string;
	name: string;
	email: string;
	expiresAt: Date;
};

/** Swap a one-time entry token for a session. False if unknown, used, stale or another store's. */
export async function claimSupportVisit(storeId: string, token: string) {
	const [row] = await db
		.update(supportSessions)
		.set({ claimedAt: new Date() })
		.where(
			and(
				eq(supportSessions.id, hashToken(token)),
				eq(supportSessions.storeId, storeId),
				isNull(supportSessions.claimedAt),
				gt(supportSessions.createdAt, new Date(Date.now() - ENTRY_TTL_MS))
			)
		)
		.returning({ id: supportSessions.id });
	if (!row) return null;
	const viewer = await validateSupportSession(storeId, token);
	if (viewer) {
		await auditInsert({
			storeId,
			actorType: 'platform',
			actorId: viewer.platformUserId,
			action: 'support.entered',
			metadata: { requestId: viewer.requestId }
		});
	}
	return viewer;
}

/** The support viewer behind an sk_support cookie, while the owner's approval holds. */
export async function validateSupportSession(
	storeId: string,
	token: string
): Promise<SupportViewer | null> {
	const [row] = await db
		.select({
			requestId: supportAccessRequests.id,
			platformUserId: platformUsers.id,
			name: platformUsers.name,
			email: platformUsers.email,
			expiresAt: supportAccessRequests.expiresAt
		})
		.from(supportSessions)
		.innerJoin(
			supportAccessRequests,
			and(
				eq(supportAccessRequests.id, supportSessions.requestId),
				eq(supportAccessRequests.storeId, supportSessions.storeId),
				eq(supportAccessRequests.platformUserId, supportSessions.platformUserId)
			)
		)
		.innerJoin(platformUsers, eq(platformUsers.id, supportSessions.platformUserId))
		.where(
			and(
				eq(supportSessions.id, hashToken(token)),
				eq(supportSessions.storeId, storeId),
				sql`${supportSessions.claimedAt} is not null`,
				eq(supportAccessRequests.status, 'approved'),
				gt(supportAccessRequests.expiresAt, new Date()),
				isNull(platformUsers.disabledAt)
			)
		)
		.limit(1);
	if (!row?.expiresAt) return null;
	return { ...row, expiresAt: row.expiresAt };
}

/** Ends the visit; returns the ticket it was opened from, to go back to. */
export async function leaveSupportVisit(storeId: string, token: string): Promise<string | null> {
	const [row] = await db
		.delete(supportSessions)
		.where(and(eq(supportSessions.id, hashToken(token)), eq(supportSessions.storeId, storeId)))
		.returning({
			requestId: supportSessions.requestId,
			platformUserId: supportSessions.platformUserId
		});
	if (!row) return null;
	await auditInsert({
		storeId,
		actorType: 'platform',
		actorId: row.platformUserId,
		action: 'support.left',
		metadata: { requestId: row.requestId }
	});
	const [req] = await db
		.select({ ticketId: supportAccessRequests.ticketId })
		.from(supportAccessRequests)
		.where(
			and(eq(supportAccessRequests.id, row.requestId), eq(supportAccessRequests.storeId, storeId))
		);
	return req?.ticketId ?? null;
}

/** One entry per page a support viewer opens. No query string: it can hold search terms. */
export async function logSupportView(storeId: string, viewer: SupportViewer, path: string) {
	await auditInsert({
		storeId,
		actorType: 'platform',
		actorId: viewer.platformUserId,
		action: 'support.viewed',
		metadata: { requestId: viewer.requestId, path: path.slice(0, 200) }
	});
}

// ---------------------------------------------------------------------------
// Merchant admin (store owner): every query filtered by the host's store
// ---------------------------------------------------------------------------

/** The support access requests made from one ticket, newest first. */
export async function ticketSupportRequests(
	storeId: string,
	ticketId: string
): Promise<SupportRequestRow[]> {
	return db
		.select(requestColumns)
		.from(supportAccessRequests)
		.innerJoin(stores, eq(stores.id, supportAccessRequests.storeId))
		.innerJoin(platformUsers, eq(platformUsers.id, supportAccessRequests.platformUserId))
		.where(
			and(eq(supportAccessRequests.storeId, storeId), eq(supportAccessRequests.ticketId, ticketId))
		)
		.orderBy(desc(supportAccessRequests.createdAt));
}

/** Sympho Admin's Tickets list: the requests made from these tickets, newest first. */
export async function supportRequestsForTickets(ticketIds: string[]): Promise<SupportRequestRow[]> {
	if (!ticketIds.length) return [];
	return db
		.select(requestColumns)
		.from(supportAccessRequests)
		.innerJoin(stores, eq(stores.id, supportAccessRequests.storeId))
		.innerJoin(platformUsers, eq(platformUsers.id, supportAccessRequests.platformUserId))
		.where(inArray(supportAccessRequests.ticketId, ticketIds))
		.orderBy(desc(supportAccessRequests.createdAt));
}

export async function storeSupportRequests(storeId: string, limit = 50) {
	return db
		.select(requestColumns)
		.from(supportAccessRequests)
		.innerJoin(stores, eq(stores.id, supportAccessRequests.storeId))
		.innerJoin(platformUsers, eq(platformUsers.id, supportAccessRequests.platformUserId))
		.where(eq(supportAccessRequests.storeId, storeId))
		.orderBy(desc(supportAccessRequests.createdAt))
		.limit(limit);
}

/** Requests waiting for this store's owner, for the Home alert. */
export async function pendingSupportCount(storeId: string): Promise<number> {
	const [row] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(supportAccessRequests)
		.where(
			and(
				eq(supportAccessRequests.storeId, storeId),
				eq(supportAccessRequests.status, 'pending'),
				gt(supportAccessRequests.createdAt, new Date(Date.now() - PENDING_TTL_HOURS * HOUR))
			)
		);
	return row?.n ?? 0;
}

export async function approveSupportRequest(
	storeId: string,
	merchantUserId: string,
	id: string,
	via: 'admin' | 'email' = 'admin'
) {
	const now = new Date();
	const [row] = await db
		.update(supportAccessRequests)
		.set({
			status: 'approved',
			decidedAt: now,
			decidedByMerchantUserId: merchantUserId,
			expiresAt: sql`now() + make_interval(hours => ${supportAccessRequests.durationHours})`
		})
		.where(
			and(
				eq(supportAccessRequests.id, id),
				eq(supportAccessRequests.storeId, storeId),
				eq(supportAccessRequests.status, 'pending'),
				gt(supportAccessRequests.createdAt, new Date(now.getTime() - PENDING_TTL_HOURS * HOUR))
			)
		)
		.returning({ expiresAt: supportAccessRequests.expiresAt });
	if (!row) return null;
	await auditInsert({
		storeId,
		actorType: 'merchant',
		actorId: merchantUserId,
		action: 'support.approved',
		metadata: { requestId: id, via }
	});
	return row.expiresAt;
}

export async function declineSupportRequest(
	storeId: string,
	merchantUserId: string,
	id: string,
	reason: string | null,
	via: 'admin' | 'email' = 'admin'
) {
	const [row] = await db
		.update(supportAccessRequests)
		.set({
			status: 'declined',
			decidedAt: new Date(),
			decidedByMerchantUserId: merchantUserId,
			declineReason: reason
		})
		.where(
			and(
				eq(supportAccessRequests.id, id),
				eq(supportAccessRequests.storeId, storeId),
				eq(supportAccessRequests.status, 'pending')
			)
		)
		.returning({ id: supportAccessRequests.id });
	if (!row) return false;
	await auditInsert({
		storeId,
		actorType: 'merchant',
		actorId: merchantUserId,
		action: 'support.declined',
		metadata: { requestId: id, via }
	});
	return true;
}

/** The owner closes approved access now; open visits end on their next click. */
export async function endSupportAccessAsMerchant(
	storeId: string,
	merchantUserId: string,
	id: string
) {
	const [row] = await db
		.update(supportAccessRequests)
		.set({ status: 'ended', endedAt: new Date() })
		.where(
			and(
				eq(supportAccessRequests.id, id),
				eq(supportAccessRequests.storeId, storeId),
				eq(supportAccessRequests.status, 'approved'),
				gt(supportAccessRequests.expiresAt, new Date())
			)
		)
		.returning({ id: supportAccessRequests.id });
	if (!row) return false;
	await db.batch([
		db
			.delete(supportSessions)
			.where(and(eq(supportSessions.requestId, id), eq(supportSessions.storeId, storeId))),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId: merchantUserId,
			action: 'support.ended',
			metadata: { requestId: id, by: 'merchant' }
		})
	]);
	return true;
}

/**
 * The ticket is resolved: nobody needs to look inside the store for it any
 * more. Approved access on it ends at once (open visits close), and a request
 * still waiting for an answer is withdrawn. Returns how many were closed.
 */
export async function closeTicketSupportAccess(
	storeId: string,
	ticketId: string,
	actor: { type: 'platform' | 'merchant'; id: string }
): Promise<number> {
	const now = new Date();
	const [ended, withdrawn] = await Promise.all([
		db
			.update(supportAccessRequests)
			.set({ status: 'ended', endedAt: now })
			.where(
				and(
					eq(supportAccessRequests.storeId, storeId),
					eq(supportAccessRequests.ticketId, ticketId),
					eq(supportAccessRequests.status, 'approved'),
					gt(supportAccessRequests.expiresAt, now)
				)
			)
			.returning({ id: supportAccessRequests.id }),
		db
			.update(supportAccessRequests)
			.set({ status: 'cancelled', endedAt: now })
			.where(
				and(
					eq(supportAccessRequests.storeId, storeId),
					eq(supportAccessRequests.ticketId, ticketId),
					eq(supportAccessRequests.status, 'pending')
				)
			)
			.returning({ id: supportAccessRequests.id })
	]);
	if (ended.length) {
		await db.delete(supportSessions).where(
			and(
				eq(supportSessions.storeId, storeId),
				inArray(
					supportSessions.requestId,
					ended.map((r) => r.id)
				)
			)
		);
	}
	await Promise.all([
		...ended.map((r) =>
			auditInsert({
				storeId,
				actorType: actor.type,
				actorId: actor.id,
				action: 'support.ended',
				metadata: { requestId: r.id, by: actor.type, reason: 'ticket resolved' }
			})
		),
		...withdrawn.map((r) =>
			auditInsert({
				storeId,
				actorType: actor.type,
				actorId: actor.id,
				action: 'support.cancelled',
				metadata: { requestId: r.id, reason: 'ticket resolved' }
			})
		)
	]);
	return ended.length + withdrawn.length;
}

export type SupportLogEntry = {
	id: number;
	action: string;
	actorName: string | null;
	path: string | null;
	requestId: string | null;
	createdAt: Date;
};

const logMerchant = alias(merchantUsers, 'log_merchant');

/** Everything that happened under support access at this store, newest first. */
export async function supportLog(storeId: string, limit = 200): Promise<SupportLogEntry[]> {
	return db
		.select({
			id: auditLog.id,
			action: auditLog.action,
			actorName: sql<string | null>`coalesce(${platformUsers.name}, ${logMerchant.name})`,
			path: sql<string | null>`${auditLog.metadata}->>'path'`,
			requestId: sql<string | null>`${auditLog.metadata}->>'requestId'`,
			createdAt: auditLog.createdAt
		})
		.from(auditLog)
		.leftJoin(
			platformUsers,
			and(eq(auditLog.actorType, 'platform'), eq(platformUsers.id, auditLog.actorId))
		)
		.leftJoin(
			logMerchant,
			and(
				eq(auditLog.actorType, 'merchant'),
				eq(logMerchant.id, auditLog.actorId),
				eq(logMerchant.storeId, auditLog.storeId)
			)
		)
		.where(and(eq(auditLog.storeId, storeId), like(auditLog.action, 'support.%')))
		.orderBy(desc(auditLog.id))
		.limit(limit);
}
