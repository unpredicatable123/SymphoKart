/**
 * Order update emails to the customer, sent in the store's name. A failed
 * email never undoes the change it describes; it is logged without content.
 */
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantUsers } from '$lib/server/db/schema';
import { orders } from '$lib/server/db/schema-store';
import { sendEmail } from '$lib/server/communication/email';
import { orderUpdateEmail, type OrderUpdateInput } from '$lib/server/communication/templates';
import { storeUrl } from '$lib/server/tenant/urls';
import { orderPath } from './orders';

export type StoreRef = { id: string; slug: string };

type Update = Omit<
	OrderUpdateInput,
	'storeName' | 'storeUrl' | 'replyTo' | 'to' | 'customerName' | 'orderNumber' | 'orderUrl'
>;

export async function notifyCustomer(
	store: StoreRef,
	orderId: string,
	current: URL,
	idempotencyKey: string,
	build: (o: { number: number }) => Update
) {
	try {
		const [o] = await db
			.select({
				number: orders.number,
				email: orders.email,
				seller: orders.seller,
				address: orders.shippingAddress
			})
			.from(orders)
			.where(and(eq(orders.storeId, store.id), eq(orders.id, orderId)))
			.limit(1);
		// A manual order may have no email: the store tells the customer itself.
		if (!o?.email) return;
		await sendEmail({
			...orderUpdateEmail({
				...build({ number: o.number }),
				storeName: o.seller.storeName,
				storeUrl: storeUrl(current, store.slug),
				replyTo: o.seller.email,
				to: o.email,
				customerName: o.address.name,
				orderNumber: o.number,
				orderUrl: storeUrl(current, store.slug, orderPath(store.id, orderId))
			}),
			idempotencyKey
		});
	} catch (err) {
		console.error(
			`Order update email failed for order ${orderId}:`,
			err instanceof Error ? err.message : err
		);
	}
}

/** Active owners of a store, for merchant notifications. */
export async function storeOwnerEmails(storeId: string): Promise<string[]> {
	const rows = await db
		.select({ email: merchantUsers.email })
		.from(merchantUsers)
		.where(
			and(
				eq(merchantUsers.storeId, storeId),
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'active')
			)
		);
	return rows.map((r) => r.email);
}
