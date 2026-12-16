/**
 * The store owner's side of SymphoKart's subscription: what they are on,
 * their invoices, and renewing. A renewal is a new subscription row waiting
 * for payment, paid by the same UPI QR as at onboarding and confirmed by the
 * team in Sympho Admin → Stores (confirmPayment). Every query is filtered by
 * the store id from the request's host.
 */
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import { stores, subscriptionInvoices, subscriptions } from '$lib/server/db/schema';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { emailPaymentRequest, newPaymentReference, paymentPageUrl } from './subscriptions';
import { invoiceViewUrl } from './invoices';
import { findActivePlan } from './plans';
import { priceBreakdown } from '$lib/plans';
import type { Delivery } from '$lib/server/communication/email';

export class RenewalError extends Error {}

/** Current plan, a renewal waiting for payment, and every invoice. */
export async function merchantSubscription(storeId: string, current: URL) {
	const [paid, pendingRows, invoices] = await Promise.all([
		db
			.select()
			.from(subscriptions)
			.where(and(eq(subscriptions.storeId, storeId), isNotNull(subscriptions.paidAt)))
			.orderBy(desc(subscriptions.endsAt)),
		db
			.select()
			.from(subscriptions)
			.where(and(eq(subscriptions.storeId, storeId), eq(subscriptions.status, 'awaiting_payment')))
			.limit(1),
		db
			.select({
				id: subscriptionInvoices.id,
				number: subscriptionInvoices.number,
				issuedAt: subscriptionInvoices.issuedAt,
				periodStart: subscriptionInvoices.periodStart,
				periodEnd: subscriptionInvoices.periodEnd,
				totalPaise: subscriptionInvoices.totalPaise,
				description: subscriptionInvoices.description,
				viewKey: subscriptionInvoices.viewKey
			})
			.from(subscriptionInvoices)
			.where(eq(subscriptionInvoices.storeId, storeId))
			.orderBy(desc(subscriptionInvoices.issuedAt))
	]);

	const now = Date.now();
	// The plan running today, else the next one paid for, else the last one that ended.
	const running = paid.find(
		(s) => s.startsAt && s.endsAt && s.startsAt.getTime() <= now && s.endsAt.getTime() > now
	);
	const upcoming = paid.find((s) => s.startsAt && s.startsAt.getTime() > now) ?? null;
	const currentPlan = running ?? upcoming ?? paid[0] ?? null;
	/** The date the store is paid up to: the latest end among paid plans. */
	const paidUntil = paid[0]?.endsAt ?? null;

	const pending = pendingRows[0] ?? null;
	return {
		current: currentPlan,
		upcoming: running ? upcoming : null,
		paidUntil,
		pending: pending
			? { ...pending, payUrl: paymentPageUrl(current, pending.paymentReference) }
			: null,
		invoices: invoices.map(({ viewKey, ...inv }) => ({
			...inv,
			url: invoiceViewUrl(current, { id: inv.id, viewKey })
		}))
	};
}

/** Just enough for the reminder on the owner's Home: paid-up date and any unpaid renewal. */
export async function subscriptionNotice(storeId: string) {
	const [[paid], [pending]] = await Promise.all([
		db
			.select({ endsAt: subscriptions.endsAt })
			.from(subscriptions)
			.where(and(eq(subscriptions.storeId, storeId), isNotNull(subscriptions.paidAt)))
			.orderBy(desc(subscriptions.endsAt))
			.limit(1),
		db
			.select({ totalPaise: subscriptions.totalPaise })
			.from(subscriptions)
			.where(and(eq(subscriptions.storeId, storeId), eq(subscriptions.status, 'awaiting_payment')))
			.limit(1)
	]);
	return { paidUntil: paid?.endsAt ?? null, pendingPaise: pending?.totalPaise ?? null };
}

/**
 * The owner picks a plan to renew with. Creates a subscription waiting for
 * payment and emails them the UPI QR, exactly like onboarding. One renewal
 * request at a time.
 */
export async function requestRenewal(args: {
	store: { id: string; name: string; slug: string };
	owner: { id: string; name: string; email: string };
	planId: string;
	current: URL;
}): Promise<{ delivery: Delivery | 'failed' }> {
	const plan = await findActivePlan(args.planId);
	if (!plan) throw new RenewalError('Choose one of the plans on offer.');

	const [store] = await db
		.select({ status: stores.status })
		.from(stores)
		.where(eq(stores.id, args.store.id))
		.limit(1);
	// An unpaid onboarding is paid through its own payment email, not renewed.
	if (!store || store.status === 'awaiting_payment') {
		throw new RenewalError('Your first payment has not been confirmed yet.');
	}

	const price = priceBreakdown(plan);
	let created;
	try {
		[created] = await db
			.insert(subscriptions)
			.values({
				storeId: args.store.id,
				planId: plan.id,
				planName: plan.name,
				months: plan.months,
				pricePaise: price.pricePaise,
				discountPaise: price.discountPaise,
				gstRateBp: price.gstRateBp,
				gstPaise: price.gstPaise,
				totalPaise: price.totalPaise,
				paymentReference: newPaymentReference(args.store.slug)
			})
			.returning();
	} catch (err) {
		// The database allows one unpaid subscription per store.
		if (isUniqueViolation(err, 'subscriptions_one_awaiting_per_store')) {
			throw new RenewalError(
				'A renewal is already waiting for payment. Pay it, or cancel it to choose another plan.'
			);
		}
		throw err;
	}
	if (!created) throw new Error('Renewal was not saved');

	await auditInsert({
		storeId: args.store.id,
		actorType: 'merchant',
		actorId: args.owner.id,
		action: 'subscription.renewal_requested',
		metadata: { months: plan.months, totalPaise: price.totalPaise }
	});
	const delivery = await emailPaymentRequest({
		storeId: args.store.id,
		storeName: args.store.name,
		ownerName: args.owner.name,
		ownerEmail: args.owner.email,
		subscription: created,
		current: args.current
	});
	return { delivery };
}

/** Withdraw a renewal nobody has paid for yet (the owner, or the team on Stores). */
export async function cancelRenewal(
	storeId: string,
	actor: { type: 'merchant' | 'platform'; id: string }
): Promise<boolean> {
	const [store] = await db
		.select({ status: stores.status })
		.from(stores)
		.where(eq(stores.id, storeId))
		.limit(1);
	// Onboarding payments go with their store (Remove on Stores), not here.
	if (!store || store.status === 'awaiting_payment') return false;
	const [row] = await db
		.delete(subscriptions)
		.where(and(eq(subscriptions.storeId, storeId), eq(subscriptions.status, 'awaiting_payment')))
		.returning({ id: subscriptions.id });
	if (!row) return false;
	await auditInsert({
		storeId,
		actorType: actor.type,
		actorId: actor.id,
		action: 'subscription.renewal_cancelled'
	});
	return true;
}
