/**
 * Sign-in throttling for Sympho Admin, kept in Postgres because Vercel
 * functions share no memory. Failures are counted over a window by email
 * (one account under attack) and by IP (one attacker trying many accounts).
 */
import { and, count, eq, gt, lt } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { platformAuthAttempts } from '$lib/server/db/schema';

type Kind = (typeof platformAuthAttempts.$inferInsert)['kind'];

const MINUTE = 60_000;

export const LIMITS: Record<Kind, { windowMs: number; perEmail: number; perIp: number }> = {
	/** 5 wrong passwords for one email in 15 minutes, 20 from one IP. */
	password: { windowMs: 15 * MINUTE, perEmail: 5, perIp: 20 },
	/** 5 wrong two-step codes for one account in 15 minutes. */
	two_step: { windowMs: 15 * MINUTE, perEmail: 5, perIp: 20 },
	/** 3 reset emails per address an hour, 10 requests from one IP. */
	reset_request: { windowMs: 60 * MINUTE, perEmail: 3, perIp: 10 }
};

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

/** True when this email or IP has used up its attempts for the window. */
export async function isThrottled(kind: Kind, email: string, ip: string | null): Promise<boolean> {
	const limit = LIMITS[kind];
	const since = new Date(Date.now() - limit.windowMs);
	const recent = (
		field: typeof platformAuthAttempts.email | typeof platformAuthAttempts.ip,
		value: string
	) =>
		db
			.select({ n: count() })
			.from(platformAuthAttempts)
			.where(
				and(
					eq(platformAuthAttempts.kind, kind),
					eq(field, value),
					gt(platformAuthAttempts.createdAt, since)
				)
			);

	const [[byEmail], byIp] = await Promise.all([
		recent(platformAuthAttempts.email, normaliseEmail(email)),
		ip ? recent(platformAuthAttempts.ip, ip) : Promise.resolve([{ n: 0 }])
	]);
	return (byEmail?.n ?? 0) >= limit.perEmail || (byIp[0]?.n ?? 0) >= limit.perIp;
}

/** Record one attempt, and clear out rows older than a day while here. */
export async function recordAttempt(kind: Kind, email: string, ip: string | null) {
	await db.batch([
		db.insert(platformAuthAttempts).values({ kind, email: normaliseEmail(email), ip }),
		db
			.delete(platformAuthAttempts)
			.where(lt(platformAuthAttempts.createdAt, new Date(Date.now() - 24 * 60 * MINUTE)))
	]);
}

/** After a successful sign-in, that account's failure count starts again. */
export async function clearAttempts(kind: Kind, email: string) {
	await db
		.delete(platformAuthAttempts)
		.where(
			and(
				eq(platformAuthAttempts.kind, kind),
				eq(platformAuthAttempts.email, normaliseEmail(email))
			)
		);
}

export function throttleMessage(kind: Kind): string {
	const minutes = LIMITS[kind].windowMs / MINUTE;
	return kind === 'reset_request'
		? `Too many reset requests. Try again in ${minutes} minutes.`
		: `Too many attempts. Wait ${minutes} minutes, then try again.`;
}
