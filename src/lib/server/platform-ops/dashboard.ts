/**
 * Sympho Admin dashboard: invite health, growth and the "Needs attention"
 * alerts. Store-level metadata only, never a store's own data (core rule 5).
 */
import { and, count, desc, eq, gt, gte, inArray, isNull, max, ne, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	auditLog,
	merchantInvites,
	merchantUsers,
	stores,
	subscriptions
} from '$lib/server/db/schema';
import { formatINR } from '$lib/format';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** An invite this close to expiring is flagged. */
export const EXPIRING_SOON_MS = 2 * DAY;
/** A store still in setup this long after its owner joined, with no sign-in for as long, is "stuck". */
export const STUCK_AFTER_MS = 14 * DAY;
/** More failed Sympho Admin sign-ins than this in a day raises an alert. */
export const FAILED_SIGN_IN_ALERT = 10;

export type AlertTone = 'danger' | 'warning';
export type DashboardAlert = {
	key: string;
	tone: AlertTone;
	icon: string;
	storeId: string | null;
	storeName: string | null;
	text: string;
	action: 'resend' | 'open' | 'activity' | 'payment';
};

// ---------------------------------------------------------------------------
// Calendar boundaries in IST, whatever the server's time zone
// ---------------------------------------------------------------------------

const IST_OFFSET = 5.5 * HOUR;

/** Midnight IST at the start of this week (Monday), this month and last month. */
export function istBoundaries(now: number) {
	const ist = new Date(now + IST_OFFSET); // read with getUTC* = IST wall clock
	const y = ist.getUTCFullYear();
	const m = ist.getUTCMonth();
	const d = ist.getUTCDate();
	const weekday = (ist.getUTCDay() + 6) % 7; // Monday = 0
	const toUtc = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd) - IST_OFFSET);
	return {
		weekStart: toUtc(y, m, d - weekday),
		monthStart: toUtc(y, m, 1),
		lastMonthStart: toUtc(y, m - 1, 1)
	};
}

export async function storeGrowth(now: number) {
	const b = istBoundaries(now);
	const [row] = await db
		.select({
			thisWeek:
				sql<number>`count(*) filter (where ${stores.createdAt} >= ${b.weekStart.toISOString()})`.mapWith(
					Number
				),
			thisMonth:
				sql<number>`count(*) filter (where ${stores.createdAt} >= ${b.monthStart.toISOString()})`.mapWith(
					Number
				),
			lastMonth:
				sql<number>`count(*) filter (where ${stores.createdAt} >= ${b.lastMonthStart.toISOString()} and ${stores.createdAt} < ${b.monthStart.toISOString()})`.mapWith(
					Number
				)
		})
		.from(stores)
		.where(gte(stores.createdAt, b.lastMonthStart));
	return {
		thisWeek: row?.thisWeek ?? 0,
		thisMonth: row?.thisMonth ?? 0,
		lastMonth: row?.lastMonth ?? 0
	};
}

// ---------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------

/** Every store whose owner has not accepted yet, with their newest open invite's expiry. */
async function openOwnerInvites() {
	return db
		.select({
			storeId: stores.id,
			storeName: stores.name,
			expiresAt: max(merchantInvites.expiresAt)
		})
		.from(merchantUsers)
		.innerJoin(stores, eq(stores.id, merchantUsers.storeId))
		.leftJoin(
			merchantInvites,
			and(
				eq(merchantInvites.storeId, merchantUsers.storeId),
				eq(merchantInvites.merchantUserId, merchantUsers.id),
				isNull(merchantInvites.acceptedAt),
				isNull(merchantInvites.revokedAt)
			)
		)
		.where(
			and(
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'invited'),
				// Unpaid stores have no invite yet by design; they get their own alert.
				ne(stores.status, 'awaiting_payment')
			)
		)
		.groupBy(stores.id, stores.name);
}

/** Stores whose latest invite email failed to send (and was not re-sent since). */
async function failedInviteEmails(storeIds: string[]) {
	if (!storeIds.length) return new Set<string>();
	const rows = await db
		.select({ storeId: auditLog.storeId, action: auditLog.action })
		.from(auditLog)
		.where(
			and(
				inArray(auditLog.storeId, storeIds),
				inArray(auditLog.action, [
					'store.onboarded',
					'store.invite_sent',
					'store.invite_resent',
					'store.invite_email_failed'
				])
			)
		)
		.orderBy(desc(auditLog.id));
	const latest = new Map<string, string>();
	for (const r of rows) if (r.storeId && !latest.has(r.storeId)) latest.set(r.storeId, r.action);
	return new Set(
		[...latest].filter(([, a]) => a === 'store.invite_email_failed').map(([id]) => id)
	);
}

/** Stores waiting for their first payment, and whether the latest payment email failed. */
async function awaitingPayment() {
	const rows = await db
		.select({
			storeId: stores.id,
			storeName: stores.name,
			since: subscriptions.createdAt,
			totalPaise: subscriptions.totalPaise
		})
		.from(stores)
		.innerJoin(
			subscriptions,
			and(eq(subscriptions.storeId, stores.id), eq(subscriptions.status, 'awaiting_payment'))
		)
		.where(eq(stores.status, 'awaiting_payment'))
		.orderBy(subscriptions.createdAt);
	if (!rows.length) return [];

	const events = await db
		.select({ storeId: auditLog.storeId, action: auditLog.action })
		.from(auditLog)
		.where(
			and(
				inArray(
					auditLog.storeId,
					rows.map((r) => r.storeId)
				),
				inArray(auditLog.action, [
					'store.onboarded',
					'store.payment_email_resent',
					'store.payment_email_failed'
				])
			)
		)
		.orderBy(desc(auditLog.id));
	const latest = new Map<string, string>();
	for (const e of events) if (e.storeId && !latest.has(e.storeId)) latest.set(e.storeId, e.action);
	return rows.map((r) => ({
		...r,
		emailFailed: latest.get(r.storeId) === 'store.payment_email_failed'
	}));
}

