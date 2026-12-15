/**
 * SymphoKart's own subscriptions: what a merchant pays SymphoKart (never
 * the merchant's customer payments, which go to the merchant's gateway).
 *
 * Payment is by UPI to SymphoKart's account. The email carries a UPI QR with
 * the amount and a reference filled in; the team checks the bank and confirms
 * it in Sympho Admin (Phase 4 can swap in Razorpay's webhook for that step).
 */
import { randomBytes } from 'node:crypto';
import { and, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { merchantUsers, stores, subscriptionInvoices, subscriptions } from '$lib/server/db/schema';
import { audit } from '$lib/server/platform-ops/audit';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { paymentRequestEmail } from '$lib/server/communication/templates';
import { rootUrl } from '$lib/server/tenant/urls';
import { durationLabel, GST_RATE_PERCENT } from '$lib/plans';
import { getBillingSettings } from './settings';

// ---------------------------------------------------------------------------
// UPI
// ---------------------------------------------------------------------------

export class MissingUpiConfigError extends Error {
	constructor() {
		super('No UPI ID in Billing settings: cannot ask merchants for payment.');
	}
}

/**
 * Demo UPI ID for local development when SYMPHOKART_UPI_ID is not set. The
 * ".invalid" handle belongs to no bank, so a UPI app refuses to pay it and no
 * money can reach a stranger by mistake. Never used in production.
 */
export const DEMO_UPI_ID = 'symphokart.demo@invalid';

/**
 * SymphoKart's UPI ID and payee name: from Billing settings, else the
 * SYMPHOKART_UPI_ID / SYMPHOKART_UPI_NAME environment variables. Not secret.
 * In `npm run dev` with neither, falls back to the demo ID (demo: true) so
 * onboarding can be tried end to end.
 */
export async function upiConfig(): Promise<{
	upiId: string;
	payeeName: string;
	demo: boolean;
} | null> {
	const settings = await getBillingSettings();
	const payeeName =
		settings.upiName || env.SYMPHOKART_UPI_NAME?.trim() || settings.legalName || 'SymphoKart';
	const upiId = settings.upiId || env.SYMPHOKART_UPI_ID?.trim();
	if (upiId) return { upiId, payeeName, demo: false };
	return dev ? { upiId: DEMO_UPI_ID, payeeName, demo: true } : null;
}

/** e.g. "kaveri-silks" → "SK-KAVERISIL-7F3K". Random part so it cannot be guessed. */
export function newPaymentReference(slug: string): string {
	const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const rand = [...randomBytes(4)].map((b) => alphabet[b % alphabet.length]).join('');
	const name =
		slug
			.replace(/[^a-z0-9]/gi, '')
			.toUpperCase()
			.slice(0, 8) || 'STORE';
	return `SK-${name}-${rand}`;
}

/**
 * The upi://pay link inside the QR. Any UPI app (GPay, PhonePe, Paytm, BHIM)
 * opens it with the payee, amount and note already filled in.
 */
export function upiPayUri(i: {
	upiId: string;
	payeeName: string;
	totalPaise: number;
	reference: string;
}): string {
	const params = new URLSearchParams({
		pa: i.upiId,
		pn: i.payeeName,
		am: (i.totalPaise / 100).toFixed(2),
		cu: 'INR',
		tn: i.reference
	});
	return `upi://pay?${params}`;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function latestSubscription(storeId: string) {
	const [row] = await db
		.select()
		.from(subscriptions)
		.where(eq(subscriptions.storeId, storeId))
		.orderBy(desc(subscriptions.createdAt))
		.limit(1);
	return row ?? null;
}

/** For the public payment page, which only knows the reference. */
export async function findSubscriptionByReference(reference: string) {
	const [row] = await db
		.select({
			reference: subscriptions.paymentReference,
			planName: subscriptions.planName,
			months: subscriptions.months,
			pricePaise: subscriptions.pricePaise,
			gstPaise: subscriptions.gstPaise,
			totalPaise: subscriptions.totalPaise,
			status: subscriptions.status,
			storeName: stores.name
		})
		.from(subscriptions)
		.innerJoin(stores, eq(stores.id, subscriptions.storeId))
		.where(eq(subscriptions.paymentReference, reference))
		.limit(1);
	return row ?? null;
}

// ---------------------------------------------------------------------------
// Billing → Subscriptions list
// ---------------------------------------------------------------------------

export const SUBSCRIPTION_FILTERS = ['all', 'awaiting', 'active', 'ending', 'ended'] as const;
export type SubscriptionFilter = (typeof SUBSCRIPTION_FILTERS)[number];

/** Days before the end date that count as "ending soon". */
export const ENDING_SOON_DAYS = 30;

function filterWhere(f: SubscriptionFilter): SQL | undefined {
	const soon = sql`now() + make_interval(days => ${ENDING_SOON_DAYS})`;
	switch (f) {
		case 'awaiting':
			return eq(subscriptions.status, 'awaiting_payment');
		case 'active':
			return sql`${subscriptions.status} = 'active' and ${subscriptions.endsAt} > now()`;
		case 'ending':
			return sql`${subscriptions.status} = 'active' and ${subscriptions.endsAt} > now() and ${subscriptions.endsAt} <= ${soon}`;
		case 'ended':
			return sql`(${subscriptions.status} = 'expired' or (${subscriptions.status} = 'active' and ${subscriptions.endsAt} <= now()))`;
		default:
			return undefined;
	}
}

/** Every subscription, newest first, with its store, owner and invoice. */
export async function listSubscriptions(opts: { filter: SubscriptionFilter; q?: string }) {
	const q = opts.q?.trim();
	const like = q ? `%${q.replace(/[%_\\]/g, '\\$&')}%` : null;
	return db
		.select({
			id: subscriptions.id,
			storeId: stores.id,
			storeName: stores.name,
			storeSlug: stores.slug,
			ownerName: merchantUsers.name,
			ownerEmail: merchantUsers.email,
			planName: subscriptions.planName,
			months: subscriptions.months,
			totalPaise: subscriptions.totalPaise,
			status: subscriptions.status,
			paymentReference: subscriptions.paymentReference,
			paidAt: subscriptions.paidAt,
			startsAt: subscriptions.startsAt,
			endsAt: subscriptions.endsAt,
			createdAt: subscriptions.createdAt,
			invoiceId: subscriptionInvoices.id,
			invoiceNumber: subscriptionInvoices.number,
			invoiceEmailedAt: subscriptionInvoices.emailedAt
		})
		.from(subscriptions)
		.innerJoin(stores, eq(stores.id, subscriptions.storeId))
		.leftJoin(
			merchantUsers,
			and(eq(merchantUsers.storeId, subscriptions.storeId), eq(merchantUsers.role, 'owner'))
		)
		.leftJoin(subscriptionInvoices, eq(subscriptionInvoices.subscriptionId, subscriptions.id))
		.where(
			and(
				filterWhere(opts.filter),
				like
					? or(
							ilike(stores.name, like),
							ilike(merchantUsers.email, like),
							ilike(subscriptions.paymentReference, like),
							ilike(subscriptionInvoices.number, like)
						)
					: undefined
			)
		)
		.orderBy(desc(subscriptions.createdAt))
		.limit(500);
}

/** How many subscriptions each filter tab holds. */
export async function subscriptionCounts(): Promise<Record<SubscriptionFilter, number>> {
	const n = (where: SQL | undefined) =>
		sql<number>`count(*) filter (where ${where ?? sql`true`})`.mapWith(Number);
	const [row] = await db
		.select({
			all: n(undefined),
			awaiting: n(filterWhere('awaiting')),
			active: n(filterWhere('active')),
			ending: n(filterWhere('ending')),
			ended: n(filterWhere('ended'))
		})
		.from(subscriptions);
	return row!;
}

// ---------------------------------------------------------------------------
// Payment request email
// ---------------------------------------------------------------------------

export function paymentPageUrl(current: URL, reference: string) {
	return rootUrl(current, `/pay/${encodeURIComponent(reference)}`);
}

export async function emailPaymentRequest(args: {
	storeId: string;
	storeName: string;
	ownerName: string;
	ownerEmail: string;
	subscription: {
		planName: string | null;
		months: number;
		pricePaise: number;
		gstPaise: number;
		totalPaise: number;
		paymentReference: string;
	};
	current: URL;
}): Promise<Delivery | 'failed'> {
	const upi = await upiConfig();
	try {
		if (!upi) throw new MissingUpiConfigError();
		const payUrl = paymentPageUrl(args.current, args.subscription.paymentReference);
		return await sendEmail(
			paymentRequestEmail({
				homeUrl: rootUrl(args.current),
				to: args.ownerEmail,
				name: args.ownerName,
				storeName: args.storeName,
				planLabel: args.subscription.planName ?? durationLabel(args.subscription.months),
				pricePaise: args.subscription.pricePaise,
				gstPaise: args.subscription.gstPaise,
				gstRatePercent: GST_RATE_PERCENT,
				totalPaise: args.subscription.totalPaise,
				upiId: upi.upiId,
				payeeName: upi.payeeName,
				reference: args.subscription.paymentReference,
				payUrl,
				qrUrl: `${payUrl}/qr.png`
			})
		);
	} catch (err) {
		console.error(
			`[email] Payment request for store ${args.storeId} failed:`,
			(err as Error).message
		);
		// Recorded so the dashboard can flag it until the email is re-sent.
		await audit({
			storeId: args.storeId,
			actorType: 'system',
			action: 'store.payment_email_failed'
		}).catch(() => {});
		return 'failed';
	}
}
