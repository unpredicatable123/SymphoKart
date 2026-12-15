/**
 * A Sympho Admin user's own account: profile, password change, and
 * password reset by email.
 */
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { platformPasswordResets, platformUsers } from '$lib/server/db/schema';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { sendEmail } from '$lib/server/communication/email';
import { platformPasswordResetEmail } from '$lib/server/communication/templates';
import { platformUrl, rootUrl } from '$lib/server/tenant/urls';
import { hashPassword, verifyPassword } from './password';
import { generateToken, hashToken } from './tokens';
import { revokeOtherSessionsQuery, type RequestMeta } from './platform';

export const RESET_TTL_MS = 30 * 60 * 1000;

export async function getPlatformAccount(userId: string) {
	const [row] = await db
		.select({
			id: platformUsers.id,
			name: platformUsers.name,
			email: platformUsers.email,
			role: platformUsers.role,
			createdAt: platformUsers.createdAt,
			lastLoginAt: platformUsers.lastLoginAt,
			totpEnabledAt: platformUsers.totpEnabledAt
		})
		.from(platformUsers)
		.where(eq(platformUsers.id, userId))
		.limit(1);
	return row ?? null;
}

export async function updatePlatformProfile(userId: string, name: string) {
	await db.batch([
		db.update(platformUsers).set({ name }).where(eq(platformUsers.id, userId)),
		auditInsert({ actorType: 'platform', actorId: userId, action: 'platform.profile_updated' })
	]);
}

/** True when `password` is the user's current password. */
export async function checkCurrentPassword(userId: string, password: string) {
	const [row] = await db
		.select({ hash: platformUsers.passwordHash })
		.from(platformUsers)
		.where(eq(platformUsers.id, userId))
		.limit(1);
	return !!row && (await verifyPassword(row.hash, password));
}

/**
 * Sets a new password, ends every other session (a stolen session should not
 * outlive a password change) and cancels open reset links.
 */
export async function changePlatformPassword(
	userId: string,
	newPassword: string,
	keepSessionId: string
) {
	const passwordHash = await hashPassword(newPassword);
	const now = new Date();
	const [, ended] = await db.batch([
		db.update(platformUsers).set({ passwordHash }).where(eq(platformUsers.id, userId)),
		revokeOtherSessionsQuery(userId, keepSessionId),
		db
			.update(platformPasswordResets)
			.set({ usedAt: now })
			.where(and(eq(platformPasswordResets.userId, userId), isNull(platformPasswordResets.usedAt))),
		auditInsert({ actorType: 'platform', actorId: userId, action: 'platform.password_changed' })
	]);
	return { sessionsEnded: ended.length };
}

// ---------------------------------------------------------------------------
// Forgot password
// ---------------------------------------------------------------------------

/**
 * Emails a reset link if the address belongs to an active account. The
 * caller shows the same message either way, so the form cannot be used to
 * find out which emails have accounts.
 */
export async function requestPlatformPasswordReset(email: string, meta: RequestMeta, current: URL) {
	const [user] = await db
		.select({ id: platformUsers.id, name: platformUsers.name, email: platformUsers.email })
		.from(platformUsers)
		.where(
			and(
				eq(sql`lower(${platformUsers.email})`, email.trim().toLowerCase()),
				isNull(platformUsers.disabledAt)
			)
		)
		.limit(1);
	if (!user) return;

	const token = generateToken();
	const now = new Date();
	await db.batch([
		// Only the newest link works.
		db
			.update(platformPasswordResets)
			.set({ usedAt: now })
			.where(
				and(eq(platformPasswordResets.userId, user.id), isNull(platformPasswordResets.usedAt))
			),
		db.insert(platformPasswordResets).values({
			userId: user.id,
			tokenHash: hashToken(token),
			expiresAt: new Date(now.getTime() + RESET_TTL_MS),
			ip: meta.ip
		}),
		auditInsert({
			actorType: 'platform',
			actorId: user.id,
			action: 'platform.password_reset_requested',
			metadata: { ip: meta.ip }
		})
	]);

	try {
		await sendEmail(
			platformPasswordResetEmail({
				homeUrl: rootUrl(current),
				to: user.email,
				name: user.name,
				resetUrl: platformUrl(current, `/reset/${token}`),
				expiresInMinutes: RESET_TTL_MS / 60_000,
				ip: meta.ip
			})
		);
	} catch (err) {
		// Log the failure, never the token or the link.
		console.error(`[email] Password reset for ${user.id} failed:`, (err as Error).message);
	}
}

/** An unused, unexpired reset for this token, or null. */
export async function findOpenPasswordReset(token: string) {
	const [row] = await db
		.select({
			resetId: platformPasswordResets.id,
			userId: platformUsers.id,
			email: platformUsers.email
		})
		.from(platformPasswordResets)
		.innerJoin(platformUsers, eq(platformUsers.id, platformPasswordResets.userId))
		.where(
			and(
				eq(platformPasswordResets.tokenHash, hashToken(token)),
				isNull(platformPasswordResets.usedAt),
				gt(platformPasswordResets.expiresAt, new Date()),
				isNull(platformUsers.disabledAt)
			)
		)
		.limit(1);
	return row ?? null;
}

/**
 * Sets the new password and ends every session. Returns false if the link
 * was used or expired a moment ago. Two-step login stays on: the next
 * sign-in still asks for a code.
 */
export async function completePlatformPasswordReset(
	reset: { resetId: string; userId: string },
	newPassword: string,
	meta: RequestMeta
) {
	const passwordHash = await hashPassword(newPassword);
	const now = new Date();

	// Claim the link first: only one request can mark it used, so two tabs
	// submitting at once cannot both set a password.
	const claimed = await db
		.update(platformPasswordResets)
		.set({ usedAt: now })
		.where(
			and(
				eq(platformPasswordResets.id, reset.resetId),
				isNull(platformPasswordResets.usedAt),
				gt(platformPasswordResets.expiresAt, now)
			)
		)
		.returning({ id: platformPasswordResets.id });
	if (!claimed.length) return false;

	await db.batch([
		db.update(platformUsers).set({ passwordHash }).where(eq(platformUsers.id, reset.userId)),
		revokeOtherSessionsQuery(reset.userId, null),
		auditInsert({
			actorType: 'platform',
			actorId: reset.userId,
			action: 'platform.password_reset',
			metadata: { ip: meta.ip }
		})
	]);
	return true;
}