/** Setup stores whose owner joined long ago but nobody from the store signed in lately. */
async function stuckStores(now: number) {
	const cutoff = new Date(now - STUCK_AFTER_MS).toISOString();
	const team = db
		.select({
			storeId: merchantUsers.storeId,
			lastLoginAt: max(merchantUsers.lastLoginAt).as('last_login_at'),
			hasActiveOwner:
				sql<boolean>`bool_or(${merchantUsers.role} = 'owner' and ${merchantUsers.status} = 'active')`.as(
					'has_active_owner'
				)
		})
		.from(merchantUsers)
		.groupBy(merchantUsers.storeId)
		.as('team');

	return db
		.select({ storeId: stores.id, storeName: stores.name, lastLoginAt: team.lastLoginAt })
		.from(stores)
		.innerJoin(team, eq(team.storeId, stores.id))
		.where(
			and(
				eq(stores.status, 'setup'),
				sql`${team.hasActiveOwner}`,
				sql`${stores.createdAt} < ${cutoff}`,
				sql`coalesce(${team.lastLoginAt}, ${stores.createdAt}) < ${cutoff}`
			)
		)
		.orderBy(stores.createdAt)
		.limit(10);
}

async function failedSignInsLastDay(now: number) {
	const [row] = await db
		.select({ n: count() })
		.from(auditLog)
		.where(
			and(
				eq(auditLog.action, 'platform.sign_in_failed'),
				gt(auditLog.createdAt, new Date(now - DAY))
			)
		);
	return row?.n ?? 0;
}

// ---------------------------------------------------------------------------
// Everything the dashboard shows, in one call
// ---------------------------------------------------------------------------

const days = (ms: number) => Math.max(1, Math.round(ms / DAY));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function timeLeft(ms: number) {
	return ms < DAY ? plural(Math.max(1, Math.round(ms / HOUR)), 'hour') : plural(days(ms), 'day');
}

export async function dashboardHealth(now: number) {
	const [invites, stuck, failedSignIns, unpaid] = await Promise.all([
		openOwnerInvites(),
		stuckStores(now),
		failedSignInsLastDay(now),
		awaitingPayment()
	]);
	const failedEmails = await failedInviteEmails(invites.map((i) => i.storeId));

	const alerts: DashboardAlert[] = [];
	let pending = 0;
	let expired = 0;

	for (const inv of invites) {
		const exp = inv.expiresAt ? new Date(inv.expiresAt).getTime() : null;
		const isExpired = exp === null || exp <= now;
		if (isExpired) expired++;
		else pending++;

		if (failedEmails.has(inv.storeId)) {
			alerts.push({
				key: `email-${inv.storeId}`,
				tone: 'danger',
				icon: 'unsubscribe',
				storeId: inv.storeId,
				storeName: inv.storeName,
				text: 'The invite email could not be sent.',
				action: 'resend'
			});
		} else if (isExpired) {
			alerts.push({
				key: `expired-${inv.storeId}`,
				tone: 'warning',
				icon: 'schedule',
				storeId: inv.storeId,
				storeName: inv.storeName,
				text:
					exp === null
						? 'There is no working invite. The owner cannot sign up.'
						: `The invite expired ${plural(days(now - exp), 'day')} ago. The owner never signed up.`,
				action: 'resend'
			});
		} else if (exp - now <= EXPIRING_SOON_MS) {
			alerts.push({
				key: `expiring-${inv.storeId}`,
				tone: 'warning',
				icon: 'hourglass_bottom',
				storeId: inv.storeId,
				storeName: inv.storeName,
				text: `The invite expires in ${timeLeft(exp - now)} and has not been used.`,
				action: 'resend'
			});
		}
	}

	for (const u of unpaid) {
		alerts.push(
			u.emailFailed
				? {
						key: `payemail-${u.storeId}`,
						tone: 'danger',
						icon: 'unsubscribe',
						storeId: u.storeId,
						storeName: u.storeName,
						text: 'The payment email could not be sent.',
						action: 'payment'
					}
				: {
						key: `unpaid-${u.storeId}`,
						tone: 'warning',
						icon: 'payments',
						storeId: u.storeId,
						storeName: u.storeName,
						text: `Waiting for payment of ${formatINR(u.totalPaise)} for ${plural(days(now - new Date(u.since).getTime()), 'day')}. Confirm it once it arrives.`,
						action: 'payment'
					}
		);
	}

	for (const s of stuck) {
		const since = s.lastLoginAt ? new Date(s.lastLoginAt).getTime() : null;
		alerts.push({
			key: `stuck-${s.storeId}`,
			tone: 'warning',
			icon: 'pending',
			storeId: s.storeId,
			storeName: s.storeName,
			text:
				since === null
					? 'Still in setup, and nobody from the store has signed in.'
					: `Still in setup. Nobody from the store has signed in for ${plural(days(now - since), 'day')}.`,
			action: 'open'
		});
	}

	if (failedSignIns > FAILED_SIGN_IN_ALERT) {
		alerts.push({
			key: 'sign-ins',
			tone: 'danger',
			icon: 'gpp_maybe',
			storeId: null,
			storeName: null,
			text: `${failedSignIns} failed Sympho Admin sign-ins in the last 24 hours.`,
			action: 'activity'
		});
	}

	// Most urgent first: red before amber.
	alerts.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'danger' ? -1 : 1));
	return { invites: { pending, expired }, awaitingPayment: unpaid.length, alerts };
}
