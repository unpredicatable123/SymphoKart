/**
 * Merchant onboarding and store monitoring, as used by Sympho Admin.
 *
 * Monitoring here is store-level metadata only (status, dates, owner,
 * last login). Looking at a store's own data (products, orders, customers)
 * needs the merchant's approval and an audited support session (README
 * core rule 5), which is not part of Phase 0.
 */
import { and, count, desc, eq, isNull, max, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantInvites, merchantUsers, stores } from '$lib/server/db/schema';
import { auditInsert } from '$lib/server/audit';
import { generateToken, hashToken, INVITE_TTL_MS, DAY_MS } from '$lib/server/auth/tokens';
import { sendEmail } from '$lib/server/email';
import { merchantInviteEmail } from '$lib/server/email/templates';
import { storeUrl } from '$lib/server/urls';

export async function isSlugTaken(slug: string): Promise<boolean> {
	const [row] = await db
		.select({ id: stores.id })
		.from(stores)
		.where(eq(stores.slug, slug))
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

export type OnboardInput = {
	storeName: string;
	slug: string;
	ownerName: string;
	ownerEmail: string;
};

/**
 * Creates the store, its owner account and an invite in one transaction,
 * then emails the invite. If the email fails the store still exists and the
 * invite can be re-sent from the store page.
 */
export async function onboardMerchant(input: OnboardInput, actorId: string, current: URL) {
	const storeId = crypto.randomUUID();
	const merchantUserId = crypto.randomUUID();
	const token = generateToken();
	const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

	await db.batch([
		db.insert(stores).values({
			id: storeId,
			slug: input.slug,
			name: input.storeName,
			createdByPlatformUserId: actorId
		}),
		db.insert(merchantUsers).values({
			id: merchantUserId,
			storeId,
			email: input.ownerEmail,
			name: input.ownerName,
			role: 'owner',
			status: 'invited'
		}),
		db.insert(merchantInvites).values({
			storeId,
			merchantUserId,
			tokenHash: hashToken(token),
			expiresAt,
			createdByPlatformUserId: actorId
		}),
		auditInsert({
			storeId,
			actorType: 'platform',
			actorId,
			action: 'store.onboarded',
			metadata: { slug: input.slug, ownerEmail: input.ownerEmail }
		})
	]);

	const emailed = await emailInvite({ ...input, storeId, token, current });
	return { storeId, emailed };
}

/** Revokes any open invite for the store's pending owner and sends a fresh one. */
export async function resendOwnerInvite(storeId: string, actorId: string, current: URL) {
	const [row] = await db
		.select({
			slug: stores.slug,
			storeName: stores.name,
			merchantUserId: merchantUsers.id,
			ownerName: merchantUsers.name,
			ownerEmail: merchantUsers.email
		})
		.from(stores)
		.innerJoin(
			merchantUsers,
			and(
				eq(merchantUsers.storeId, stores.id),
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'invited')
			)
		)
		.where(eq(stores.id, storeId))
		.limit(1);

	if (!row) return { ok: false as const, reason: 'The owner has already accepted the invite.' };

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
		auditInsert({ storeId, actorType: 'platform', actorId, action: 'store.invite_resent' })
	]);

	const emailed = await emailInvite({ ...row, storeId, token, current });
	return { ok: true as const, emailed };
}

async function emailInvite(args: {
	storeId: string;
	slug: string;
	storeName: string;
	ownerName: string;
	ownerEmail: string;
	token: string;
	current: URL;
}): Promise<boolean> {
	try {
		await sendEmail(
			merchantInviteEmail({
				to: args.ownerEmail,
				name: args.ownerName,
				storeName: args.storeName,
				storeUrl: storeUrl(args.current, args.slug),
				inviteUrl: storeUrl(args.current, args.slug, `/admin/invite/${args.token}`),
				expiresInDays: Math.round(INVITE_TTL_MS / DAY_MS)
			})
		);
		return true;
	} catch (err) {
		// Log the failure, never the token or the link.
		console.error(`[email] Invite for store ${args.storeId} failed:`, (err as Error).message);
		return false;
	}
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
		pendingInvites: pending?.n ?? 0
	};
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
			lastLoginAt: owner.lastLoginAt
		})
		.from(stores)
		.leftJoin(owner, eq(owner.storeId, stores.id))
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

	return { store, team, latestInvite: invite ?? null };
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
