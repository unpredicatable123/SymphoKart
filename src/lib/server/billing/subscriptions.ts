/**
 * SymphoKart's own subscriptions: what a merchant pays SymphoKart (never
 * the merchant's customer payments, which go to the merchant's gateway).
 *
 * Payment is by UPI to SymphoKart's account. The email carries a UPI QR with
 * the amount and a reference filled in; the team checks the bank and confirms
 * it in Sympho Admin (Phase 4 can swap in Razorpay's webhook for that step).
 */
import { randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { stores, subscriptions } from '$lib/server/db/schema';
import { audit } from '$lib/server/platform-ops/audit';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { paymentRequestEmail } from '$lib/server/communication/templates';
import { rootUrl } from '$lib/server/tenant/urls';
import { DEFAULT_GST_RATE_BP, durationLabel } from '$lib/plans';
import { getBillingSettings } from './settings';

// ---------------------------------------------------------------------------
// UPI
// ---------------------------------------------------------------------------

export class MissingUpiConfigError extends Error {
	constructor() {
		super('No UPI ID in Your account → Billing: cannot ask merchants for payment.');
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
			discountPaise: subscriptions.discountPaise,
			gstRateBp: subscriptions.gstRateBp,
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
		discountPaise?: number;
		gstRateBp?: number;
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
				discountPaise: args.subscription.discountPaise ?? 0,
				gstRatePercent: (args.subscription.gstRateBp ?? DEFAULT_GST_RATE_BP) / 100,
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
