/**
 * Sympho Admin authentication. Platform accounts only: this module never
 * reads or writes merchant or customer tables.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { and, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { platformSessions, platformUsers } from '$lib/server/db/schema';
import { burnPasswordCheck, verifyPassword } from './password';
import { generateToken, hashToken, SESSION_RENEW_MS, SESSION_TTL_MS } from './tokens';

export type PlatformSessionUser = {
	id: string;
	email: string;
	name: string;
	role: 'owner' | 'admin';
};

/** A session unused for this long ends, even inside its 30 days. */
export const PLATFORM_IDLE_MS = 8 * 60 * 60 * 1000;
/** last_used_at is written at most this often, not on every request. */
const TOUCH_MS = 5 * 60 * 1000;

export type RequestMeta = { userAgent: string | null; ip: string | null };

export function requestMeta(
	event: Pick<RequestEvent, 'request' | 'getClientAddress'>
): RequestMeta {
	let ip: string | null = null;
	try {
		ip = event.getClientAddress();
	} catch {
		// not available in some adapters/tests
	}
	return { userAgent: event.request.headers.get('user-agent')?.slice(0, 300) ?? null, ip };
}

export type AuthResult =
	| { ok: true; user: typeof platformUsers.$inferSelect }
	/** userId is set when the email belongs to an account (for the audit log). */
	| { ok: false; userId: string | null };

export async function authenticatePlatformUser(
	email: string,
	password: string
): Promise<AuthResult> {
	const [user] = await db
		.select()
		.from(platformUsers)
		.where(
			and(
				eq(sql`lower(${platformUsers.email})`, email.trim().toLowerCase()),
				isNull(platformUsers.disabledAt)
			)
		)
		.limit(1);

	if (!user) {
		await burnPasswordCheck(password);
		return { ok: false, userId: null };
	}
	return (await verifyPassword(user.passwordHash, password))
		? { ok: true, user }
		: { ok: false, userId: user.id };
}

export async function createPlatformSession(userId: string, meta: RequestMeta) {
	const token = generateToken();
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await db.batch([
		db.insert(platformSessions).values({
			id: hashToken(token),
			userId,
			expiresAt,
			userAgent: meta.userAgent,
			ip: meta.ip
		}),
		db.update(platformUsers).set({ lastLoginAt: new Date() }).where(eq(platformUsers.id, userId))
	]);
	return { token, expiresAt };
}

/** Returns the user and the session's (possibly renewed) expiry, or null. */
export async function validatePlatformSession(token: string, meta?: RequestMeta) {
	const id = hashToken(token);
	const [row] = await db
		.select({
			expiresAt: platformSessions.expiresAt,
			lastUsedAt: platformSessions.lastUsedAt,
			user: {
				id: platformUsers.id,
				email: platformUsers.email,
				name: platformUsers.name,
				role: platformUsers.role,
				disabledAt: platformUsers.disabledAt
			}
		})
		.from(platformSessions)
		.innerJoin(platformUsers, eq(platformUsers.id, platformSessions.userId))
		.where(eq(platformSessions.id, id))
		.limit(1);

	if (!row) return null;

	const now = Date.now();
	const idle = now - row.lastUsedAt.getTime() > PLATFORM_IDLE_MS;
	if (row.expiresAt.getTime() <= now || idle || row.user.disabledAt) {
		await db.delete(platformSessions).where(eq(platformSessions.id, id));
		return null;
	}

	let expiresAt = row.expiresAt;
	const renew = expiresAt.getTime() - now < SESSION_RENEW_MS;
	if (renew) expiresAt = new Date(now + SESSION_TTL_MS);
	if (renew || now - row.lastUsedAt.getTime() > TOUCH_MS) {
		await db
			.update(platformSessions)
			.set({
				expiresAt,
				lastUsedAt: new Date(now),
				...(meta ? { ip: meta.ip, userAgent: meta.userAgent } : {})
			})
			.where(eq(platformSessions.id, id));
	}

	const { disabledAt: _disabled, ...user } = row.user;
	return { user: user satisfies PlatformSessionUser, expiresAt, sessionId: id };
}

export async function invalidatePlatformSession(token: string) {
	await db.delete(platformSessions).where(eq(platformSessions.id, hashToken(token)));
}

// ---------------------------------------------------------------------------
// Sessions list (Account page)
// ---------------------------------------------------------------------------

export async function listPlatformSessions(userId: string) {
	const idleSince = new Date(Date.now() - PLATFORM_IDLE_MS);
	return db
		.select({
			id: platformSessions.id,
			userAgent: platformSessions.userAgent,
			ip: platformSessions.ip,
			createdAt: platformSessions.createdAt,
			lastUsedAt: platformSessions.lastUsedAt
		})
		.from(platformSessions)
		.where(
			and(
				eq(platformSessions.userId, userId),
				gt(platformSessions.expiresAt, new Date()),
				gt(platformSessions.lastUsedAt, idleSince)
			)
		)
		.orderBy(desc(platformSessions.lastUsedAt));
}

/** End one of the user's own sessions. Returns how many were ended (0 or 1). */
export async function revokePlatformSession(userId: string, sessionId: string) {
	const rows = await db
		.delete(platformSessions)
		.where(and(eq(platformSessions.userId, userId), eq(platformSessions.id, sessionId)))
		.returning({ id: platformSessions.id });
	return rows.length;
}

/** End every session of the user except `keepSessionId` (or all, if null). */
export function revokeOtherSessionsQuery(userId: string, keepSessionId: string | null) {
	return db
		.delete(platformSessions)
		.where(
			keepSessionId
				? and(eq(platformSessions.userId, userId), ne(platformSessions.id, keepSessionId))
				: eq(platformSessions.userId, userId)
		)
		.returning({ id: platformSessions.id });
}
