/**
 * Reading the audit log for Sympho Admin: platform-wide, or for one store.
 * Entries are store-level events (onboarding, invites, sign-ins, status
 * changes), never a store's own data.
 */
import { and, desc, eq, lt, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '$lib/server/db';
import { auditLog, merchantUsers, platformUsers, stores } from '$lib/server/db/schema';

export type ActivityEntry = {
	id: number;
	action: string;
	actorType: 'platform' | 'merchant' | 'customer' | 'system';
	actorName: string | null;
	storeId: string | null;
	storeName: string | null;
	storeSlug: string | null;
	/** Name of a store that no longer exists (store.deleted). */
	deletedStoreName: string | null;
	createdAt: Date;
};

const actorMerchant = alias(merchantUsers, 'actor_merchant');

export async function listActivity(opts: {
	storeId?: string;
	/** Return entries older than this id (cursor for "Older"). */
	before?: number;
	limit?: number;
}): Promise<{ entries: ActivityEntry[]; hasMore: boolean }> {
	const limit = opts.limit ?? 50;
	const where: SQL[] = [];
	if (opts.storeId) where.push(eq(auditLog.storeId, opts.storeId));
	if (opts.before) where.push(lt(auditLog.id, opts.before));

	const rows = await db
		.select({
			id: auditLog.id,
			action: auditLog.action,
			actorType: auditLog.actorType,
			actorName: sql<string | null>`coalesce(${platformUsers.name}, ${actorMerchant.name})`,
			storeId: auditLog.storeId,
			storeName: stores.name,
			storeSlug: stores.slug,
			deletedStoreName: sql<
				string | null
			>`case when ${auditLog.action} = 'store.deleted' then ${auditLog.metadata}->>'name' end`,
			createdAt: auditLog.createdAt
		})
		.from(auditLog)
		.leftJoin(stores, eq(stores.id, auditLog.storeId))
		.leftJoin(
			platformUsers,
			and(eq(auditLog.actorType, 'platform'), eq(platformUsers.id, auditLog.actorId))
		)
		.leftJoin(
			actorMerchant,
			and(
				eq(auditLog.actorType, 'merchant'),
				eq(actorMerchant.id, auditLog.actorId),
				// A merchant actor always belongs to the store the entry is about.
				eq(actorMerchant.storeId, auditLog.storeId)
			)
		)
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(auditLog.id))
		.limit(limit + 1);

	return { entries: rows.slice(0, limit), hasMore: rows.length > limit };
}
