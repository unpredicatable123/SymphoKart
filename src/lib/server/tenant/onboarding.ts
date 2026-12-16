/**
 * Merchant onboarding (Sympho Admin):
 *
 *   1. onboardMerchant: create the store ("awaiting payment"), its owner
 *      account and a subscription for the chosen plan, then email the owner
 *      the payment request (UPI QR). No invite yet.
 *   2. confirmPayment: the team has seen the money arrive. The subscription
 *      starts today, the store moves to "setup", and the owner's invite
 *      link is emailed.
 *
 * The website signup form (signup.ts) feeds into the same flow, with no actor.
 */
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import {
	merchantInvites,
	merchantUsers,
	stores,
	subscriptionInvoices,
	subscriptions
} from '$lib/server/db/schema';
import { audit, auditInsert } from '$lib/server/platform-ops/audit';
import { DAY_MS, generateToken, hashToken, INVITE_TTL_MS } from '$lib/server/identity/tokens';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { merchantInviteEmail, type InvoiceSummary } from '$lib/server/communication/templates';
import { rootUrl, storeUrl } from '$lib/server/tenant/urls';
import { emailPaymentRequest, newPaymentReference } from '$lib/server/billing/subscriptions';
import { addMonths, priceBreakdown, type Plan } from '$lib/plans';
import {
	emailInvoice,
	invoiceSummary,
	markInvoiceEmailed,
	tryIssueInvoice
} from '$lib/server/billing/invoices';
import type { SubscriptionInvoice } from '$lib/server/db/schema';

export type OnboardInput = {
	storeName: string;
	slug: string;
	ownerName: string;
	ownerEmail: string;
	ownerPhone: string;
	plan: Plan;
};

/**
 * Creates the store, owner and subscription in one transaction, then emails
 * the payment request. If the email fails the store still exists and the
 * request can be re-sent from the store page.
 *
 * `actorId` is the team member onboarding the merchant, or null when the
 * merchant signed up on symphokart.com (`ip` is then kept in the audit entry,
 * where signup.ts counts it to stop abuse).
 */
export async function onboardMerchant(
	input: OnboardInput,
	actorId: string | null,
	current: URL,
	ip: string | null = null
) {
	const storeId = crypto.randomUUID();
	const price = priceBreakdown(input.plan);
	const subscription = {
		planId: input.plan.id,
		planName: input.plan.name,
		months: input.plan.months,
		pricePaise: price.pricePaise,
		discountPaise: price.discountPaise,
		gstRateBp: price.gstRateBp,
		gstPaise: price.gstPaise,
		totalPaise: price.totalPaise,
		paymentReference: newPaymentReference(input.slug)
	};

	await db.batch([
		db.insert(stores).values({
			id: storeId,
			slug: input.slug,
			name: input.storeName,
			status: 'awaiting_payment',
			createdByPlatformUserId: actorId
		}),
		db.insert(merchantUsers).values({
			storeId,
			email: input.ownerEmail,
			name: input.ownerName,
			phone: input.ownerPhone,
			role: 'owner',
			status: 'invited'
		}),
		db.insert(subscriptions).values({
			storeId,
			...subscription,
			createdByPlatformUserId: actorId
		}),
		auditInsert({
			storeId,
			actorType: actorId ? 'platform' : 'system',
			actorId,
			action: actorId ? 'store.onboarded' : 'store.signed_up',
			metadata: {
				slug: input.slug,
				ownerEmail: input.ownerEmail,
				plan: input.plan.name,
				months: input.plan.months,
				totalPaise: price.totalPaise,
				...(actorId ? {} : { ip })
			}
		})
	]);

	const delivery = await emailPaymentRequest({
		storeId,
		storeName: input.storeName,
		ownerName: input.ownerName,
		ownerEmail: input.ownerEmail,
		subscription,
		current
	});
	return { storeId, delivery, paymentReference: subscription.paymentReference };
}

/** The store's owner, for emails. */
async function ownerOf(storeId: string) {
	const [row] = await db
		.select({
			slug: stores.slug,
			storeName: stores.name,
			storeStatus: stores.status,
			merchantUserId: merchantUsers.id,
			ownerName: merchantUsers.name,
			ownerEmail: merchantUsers.email,
			ownerStatus: merchantUsers.status
		})
		.from(stores)
		.innerJoin(
			merchantUsers,
			and(eq(merchantUsers.storeId, stores.id), eq(merchantUsers.role, 'owner'))
		)
		.where(eq(stores.id, storeId))
		.limit(1);
	return row ?? null;
}

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

