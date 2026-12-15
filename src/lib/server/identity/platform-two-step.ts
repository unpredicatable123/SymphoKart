/**
 * Two-step login for Sympho Admin: a 6-digit code from an authenticator
 * app after the password, with one-time backup codes as a fallback.
 */
import type { Cookies } from '@sveltejs/kit';
import { timingSafeEqual } from 'node:crypto';
import { and, count, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { dev } from '$app/environment';
import { db } from '$lib/server/db';
import { platformBackupCodes, platformUsers } from '$lib/server/db/schema';
import { decrypt, encrypt, keyedHash } from '$lib/server/crypto';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { generateBackupCode, generateTotpSecret, normaliseBackupCode, verifyTotp } from './totp';

export const BACKUP_CODE_COUNT = 10;

const hashBackupCode = (code: string) => keyedHash(normaliseBackupCode(code), 'backup-code');

export async function twoStepStatus(userId: string) {
	const [[user], [codes]] = await Promise.all([
		db
			.select({ secret: platformUsers.totpSecret, enabledAt: platformUsers.totpEnabledAt })
			.from(platformUsers)
			.where(eq(platformUsers.id, userId))
			.limit(1),
		db
			.select({ n: count() })
			.from(platformBackupCodes)
			.where(and(eq(platformBackupCodes.userId, userId), isNull(platformBackupCodes.usedAt)))
	]);
	return {
		enabledAt: user?.enabledAt ?? null,
		pending: !!user?.secret && !user.enabledAt,
		backupCodesLeft: codes?.n ?? 0
	};
}

export async function isTwoStepEnabled(userId: string) {
	const [row] = await db
		.select({ id: platformUsers.id })
		.from(platformUsers)
		.where(and(eq(platformUsers.id, userId), isNotNull(platformUsers.totpEnabledAt)))
		.limit(1);
	return !!row;
}

/** Starts (or restarts) setup with a fresh secret. Returns the secret to show once. */
export async function startTwoStepSetup(userId: string): Promise<string> {
	const secret = generateTotpSecret();
	await db
		.update(platformUsers)
		.set({ totpSecret: encrypt(secret), totpLastStep: null })
		.where(and(eq(platformUsers.id, userId), isNull(platformUsers.totpEnabledAt)));
	return secret;
}

/** The secret of a setup that was started but not confirmed, or null. */
export async function pendingTwoStepSecret(userId: string): Promise<string | null> {
	const [row] = await db
		.select({ secret: platformUsers.totpSecret })
		.from(platformUsers)
		.where(and(eq(platformUsers.id, userId), isNull(platformUsers.totpEnabledAt)))
		.limit(1);
	return row?.secret ? decrypt(row.secret) : null;
}

function newBackupCodes() {
	const codes = Array.from({ length: BACKUP_CODE_COUNT }, generateBackupCode);
	return { codes, hashes: codes.map(hashBackupCode) };
}

/**
 * Turns two-step login on once the user proves their app works. Returns the
 * backup codes (shown once, never stored in clear), or null if the code is wrong.
 */
export async function confirmTwoStepSetup(userId: string, code: string) {
	const secret = await pendingTwoStepSecret(userId);
	if (!secret) return null;
	const step = verifyTotp(secret, code, null);
	if (step === null) return null;

	const { codes, hashes } = newBackupCodes();
	await db.batch([
		db
			.update(platformUsers)
			.set({ totpEnabledAt: new Date(), totpLastStep: step })
			.where(and(eq(platformUsers.id, userId), isNull(platformUsers.totpEnabledAt))),
		db.delete(platformBackupCodes).where(eq(platformBackupCodes.userId, userId)),
		db.insert(platformBackupCodes).values(hashes.map((codeHash) => ({ userId, codeHash }))),
		auditInsert({ actorType: 'platform', actorId: userId, action: 'platform.two_step_enabled' })
	]);
	return codes;
}

export async function disableTwoStep(userId: string) {
	await db.batch([
		db
			.update(platformUsers)
			.set({ totpSecret: null, totpEnabledAt: null, totpLastStep: null })
			.where(eq(platformUsers.id, userId)),
		db.delete(platformBackupCodes).where(eq(platformBackupCodes.userId, userId)),
		auditInsert({ actorType: 'platform', actorId: userId, action: 'platform.two_step_disabled' })
	]);
}

/** Replaces all backup codes. Earlier ones stop working. */
export async function regenerateBackupCodes(userId: string) {
	const { codes, hashes } = newBackupCodes();
	await db.batch([
		db.delete(platformBackupCodes).where(eq(platformBackupCodes.userId, userId)),
		db.insert(platformBackupCodes).values(hashes.map((codeHash) => ({ userId, codeHash }))),
		auditInsert({
			actorType: 'platform',
			actorId: userId,
			action: 'platform.backup_codes_regenerated'
		})
	]);
	return codes;
}

/**
 * The second step of sign-in. Accepts a 6-digit app code or a backup code.
 * Each is accepted once only. Returns how the user got in, or null.
 */
export async function verifySecondStep(
	userId: string,
	input: string
): Promise<'app_code' | 'backup_code' | null> {
	const [user] = await db
		.select({ secret: platformUsers.totpSecret, lastStep: platformUsers.totpLastStep })
		.from(platformUsers)
		.where(
			and(
				eq(platformUsers.id, userId),
				isNotNull(platformUsers.totpEnabledAt),
				isNull(platformUsers.disabledAt)
			)
		)
		.limit(1);
	if (!user?.secret) return null;

	const trimmed = input.trim();
	if (/^\d{3}\s?\d{3}$/.test(trimmed)) {
		const step = verifyTotp(decrypt(user.secret), trimmed, user.lastStep);
		if (step === null) return null;
		// Only move forward, so two requests racing with the same code cannot both pass.
		const moved = await db
			.update(platformUsers)
			.set({ totpLastStep: step })
			.where(
				and(
					eq(platformUsers.id, userId),
					sql`coalesce(${platformUsers.totpLastStep}, -1) < ${step}`
				)
			)
			.returning({ id: platformUsers.id });
		return moved.length ? 'app_code' : null;
	}

	const used = await db
		.update(platformBackupCodes)
		.set({ usedAt: new Date() })
		.where(
			and(
				eq(platformBackupCodes.userId, userId),
				eq(platformBackupCodes.codeHash, hashBackupCode(trimmed)),
				isNull(platformBackupCodes.usedAt)
			)
		)
		.returning({ id: platformBackupCodes.id });
	return used.length ? 'backup_code' : null;
}

// ---------------------------------------------------------------------------
// The step between password and code
// ---------------------------------------------------------------------------

/**
 * After a correct password, a short-lived signed cookie says "this user
 * passed step one". It is not a session: it opens only /login/two-step.
 */
const CHALLENGE = { name: 'sk_platform_2step', path: '/login', ttlMs: 10 * 60 * 1000 };

function sign(payload: string) {
	return keyedHash(payload, 'login-challenge');
}

export function setLoginChallenge(cookies: Cookies, userId: string) {
	const expires = Date.now() + CHALLENGE.ttlMs;
	const payload = `${userId}.${expires}`;
	cookies.set(CHALLENGE.name, `${payload}.${sign(payload)}`, {
		path: CHALLENGE.path,
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: new Date(expires)
	});
}

/** The user id from a valid, unexpired challenge cookie, or null. */
export function readLoginChallenge(cookies: Cookies): string | null {
	const raw = cookies.get(CHALLENGE.name);
	if (!raw) return null;
	const [userId, expires, mac] = raw.split('.');
	if (!userId || !expires || !mac) return null;
	const expected = Buffer.from(sign(`${userId}.${expires}`));
	const given = Buffer.from(mac);
	if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
	if (Number(expires) < Date.now()) return null;
	return userId;
}

export function clearLoginChallenge(cookies: Cookies) {
	cookies.delete(CHALLENGE.name, { path: CHALLENGE.path, secure: !dev });
}
