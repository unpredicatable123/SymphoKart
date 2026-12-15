/**
 * Merchant authentication. Every function takes the store id resolved from
 * the request's host, and every query is filtered by it: a merchant account,
 * session or invite from one store is never valid on another.
 */
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantInvites, merchantSessions, merchantUsers } from '$lib/server/db/schema';
import { merchantStaff } from '$lib/server/db/schema-store';
import type { MerchantAccess } from '$lib/identity/merchant-access';
import { burnPasswordCheck, verifyPassword } from './password';
import { generateToken, hashToken, SESSION_RENEW_MS, SESSION_TTL_MS } from './tokens';

export type MerchantSessionUser = {
	id: string;
	email: string;
	name: string;
	role: 'owner' | 'staff';
	/** What this person can open: 'owner', their staff role, or null (Home only). */
	access: MerchantAccess | null;
};

export async function authenticateMerchant(storeId: string, email: string, password: string) {
	const [user] = await db
		.select()
		.from(merchantUsers)
		.where(
			and(
				eq(merchantUsers.storeId, storeId),
				eq(sql`lower(${merchantUsers.email})`, email.trim().toLowerCase()),
				eq(merchantUsers.status, 'active')
			)
		)
		.limit(1);

	if (!user?.passwordHash) {
		await burnPasswordCheck(password);
		return null;
	}
	return (await verifyPassword(user.passwordHash, password)) ? user : null;
}

export async function createMerchantSession(storeId: string, merchantUserId: string) {
	const token = generateToken();
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await db.batch([
		db
			.insert(merchantSessions)
			.values({ id: hashToken(token), storeId, merchantUserId, expiresAt }),
		db
			.update(merchantUsers)
			.set({ lastLoginAt: new Date() })
			.where(and(eq(merchantUsers.storeId, storeId), eq(merchantUsers.id, merchantUserId)))
	]);
	return { token, expiresAt };
}

export async function validateMerchantSession(storeId: string, token: string) {
	const id = hashToken(token);
	const [row] = await db
		.select({
			expiresAt: merchantSessions.expiresAt,
			user: {
				id: merchantUsers.id,
				email: merchantUsers.email,
				name: merchantUsers.name,
				role: merchantUsers.role,
				status: merchantUsers.status
			},
			staffRole: merchantStaff.role
		})
		.from(merchantSessions)
		.innerJoin(
			merchantUsers,
			and(
				eq(merchantUsers.storeId, merchantSessions.storeId),
				eq(merchantUsers.id, merchantSessions.merchantUserId)
			)
		)
		.leftJoin(
			merchantStaff,
			and(
				eq(merchantStaff.storeId, merchantUsers.storeId),
				eq(merchantStaff.merchantUserId, merchantUsers.id)
			)
		)
		.where(and(eq(merchantSessions.id, id), eq(merchantSessions.storeId, storeId)))
		.limit(1);

	if (!row) return null;

	const now = Date.now();
	if (row.expiresAt.getTime() <= now || row.user.status !== 'active') {
		await db
			.delete(merchantSessions)
			.where(and(eq(merchantSessions.id, id), eq(merchantSessions.storeId, storeId)));
		return null;
	}

	let expiresAt = row.expiresAt;
	if (expiresAt.getTime() - now < SESSION_RENEW_MS) {
		expiresAt = new Date(now + SESSION_TTL_MS);
		await db
			.update(merchantSessions)
			.set({ expiresAt })
			.where(and(eq(merchantSessions.id, id), eq(merchantSessions.storeId, storeId)));
	}

	const { status: _status, ...rest } = row.user;
	const access: MerchantAccess | null = rest.role === 'owner' ? 'owner' : (row.staffRole ?? null);
	const user: MerchantSessionUser = { ...rest, access };
	return { user, expiresAt };
}

export async function invalidateMerchantSession(storeId: string, token: string) {
	await db
		.delete(merchantSessions)
		.where(and(eq(merchantSessions.id, hashToken(token)), eq(merchantSessions.storeId, storeId)));
}

/** An open invite for this store, or null if it is unknown, used, revoked or expired. */
export async function findOpenInvite(storeId: string, token: string) {
	const [row] = await db
		.select({
			inviteId: merchantInvites.id,
			merchantUserId: merchantUsers.id,
			email: merchantUsers.email,
			name: merchantUsers.name,
			role: merchantUsers.role
		})
		.from(merchantInvites)
		.innerJoin(
			merchantUsers,
			and(
				eq(merchantUsers.storeId, merchantInvites.storeId),
				eq(merchantUsers.id, merchantInvites.merchantUserId)
			)
		)
		.where(
			and(
				eq(merchantInvites.storeId, storeId),
				eq(merchantInvites.tokenHash, hashToken(token)),
				isNull(merchantInvites.acceptedAt),
				isNull(merchantInvites.revokedAt),
				gt(merchantInvites.expiresAt, new Date())
			)
		)
		.limit(1);
	return row ?? null;
}
