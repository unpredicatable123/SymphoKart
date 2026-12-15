/**
 * Stores: lookup by subdomain and the store-level monitoring Sympho Admin
 * shows (status, dates, owner, last sign-in).
 *
 * Monitoring is metadata only. A store's own data (products, orders,
 * customers) is visible to the platform team only through a support session
 * the merchant approves, and every such visit is logged (README core rule 5).
 */
import { and, count, desc, eq, isNull, max, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantInvites, merchantUsers, stores, subscriptions } from '$lib/server/db/schema';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { latestSubscription } from '$lib/server/billing/subscriptions';

export async function isSlugTaken(slug: string): Promise<boolean> {
	const [row] = await db
		.select({ id: stores.id })
		.from(stores)
		.where(eq(stores.slug, slug))
		.limit(1);
	return !!row;
}

/** Store names are unique too, ignoring case and extra spaces, so two stores never look alike. */
export async function isStoreNameTaken(name: string): Promise<boolean> {
	const clean = name.trim().replace(/\s+/g, ' ').toLowerCase();
	if (!clean) return false;
	const [row] = await db
		.select({ id: stores.id })
		.from(stores)
		.where(sql`lower(regexp_replace(trim(${stores.name}), '\\s+', ' ', 'g')) = ${clean}`)
		.limit(1);
	return !!row;
}

export async function findStoreBySlug(slug: string) {
	const [row] = await db
		.select({ id: stores.id, slug: stores.slug, name: stores.name, status: stores.status })
		.from(stores)
		.where(eq(stores.slug, slug))
		.limit(1);
	return row ?? null;
}

// ---------------------------------------------------------------------------
// Monitoring (store-level metadata only)
// ---------------------------------------------------------------------------

export async function storeCounts() {
	const rows = await db
		.select({ status: stores.status, n: count() })
		.from(stores)
		.groupBy(stores.status);
	const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;

	const [pending] = await db
		.select({ n: count() })
		.from(merchantUsers)
		.where(and(eq(merchantUsers.role, 'owner'), eq(merchantUsers.status, 'invited')));

	return {
		total: rows.reduce((s, r) => s + r.n, 0),
		setup: by.setup ?? 0,
		live: by.live ?? 0,
		suspended: by.suspended ?? 0,
		awaitingPayment: by.awaiting_payment ?? 0,
		pendingInvites: pending?.n ?? 0
	};
}

/**
 * Payments the team is waiting for, oldest first: new stores not yet paid for
 * and renewals owners asked for from their admin, with what the team matches
 * in the bank: the amount and the payment reference (the UPI note).
 */
export async function awaitingPaymentStores() {
	return db
		.select({
			id: stores.id,
			name: stores.name,
			slug: stores.slug,
			storeStatus: stores.status,
			createdAt: stores.createdAt,
			ownerName: merchantUsers.name,
			ownerEmail: merchantUsers.email,
			ownerPhone: merchantUsers.phone,
			planName: subscriptions.planName,
			months: subscriptions.months,
			totalPaise: subscriptions.totalPaise,
			reference: subscriptions.paymentReference,
			requestedAt: subscriptions.createdAt
		})
		.from(stores)
		.innerJoin(
			subscriptions,
			and(eq(subscriptions.storeId, stores.id), eq(subscriptions.status, 'awaiting_payment'))
		)
		.leftJoin(
			merchantUsers,
			and(eq(merchantUsers.storeId, stores.id), eq(merchantUsers.role, 'owner'))
		)
		.orderBy(subscriptions.createdAt);
}

export async function listStores(limit = 100) {
	const owner = db
		.select({
			storeId: merchantUsers.storeId,
			ownerName:
				sql<string>`min(${merchantUsers.name}) filter (where ${merchantUsers.role} = 'owner')`.as(
					'owner_name'
				),
			ownerEmail:
				sql<string>`min(${merchantUsers.email}) filter (where ${merchantUsers.role} = 'owner')`.as(
					'owner_email'
				),
			ownerStatus:
				sql<string>`min(${merchantUsers.status}::text) filter (where ${merchantUsers.role} = 'owner')`.as(
					'owner_status'
				),
			lastLoginAt: max(merchantUsers.lastLoginAt).as('last_login_at')
		})
		.from(merchantUsers)
		.groupBy(merchantUsers.storeId)
		.as('owner');

	// Newest open (not accepted, not revoked) invite: tells "Pending (active)"
	// from "Pending (inactive)".
	const invite = db
		.select({
			storeId: merchantInvites.storeId,
			inviteExpiresAt: max(merchantInvites.expiresAt).as('invite_expires_at')
		})
		.from(merchantInvites)
		.where(and(isNull(merchantInvites.acceptedAt), isNull(merchantInvites.revokedAt)))
		.groupBy(merchantInvites.storeId)
		.as('invite');

	return db
		.select({
			id: stores.id,
			slug: stores.slug,
			name: stores.name,
			status: stores.status,
			createdAt: stores.createdAt,
			ownerName: owner.ownerName,
			ownerEmail: owner.ownerEmail,
			ownerStatus: owner.ownerStatus,
			lastLoginAt: owner.lastLoginAt,
			inviteExpiresAt: invite.inviteExpiresAt
		})
		.from(stores)
		.leftJoin(owner, eq(owner.storeId, stores.id))
		.leftJoin(invite, eq(invite.storeId, stores.id))
		.orderBy(desc(stores.createdAt))
		.limit(limit);
}

export async function getStoreForPlatform(storeId: string) {
	const [store] = await db.select().from(stores).where(eq(stores.id, storeId)).limit(1);
	if (!store) return null;

	const team = await db
		.select({
			id: merchantUsers.id,
			name: merchantUsers.name,
			email: merchantUsers.email,
			phone: merchantUsers.phone,
			role: merchantUsers.role,
			status: merchantUsers.status,
			createdAt: merchantUsers.createdAt,
			lastLoginAt: merchantUsers.lastLoginAt
		})
		.from(merchantUsers)
		.where(eq(merchantUsers.storeId, storeId))
		.orderBy(merchantUsers.createdAt);

	const [invite] = await db
		.select({
			createdAt: merchantInvites.createdAt,
			expiresAt: merchantInvites.expiresAt,
			acceptedAt: merchantInvites.acceptedAt
		})
		.from(merchantInvites)
		.where(and(eq(merchantInvites.storeId, storeId), isNull(merchantInvites.revokedAt)))
		.orderBy(desc(merchantInvites.createdAt))
		.limit(1);

	const subscription = await latestSubscription(storeId);
	return { store, team, latestInvite: invite ?? null, subscription };
}

export async function setStoreStatus(
	storeId: string,
	status: 'setup' | 'suspended',
	actorId: string
) {
	await db.batch([
		db.update(stores).set({ status, updatedAt: new Date() }).where(eq(stores.id, storeId)),
		auditInsert({
			storeId,
			actorType: 'platform',
			actorId,
			action: status === 'suspended' ? 'store.suspended' : 'store.reinstated'
		})
	]);
}
