/**
 * SymphoKart's GST invoices to merchants (Billing → Invoices). One invoice
 * per paid subscription, issued when the team confirms the payment and
 * emailed to the store owner inside their setup invite, with a link to view,
 * print or save it (Stores → store → Invoice).
 *
 * An invoice is never edited: SymphoKart's and the merchant's details are
 * copied onto it when it is issued. A mistake is corrected with a credit
 * note (later), not by changing the invoice.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	billingCounters,
	merchantUsers,
	stores,
	subscriptionInvoices,
	subscriptions,
	type InvoiceBuyer,
	type InvoiceSeller,
	type SubscriptionInvoice
} from '$lib/server/db/schema';
import { audit } from '$lib/server/platform-ops/audit';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { subscriptionInvoiceEmail, type InvoiceSummary } from '$lib/server/communication/templates';
import { getProfile } from '$lib/server/tenant/profile';
import { rootUrl } from '$lib/server/tenant/urls';
import { financialYear } from '$lib/commerce/tax';
import { formatDate } from '$lib/format';
import { durationLabel } from '$lib/plans';
import { subscriptionInvoiceNumber, subscriptionInvoiceTax } from '$lib/subscription-invoice';
import { getBillingSettings } from './settings';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SymphoKart's own SAC when none is set in Billing settings (to confirm with a CA). */
const FALLBACK_SAC = '998315';

async function nextNumber(fy: string): Promise<number> {
	const [row] = await db
		.insert(billingCounters)
		.values({ name: 'invoice', financialYear: fy, value: 1 })
		.onConflictDoUpdate({
			target: [billingCounters.name, billingCounters.financialYear],
			set: { value: sql`${billingCounters.value} + 1` }
		})
		.returning({ value: billingCounters.value });
	return row!.value;
}

export async function invoiceForSubscription(subscriptionId: string) {
	const [row] = await db
		.select()
		.from(subscriptionInvoices)
		.where(eq(subscriptionInvoices.subscriptionId, subscriptionId))
		.limit(1);
	return row ?? null;
}

/**
 * Issues the invoice for a paid subscription, or returns the one already
 * issued. The number is taken only after every check has passed, so a
 * refused call never leaves a gap in the series.
 */
export async function issueInvoice(subscriptionId: string): Promise<SubscriptionInvoice> {
	const existing = await invoiceForSubscription(subscriptionId);
	if (existing) return existing;

	const [sub] = await db
		.select({
			id: subscriptions.id,
			storeId: subscriptions.storeId,
			status: subscriptions.status,
			planName: subscriptions.planName,
			months: subscriptions.months,
			pricePaise: subscriptions.pricePaise,
			discountPaise: subscriptions.discountPaise,
			gstRateBp: subscriptions.gstRateBp,
			gstPaise: subscriptions.gstPaise,
			totalPaise: subscriptions.totalPaise,
			paymentReference: subscriptions.paymentReference,
			upiTransactionId: subscriptions.upiTransactionId,
			paidAt: subscriptions.paidAt,
			startsAt: subscriptions.startsAt,
			endsAt: subscriptions.endsAt,
			storeName: stores.name
		})
		.from(subscriptions)
		.innerJoin(stores, eq(stores.id, subscriptions.storeId))
		.where(eq(subscriptions.id, subscriptionId))
		.limit(1);
	if (!sub || sub.status === 'awaiting_payment' || !sub.paidAt || !sub.startsAt || !sub.endsAt)
		throw new Error(`Subscription ${subscriptionId} is not paid: no invoice.`);

	const [[owner], profile, settings] = await Promise.all([
		db
			.select({ name: merchantUsers.name, email: merchantUsers.email, phone: merchantUsers.phone })
			.from(merchantUsers)
			.where(and(eq(merchantUsers.storeId, sub.storeId), eq(merchantUsers.role, 'owner')))
			.limit(1),
		getProfile(sub.storeId),
		getBillingSettings()
	]);

	const seller: InvoiceSeller = {
		legalName: settings.legalName || 'SymphoKart',
		gstin: settings.gstin,
		address: [settings.address, [settings.city, settings.pincode].filter(Boolean).join(' – ')]
			.filter(Boolean)
			.join('\n'),
		stateCode: settings.stateCode
	};
	const buyerAddress = profile
		? [
				[profile.addressLine1, profile.addressLine2].filter(Boolean).join(', '),
				[profile.city, profile.pincode].filter(Boolean).join(' – ')
			]
				.filter(Boolean)
				.join('\n')
		: '';
	const buyer: InvoiceBuyer = {
		storeName: sub.storeName,
		name: profile?.legalName || owner?.name || sub.storeName,
		contactName: owner?.name ?? '',
		email: owner?.email ?? '',
		phone: profile?.phone ?? owner?.phone ?? null,
		gstin: profile?.gstRegistered ? (profile.gstin ?? null) : null,
		address: buyerAddress || null,
		stateCode: profile?.stateCode ?? null
	};

	const tax = subscriptionInvoiceTax(sub, seller.stateCode, buyer.stateCode);
	const plan = sub.planName ?? durationLabel(sub.months);
	const fy = financialYear(sub.paidAt);
	const n = await nextNumber(fy);

	const [row] = await db
		.insert(subscriptionInvoices)
		.values({
			number: subscriptionInvoiceNumber(fy, n),
			financialYear: fy,
			storeId: sub.storeId,
			subscriptionId: sub.id,
			issuedAt: sub.paidAt,
			seller,
			buyer,
			placeOfSupply: tax.placeOfSupply,
			sacCode: settings.sacCode || FALLBACK_SAC,
			description: `SymphoKart online store subscription: ${plan}`,
			periodStart: sub.startsAt,
			periodEnd: sub.endsAt,
			gstRateBp: sub.gstRateBp,
			discountPaise: sub.discountPaise,
			taxablePaise: tax.taxablePaise,
			cgstPaise: tax.cgstPaise,
			sgstPaise: tax.sgstPaise,
			igstPaise: tax.igstPaise,
			totalPaise: tax.totalPaise,
			paymentReference: sub.paymentReference,
			upiTransactionId: sub.upiTransactionId,
			viewKey: randomBytes(18).toString('base64url')
		})
		.onConflictDoNothing({ target: subscriptionInvoices.subscriptionId })
		.returning();
	if (!row) return (await invoiceForSubscription(subscriptionId))!;

	await audit({
		storeId: sub.storeId,
		actorType: 'system',
		action: 'invoice.issued',
		metadata: { number: row.number, totalPaise: row.totalPaise }
	});
	return row;
}

