/**
 * Merchant signup on symphokart.com. It feeds the same flow as onboarding in
 * Sympho Admin: the store is created awaiting payment, the owner is emailed
 * the UPI request, and the invite goes out once the team confirms the money.
 *
 * The form is open to anyone, so it is limited: a few signups a day from one
 * address, a few unpaid stores per email, and an overall hourly cap. Counts
 * come from the audit log and the stores themselves.
 */
import { and, count, eq, gte, sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { auditLog, merchantUsers, stores } from '$lib/server/db/schema';
import { activePlans } from '$lib/server/billing/plans';
import { upiConfig } from '$lib/server/billing/subscriptions';
import { sendEmail } from '$lib/server/communication/email';
import { signupAlertEmail } from '$lib/server/communication/templates';
import { durationLabel, priceBreakdown } from '$lib/plans';
import { formatPhone } from '$lib/phone';
import { onboardMerchant, type OnboardInput } from './onboarding';
import { platformUrl, rootUrl, storeDisplayHost } from './urls';

const HOUR_MS = 60 * 60 * 1000;
export const SIGNUP_LIMITS = { perIpPerDay: 5, unpaidPerEmail: 2, perHour: 40 } as const;

/** Signup needs at least one plan on offer and a UPI ID to be paid at. */
export async function signupOffer() {
	const [upi, plans] = await Promise.all([upiConfig(), activePlans()]);
	return { open: !!upi && plans.length > 0, plans };
}

/** Why this signup is refused for now, or null to go ahead. */
export async function signupLimit(email: string, ip: string | null): Promise<string | null> {
	const now = Date.now();
	const signups = (since: number) =>
		and(eq(auditLog.action, 'store.signed_up'), gte(auditLog.createdAt, new Date(since)));
	const [[hour], [fromIp], [unpaid]] = await Promise.all([
		db
			.select({ n: count() })
			.from(auditLog)
			.where(signups(now - HOUR_MS)),
		db
			.select({ n: count() })
			.from(auditLog)
			.where(and(signups(now - 24 * HOUR_MS), sql`${auditLog.metadata}->>'ip' = ${ip ?? ''}`)),
		db
			.select({ n: count() })
			.from(stores)
			.innerJoin(
				merchantUsers,
				and(eq(merchantUsers.storeId, stores.id), eq(merchantUsers.role, 'owner'))
			)
			.where(
				and(
					eq(stores.status, 'awaiting_payment'),
					sql`lower(${merchantUsers.email}) = ${email.toLowerCase()}`
				)
			)
	]);
	if ((unpaid?.n ?? 0) >= SIGNUP_LIMITS.unpaidPerEmail) {
		return 'You already have stores waiting for payment with this email. Check your inbox for the payment request.';
	}
	if (ip && (fromIp?.n ?? 0) >= SIGNUP_LIMITS.perIpPerDay) {
		return 'Too many signups from your network today. Try again tomorrow, or write to us.';
	}
	if ((hour?.n ?? 0) >= SIGNUP_LIMITS.perHour) {
		return 'We are getting a lot of signups right now. Please try again in an hour.';
	}
	return null;
}

/** Creates the store and its payment request, and tells the team. */
export async function signUpMerchant(input: OnboardInput, ip: string | null, current: URL) {
	const created = await onboardMerchant(input, null, current, ip);
	await alertTeam(input, created, current);
	return created;
}

/** Never fails the signup: the store also shows under Stores → Awaiting payment. */
async function alertTeam(
	input: OnboardInput,
	created: { storeId: string; paymentReference: string },
	current: URL
) {
	const to = env.PLATFORM_ALERT_EMAIL;
	if (!to) return;
	try {
		await sendEmail(
			signupAlertEmail({
				homeUrl: rootUrl(current),
				to,
				storeName: input.storeName,
				address: storeDisplayHost(input.slug),
				ownerName: input.ownerName,
				ownerEmail: input.ownerEmail,
				ownerPhone: formatPhone(input.ownerPhone),
				planLabel: input.plan.name || durationLabel(input.plan.months),
				totalPaise: priceBreakdown(input.plan).totalPaise,
				reference: created.paymentReference,
				storePageUrl: platformUrl(current, `/stores/${created.storeId}`)
			})
		);
	} catch (err) {
		console.error(`[email] Signup alert ${created.storeId} failed:`, (err as Error).message);
	}
}
