/**
 * Merchant onboarding (Sympho Admin): create a store, its owner account and
 * an invite, and email the invite. The Phase 4 website signup form feeds into
 * the same flow.
 */
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantInvites, merchantUsers, stores } from '$lib/server/db/schema';
import { audit, auditInsert } from '$lib/server/platform-ops/audit';
import { DAY_MS, generateToken, hashToken, INVITE_TTL_MS } from '$lib/server/identity/tokens';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { merchantInviteEmail } from '$lib/server/communication/templates';
import { rootUrl, storeUrl } from '$lib/server/tenant/urls';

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

	const delivery = await emailInvite({ ...input, storeId, token, current });
	return { storeId, delivery };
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

	const delivery = await emailInvite({ ...row, storeId, token, current });
	return { ok: true as const, delivery };
}

/**
 * Deletes a store whose owner never accepted the invite: the store, the
 * owner's account and the invites go together. Nothing else can exist yet,
 * so no merchant data is lost. Refused once anyone from the store has joined.
 */
export async function deletePendingStore(storeId: string, actorId: string) {
	const [deleted] = await db
		.delete(stores)
		.where(
			and(
				eq(stores.id, storeId),
				eq(stores.status, 'setup'),
				sql`not exists (select 1 from ${merchantUsers} where ${merchantUsers.storeId} = ${stores.id} and ${merchantUsers.status} <> 'invited')`
			)
		)
		.returning({ slug: stores.slug, name: stores.name });

	if (!deleted) {
		return {
			ok: false as const,
			reason: 'Only a store whose owner has not accepted the invite can be deleted.'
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
				expiresInDays: Math.round(INVITE_TTL_MS / DAY_MS)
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
