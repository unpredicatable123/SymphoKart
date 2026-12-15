/**
 * Publishing a store and its storefront settings (Phase 2), from the
 * merchant admin. A merchant can only move their own store between "setup"
 * and "live"; a store suspended by Sympho Admin stays suspended.
 */
import { and, count, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { products, storeProfiles } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { getRazorpayConnection } from '$lib/server/payment/razorpay';
import { getProfile } from './profile';
import type { ThemeId } from '$lib/storefront/themes';

export async function publishChecklist(storeId: string) {
	const [profile, [active], razorpay] = await Promise.all([
		getProfile(storeId),
		db
			.select({ n: count() })
			.from(products)
			.where(and(eq(products.storeId, storeId), eq(products.status, 'active'))),
		getRazorpayConnection(storeId)
	]);
	const items = {
		business: !!profile?.completedAt,
		product: (active?.n ?? 0) > 0,
		payments: !!razorpay
	};
	return {
		...items,
		/** Recommended, not required: confirms payments if the shopper closes the tab. */
		webhook: !!razorpay?.hasWebhookSecret,
		mode: razorpay?.mode ?? null,
		ready: items.business && items.product && items.payments
	};
}

export async function publishStore(storeId: string, actorId: string): Promise<boolean> {
	const updated = await db
		.update(stores)
		.set({ status: 'live', updatedAt: new Date() })
		.where(and(eq(stores.id, storeId), eq(stores.status, 'setup')))
		.returning({ id: stores.id });
	if (updated.length) {
		await db.batch([
			auditInsert({ storeId, actorType: 'merchant', actorId, action: 'store.published' })
		]);
	}
	return updated.length > 0;
}

export async function unpublishStore(storeId: string, actorId: string): Promise<boolean> {
	const updated = await db
		.update(stores)
		.set({ status: 'setup', updatedAt: new Date() })
		.where(and(eq(stores.id, storeId), eq(stores.status, 'live')))
		.returning({ id: stores.id });
	if (updated.length) {
		await db.batch([
			auditInsert({ storeId, actorType: 'merchant', actorId, action: 'store.unpublished' })
		]);
	}
	return updated.length > 0;
}

export type StorefrontValues = {
	theme: ThemeId;
	shippingFeePaise: number;
	freeShippingOverPaise: number | null;
	/** Days after delivery a customer may ask for a return or exchange; 0 turns returns off. */
	returnWindowDays: number;
};

/** Needs the business profile (it is where these settings live). */
export async function saveStorefrontSettings(
	storeId: string,
	actorId: string,
	v: StorefrontValues
): Promise<boolean> {
	const updated = await db
		.update(storeProfiles)
		.set({ ...v, updatedAt: new Date() })
		.where(eq(storeProfiles.storeId, storeId))
		.returning({ id: storeProfiles.storeId });
	if (updated.length) {
		await db.batch([
			auditInsert({
				storeId,
				actorType: 'merchant',
				actorId,
				action: 'store.storefront_updated',
				metadata: { ...v }
			})
		]);
	}
	return updated.length > 0;
}