/** Link the merchant uses to open the invoice without signing in. */
export function invoiceViewUrl(current: URL, inv: Pick<SubscriptionInvoice, 'id' | 'viewKey'>) {
	return rootUrl(current, `/invoice/${inv.id}?k=${encodeURIComponent(inv.viewKey)}`);
}

/** The invoice as the emails show it. */
export function invoiceSummary(inv: SubscriptionInvoice, current: URL): InvoiceSummary {
	return {
		number: inv.number,
		issuedOn: formatDate(inv.issuedAt),
		planName: inv.description.replace(/^.*: /, ''),
		period: `${formatDate(inv.periodStart)} – ${formatDate(inv.periodEnd)}`,
		discountPaise: inv.discountPaise,
		taxablePaise: inv.taxablePaise,
		gstRateBp: inv.gstRateBp,
		cgstPaise: inv.cgstPaise,
		sgstPaise: inv.sgstPaise,
		igstPaise: inv.igstPaise,
		totalPaise: inv.totalPaise,
		paymentReference: inv.paymentReference,
		upiTransactionId: inv.upiTransactionId,
		invoiceUrl: invoiceViewUrl(current, inv)
	};
}

export async function markInvoiceEmailed(id: string) {
	await db
		.update(subscriptionInvoices)
		.set({ emailedAt: new Date() })
		.where(eq(subscriptionInvoices.id, id));
}

/**
 * Emails the invoice on its own to the store owner: to resend it, or when
 * there is no invite to send it with. Records failures for the team.
 */
export async function emailInvoice(
	inv: SubscriptionInvoice,
	current: URL,
	resentBy?: string
): Promise<Delivery | 'failed'> {
	try {
		const delivery = await sendEmail(
			subscriptionInvoiceEmail({
				homeUrl: rootUrl(current),
				to: inv.buyer.email,
				name: inv.buyer.contactName || inv.buyer.name,
				storeName: inv.buyer.storeName,
				...invoiceSummary(inv, current)
			})
		);
		await markInvoiceEmailed(inv.id);
		if (resentBy) {
			await audit({
				storeId: inv.storeId,
				actorType: 'platform',
				actorId: resentBy,
				action: 'invoice.resent',
				metadata: { number: inv.number }
			});
		}
		return delivery;
	} catch (err) {
		console.error(`[email] Invoice ${inv.number} failed:`, (err as Error).message);
		await audit({
			storeId: inv.storeId,
			actorType: 'system',
			action: 'invoice.email_failed',
			metadata: { number: inv.number }
		}).catch(() => {});
		return 'failed';
	}
}

/**
 * Issues the invoice without ever throwing: the payment is already recorded,
 * so a failure only leaves the invoice for the team to create from
 * the store page in Sympho Admin.
 */
export async function tryIssueInvoice(subscriptionId: string) {
	try {
		return await issueInvoice(subscriptionId);
	} catch (err) {
		console.error(
			`[billing] Invoice for subscription ${subscriptionId} failed:`,
			(err as Error).message
		);
		return null;
	}
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function getInvoice(id: string) {
	if (!UUID.test(id)) return null;
	const [row] = await db
		.select()
		.from(subscriptionInvoices)
		.where(eq(subscriptionInvoices.id, id))
		.limit(1);
	return row ?? null;
}

/** For the merchant's link: the invoice only if the key matches. */
export async function getInvoiceByKey(id: string, key: string) {
	const inv = await getInvoice(id);
	if (!inv || !key) return null;
	const a = Buffer.from(inv.viewKey);
	const b = Buffer.from(key);
	return a.length === b.length && timingSafeEqual(a, b) ? inv : null;
}
