/**
 * The order timeline. Every step of order operations adds an event; the
 * customer sees the ones marked visible on their order page.
 */
import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { orderEvents } from '$lib/server/db/schema-store';

export type EventActor = 'merchant' | 'customer' | 'system';

export async function addOrderEvent(
	storeId: string,
	orderId: string,
	e: { type: string; message?: string; actor: EventActor; visibleToCustomer?: boolean }
) {
	await db.insert(orderEvents).values({
		storeId,
		orderId,
		type: e.type,
		message: e.message ?? '',
		actorType: e.actor,
		visibleToCustomer: e.visibleToCustomer ?? true
	});
}

export async function listOrderEvents(storeId: string, orderId: string, customerView = false) {
	const where = [eq(orderEvents.storeId, storeId), eq(orderEvents.orderId, orderId)];
	if (customerView) where.push(eq(orderEvents.visibleToCustomer, true));
	return db
		.select({
			id: orderEvents.id,
			type: orderEvents.type,
			message: orderEvents.message,
			actorType: orderEvents.actorType,
			createdAt: orderEvents.createdAt
		})
		.from(orderEvents)
		.where(and(...where))
		.orderBy(asc(orderEvents.createdAt));
}