/** Sends the payment request again (same amount and reference): onboarding or a renewal. */
export async function resendPaymentRequest(storeId: string, actorId: string, current: URL) {
	const [owner, [sub]] = await Promise.all([
		ownerOf(storeId),
		db
			.select()
			.from(subscriptions)
			.where(and(eq(subscriptions.storeId, storeId), eq(subscriptions.status, 'awaiting_payment')))
			.limit(1)
	]);
	if (!owner || !sub) {
		return { ok: false as const, reason: 'This store is not waiting for a payment.' };
	}
	await audit({ storeId, actorType: 'platform', actorId, action: 'store.payment_email_resent' });
	const delivery = await emailPaymentRequest({
		storeId,
		storeName: owner.storeName,
		ownerName: owner.ownerName,
		ownerEmail: owner.ownerEmail,
		subscription: sub,
		current
	});
	return { ok: true as const, delivery };
}

/**
 * The team saw the payment arrive. For a new store: starts the subscription
 * today, moves the store to "setup", issues the GST invoice and emails the
 * owner one message with their invite link and the invoice. For a renewal:
 * the new period starts when the paid one ends (today if it has ended), a
 * store that went offline comes back, and the invoice is emailed on its own.
 */
export async function confirmPayment(
	storeId: string,
	upiTransactionId: string,
	actorId: string,
	current: URL
) {
	const now = new Date();
	const [[store], [paidUp]] = await Promise.all([
		db.select({ status: stores.status }).from(stores).where(eq(stores.id, storeId)).limit(1),
		db
			.select({
				until: sql<Date | null>`max(${subscriptions.endsAt})`.mapWith(subscriptions.endsAt)
			})
			.from(subscriptions)
			.where(and(eq(subscriptions.storeId, storeId), isNotNull(subscriptions.paidAt)))
	]);
	if (!store) return { ok: false as const, reason: 'There is no payment waiting for this store.' };
	const renewal = store.status !== 'awaiting_payment';
	// A renewal paid early continues from the end of the current plan.
	const startsAt = paidUp?.until && paidUp.until.getTime() > now.getTime() ? paidUp.until : now;

	let claimed;
	try {
		// Claim first: only one request can move it out of awaiting_payment.
		claimed = await db
			.update(subscriptions)
			.set({
				status: 'active',
				upiTransactionId,
				paidAt: now,
				startsAt,
				confirmedByPlatformUserId: actorId
			})
			.where(and(eq(subscriptions.storeId, storeId), eq(subscriptions.status, 'awaiting_payment')))
			.returning({
				id: subscriptions.id,
				months: subscriptions.months,
				totalPaise: subscriptions.totalPaise
			});
	} catch (err) {
		if (isUniqueViolation(err, 'subscriptions_upi_transaction_id_key')) {
			return {
				ok: false as const,
				reason: 'This UPI transaction ID was already used to confirm another payment.'
			};
		}
		throw err;
	}
	const [sub] = claimed;
	if (!sub) return { ok: false as const, reason: 'There is no payment waiting for this store.' };

	const endsAt = addMonths(startsAt, sub.months);
	await db.batch([
		db.update(subscriptions).set({ endsAt }).where(eq(subscriptions.id, sub.id)),
		// A new store moves on to setup; a store that went offline when its plan
		// ended comes back (the owner publishes it again).
		db
			.update(stores)
			.set({ status: 'setup', updatedAt: now })
			.where(
				and(eq(stores.id, storeId), inArray(stores.status, ['awaiting_payment', 'suspended']))
			),
		auditInsert({
			storeId,
			actorType: 'platform',
			actorId,
			action: renewal ? 'subscription.renewed' : 'subscription.paid',
			metadata: {
				months: sub.months,
				totalPaise: sub.totalPaise,
				upiTransactionId,
				startsAt: startsAt.toISOString(),
				endsAt: endsAt.toISOString()
			}
		})
	]);

	// Never throws: if it fails, the store page offers “Create invoice”.
	const invoice = await tryIssueInvoice(sub.id);
	const invite = renewal
		? { ok: false as const, reason: 'Renewal: no invite.' }
		: await sendOwnerInvite(storeId, actorId, current, 'store.invite_sent', invoice);
	let invoiceDelivery: Delivery | 'failed' | null = null;
	if (invoice) {
		if (invite.ok) {
			invoiceDelivery = invite.delivery;
			if (invite.delivery !== 'failed') await markInvoiceEmailed(invoice.id);
		} else {
			// No invite to carry it (the owner already joined): send it on its own.
			invoiceDelivery = await emailInvoice(invoice, current);
		}
	}
	return {
		ok: true as const,
		renewal,
		startsAt,
		endsAt,
		reopened: store.status === 'suspended',
		invoice: invoice ? { number: invoice.number, delivery: invoiceDelivery } : null,
		inviteDelivery: invite.ok ? invite.delivery : ('failed' as const)
	};
}

