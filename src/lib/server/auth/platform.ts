/**
 * Sympho Admin authentication. Platform accounts only: this module never
 * reads or writes merchant or customer tables.
 */
import { and, eq, isNull, sql } from 'drizzle-orm';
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

export async function authenticatePlatformUser(email: string, password: string) {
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
		return null;
	}
	return (await verifyPassword(user.passwordHash, password)) ? user : null;
}

export async function createPlatformSession(userId: string) {
	const token = generateToken();
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await db.batch([
		db.insert(platformSessions).values({ id: hashToken(token), userId, expiresAt }),
		db.update(platformUsers).set({ lastLoginAt: new Date() }).where(eq(platformUsers.id, userId))
	]);
	return { token, expiresAt };
}

/** Returns the user and the session's (possibly renewed) expiry, or null. */
export async function validatePlatformSession(token: string) {
	const id = hashToken(token);
	const [row] = await db
		.select({
			expiresAt: platformSessions.expiresAt,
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
	if (row.expiresAt.getTime() <= now || row.user.disabledAt) {
		await db.delete(platformSessions).where(eq(platformSessions.id, id));
		return null;
	}

	let expiresAt = row.expiresAt;
	if (expiresAt.getTime() - now < SESSION_RENEW_MS) {
		expiresAt = new Date(now + SESSION_TTL_MS);
		await db.update(platformSessions).set({ expiresAt }).where(eq(platformSessions.id, id));
	}

	const { disabledAt: _disabled, ...user } = row.user;
	return { user: user satisfies PlatformSessionUser, expiresAt };
}

export async function invalidatePlatformSession(token: string) {
	await db.delete(platformSessions).where(eq(platformSessions.id, hashToken(token)));
}
