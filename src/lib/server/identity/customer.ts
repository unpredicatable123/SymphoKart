/**
 * Customer authentication (Phase 2). Separate tables, sessions and cookie
 * from merchants and Sympho Admin (core rule 3). Every function takes the
 * store id resolved from the request's host and filters by it: a shopper's
 * account at one store does not exist at another.
 */
import { and, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import {
	customerPasswordResets,
	customerSessions,
	customerUsers
} from '$lib/server/db/schema-store';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password';
import { generateToken, hashToken, SESSION_RENEW_MS, SESSION_TTL_MS } from './tokens';

export type CustomerSessionUser = {
	id: string;
	email: string;
	name: string;
	phone: string | null;
};

/** Reset links are short-lived: one hour. */
export const RESET_TTL_MS = 60 * 60 * 1000;

const byEmail = (storeId: string, email: string) =>
	and(
		eq(customerUsers.storeId, storeId),
		eq(sql`lower(${customerUsers.email})`, email.trim().toLowerCase())
	);

export async function registerCustomer(
	storeId: string,
	v: { email: string; name: string; phone: string | null; password: string }
): Promise<{ ok: true; id: string } | { ok: false; reason: 'taken' }> {
	const passwordHash = await hashPassword(v.password);
	try {
		const [row] = await db
			.insert(customerUsers)
			.values({ storeId, email: v.email.trim(), name: v.name, phone: v.phone, passwordHash })
			.returning({ id: customerUsers.id });
		return { ok: true, id: row!.id };
	} catch (err) {
		if (isUniqueViolation(err, 'customer_users_store_email_key'))
			return { ok: false, reason: 'taken' };
		throw err;
	}
}

export async function authenticateCustomer(storeId: string, email: string, password: string) {
	const [user] = await db.select().from(customerUsers).where(byEmail(storeId, email)).limit(1);
	if (!user) {
		await burnPasswordCheck(password);
		return null;
	}
	return (await verifyPassword(user.passwordHash, password)) ? user : null;
}

export async function createCustomerSession(storeId: string, customerUserId: string) {
	const token = generateToken();
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await db.batch([
		db
			.insert(customerSessions)
			.values({ id: hashToken(token), storeId, customerUserId, expiresAt }),
		db
			.update(customerUsers)
			.set({ lastLoginAt: new Date() })
			.where(and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, customerUserId)))
	]);
	return { token, expiresAt };
}

export async function validateCustomerSession(storeId: string, token: string) {
	const id = hashToken(token);
	const [row] = await db
		.select({
			expiresAt: customerSessions.expiresAt,
			user: {
				id: customerUsers.id,
				email: customerUsers.email,
				name: customerUsers.name,
				phone: customerUsers.phone
			}
		})
		.from(customerSessions)
		.innerJoin(
			customerUsers,
			and(
				eq(customerUsers.storeId, customerSessions.storeId),
				eq(customerUsers.id, customerSessions.customerUserId)
			)
		)
		.where(and(eq(customerSessions.id, id), eq(customerSessions.storeId, storeId)))
		.limit(1);

	if (!row) return null;

	const now = Date.now();
	if (row.expiresAt.getTime() <= now) {
		await db
			.delete(customerSessions)
			.where(and(eq(customerSessions.id, id), eq(customerSessions.storeId, storeId)));
		return null;
	}

	let expiresAt = row.expiresAt;
	if (expiresAt.getTime() - now < SESSION_RENEW_MS) {
		expiresAt = new Date(now + SESSION_TTL_MS);
		await db
			.update(customerSessions)
			.set({ expiresAt })
			.where(and(eq(customerSessions.id, id), eq(customerSessions.storeId, storeId)));
	}
	return { user: row.user satisfies CustomerSessionUser, expiresAt };
}

export async function invalidateCustomerSession(storeId: string, token: string) {
	await db
		.delete(customerSessions)
		.where(and(eq(customerSessions.id, hashToken(token)), eq(customerSessions.storeId, storeId)));
}

export async function updateCustomerProfile(
	storeId: string,
	customerUserId: string,
	v: { name: string; phone: string | null }
) {
	await db
		.update(customerUsers)
		.set(v)
		.where(and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, customerUserId)));
}

/**
 * Changes the password after checking the current one, and signs out every
 * other session of this customer. The session making the change stays.
 */
export async function changeCustomerPassword(
	storeId: string,
	customerUserId: string,
	currentSessionToken: string,
	current: string,
	next: string
): Promise<boolean> {
	const user = and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, customerUserId));
	const [row] = await db
		.select({ passwordHash: customerUsers.passwordHash })
		.from(customerUsers)
		.where(user)
		.limit(1);
	if (!row || !(await verifyPassword(row.passwordHash, current))) return false;
	const passwordHash = await hashPassword(next);
	await db.batch([
		db.update(customerUsers).set({ passwordHash }).where(user),
		db
			.delete(customerSessions)
			.where(
				and(
					eq(customerSessions.storeId, storeId),
					eq(customerSessions.customerUserId, customerUserId),
					ne(customerSessions.id, hashToken(currentSessionToken))
				)
			)
	]);
	return true;
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

/**
 * A reset token for this email, or null if there is no such account. The
 * caller says the same thing either way, so the page does not reveal who
 * has an account.
 */
export async function createPasswordReset(storeId: string, email: string) {
	const [user] = await db
		.select({ id: customerUsers.id, name: customerUsers.name, email: customerUsers.email })
		.from(customerUsers)
		.where(byEmail(storeId, email))
		.limit(1);
	if (!user) return null;
	const token = generateToken();
	await db.insert(customerPasswordResets).values({
		storeId,
		customerUserId: user.id,
		tokenHash: hashToken(token),
		expiresAt: new Date(Date.now() + RESET_TTL_MS)
	});
	return { token, user };
}

export async function findOpenReset(storeId: string, token: string) {
	const [row] = await db
		.select({
			id: customerPasswordResets.id,
			customerUserId: customerPasswordResets.customerUserId
		})
		.from(customerPasswordResets)
		.where(
			and(
				eq(customerPasswordResets.storeId, storeId),
				eq(customerPasswordResets.tokenHash, hashToken(token)),
				isNull(customerPasswordResets.usedAt),
				gt(customerPasswordResets.expiresAt, new Date())
			)
		)
		.limit(1);
	return row ?? null;
}

/** Sets the new password, uses up every open reset and signs out every session. */
export async function completePasswordReset(
	storeId: string,
	reset: { id: string; customerUserId: string },
	password: string
) {
	const passwordHash = await hashPassword(password);
	const now = new Date();
	const user = and(eq(customerUsers.storeId, storeId), eq(customerUsers.id, reset.customerUserId));
	await db.batch([
		db.update(customerUsers).set({ passwordHash }).where(user),
		db
			.update(customerPasswordResets)
			.set({ usedAt: now })
			.where(
				and(
					eq(customerPasswordResets.storeId, storeId),
					eq(customerPasswordResets.customerUserId, reset.customerUserId),
					isNull(customerPasswordResets.usedAt)
				)
			),
		db
			.delete(customerSessions)
			.where(
				and(
					eq(customerSessions.storeId, storeId),
					eq(customerSessions.customerUserId, reset.customerUserId)
				)
			)
	]);
}