// ---------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------

/** Revokes any open invite for the store's pending owner and sends a fresh one. */
export async function resendOwnerInvite(storeId: string, actorId: string, current: URL) {
	return sendOwnerInvite(storeId, actorId, current, 'store.invite_resent');
}

async function sendOwnerInvite(
	storeId: string,
	actorId: string,
	current: URL,
	action: 'store.invite_sent' | 'store.invite_resent',
	invoice?: SubscriptionInvoice | null
) {
	const row = await ownerOf(storeId);
	if (!row || row.ownerStatus !== 'invited') {
		return { ok: false as const, reason: 'The owner has already accepted the invite.' };
	}
	if (row.storeStatus === 'awaiting_payment') {
		return {
			ok: false as const,
			reason: 'The invite is sent once the payment is confirmed. Resend the payment email instead.'
		};
	}

	const token = generateToken();
	await db.batch([
		db
			.update(merchantInvites)
			.set({ revokedAt: new Date() })
			.where(
				and(
					eq(merchantInvites.storeId, storeId),
					eq(merchantInvites.merchantUserId, row.merchantUserId),
					isNull(merchantInvites.acceptedAt),
					isNull(merchantInvites.revokedAt)
				)
			),
		db.insert(merchantInvites).values({
			storeId,
			merchantUserId: row.merchantUserId,
			tokenHash: hashToken(token),
			expiresAt: new Date(Date.now() + INVITE_TTL_MS),
			createdByPlatformUserId: actorId
		}),
		auditInsert({ storeId, actorType: 'platform', actorId, action })
	]);

	const delivery = await emailInvite({
		...row,
		storeId,
		token,
		current,
		invoice: invoice ? invoiceSummary(invoice, current) : undefined
	});
	return { ok: true as const, delivery };
}

/**
 * Deletes a store whose owner never accepted the invite (or that was never
 * paid for): the store, owner account, invites and unpaid subscription go
 * together. Refused once anyone from the store has joined.
 */
export async function deletePendingStore(storeId: string, actorId: string) {
	const [deleted] = await db
		.delete(stores)
		.where(
			and(
				eq(stores.id, storeId),
				inArray(stores.status, ['setup', 'awaiting_payment']),
				sql`not exists (select 1 from ${merchantUsers} where ${merchantUsers.storeId} = ${stores.id} and ${merchantUsers.status} <> 'invited')`,
				// An issued invoice must be kept (GST records), so its store stays.
				sql`not exists (select 1 from ${subscriptionInvoices} where ${subscriptionInvoices.storeId} = ${stores.id})`
			)
		)
		.returning({ slug: stores.slug, name: stores.name });

	if (!deleted) {
		return {
			ok: false as const,
			reason:
				'Only a store whose owner has not accepted the invite, and that has no invoice, can be deleted.'
		};
	}
	// The store row is gone, so the entry keeps its name and address in metadata.
	await audit({
		actorType: 'platform',
		actorId,
		action: 'store.deleted',
		metadata: { name: deleted.name, slug: deleted.slug }
	});
	return { ok: true as const, name: deleted.name };
}

async function emailInvite(args: {
	storeId: string;
	slug: string;
	storeName: string;
	ownerName: string;
	ownerEmail: string;
	token: string;
	current: URL;
	invoice?: InvoiceSummary;
}): Promise<Delivery | 'failed'> {
	try {
		return await sendEmail(
			merchantInviteEmail({
				homeUrl: rootUrl(args.current),
				to: args.ownerEmail,
				name: args.ownerName,
				storeName: args.storeName,
				storeUrl: storeUrl(args.current, args.slug),
				inviteUrl: storeUrl(args.current, args.slug, `/admin/invite/${args.token}`),
				expiresInDays: Math.round(INVITE_TTL_MS / DAY_MS),
				invoice: args.invoice
			})
		);
	} catch (err) {
		// Log the failure, never the token or the link.
		console.error(`[email] Invite for store ${args.storeId} failed:`, (err as Error).message);
		// Recorded so the Sympho Admin dashboard can flag it until the invite is re-sent.
		await audit({
			storeId: args.storeId,
			actorType: 'system',
			action: 'store.invite_email_failed'
		}).catch(() => {});
		return 'failed';
	}
}
