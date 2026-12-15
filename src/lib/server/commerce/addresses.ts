/**
 * A signed-in customer's saved delivery addresses (Phase 5). Every query is
 * scoped by the store from the request and by the customer's own id, so a
 * shopper can only ever see or change their own addresses at this store.
 */
import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { customerAddresses } from '$lib/server/db/schema-store';
import { sameAddress, type AddressValues } from '$lib/commerce/checkout-input';

export const MAX_ADDRESSES = 10;

const mine = (storeId: string, userId: string) =>
	and(eq(customerAddresses.storeId, storeId), eq(customerAddresses.customerUserId, userId));

const one = (storeId: string, userId: string, id: string) =>
	and(mine(storeId, userId), eq(customerAddresses.id, id));

const fields = {
	id: customerAddresses.id,
	name: customerAddresses.name,
	phone: customerAddresses.phone,
	line1: customerAddresses.line1,
	line2: customerAddresses.line2,
	city: customerAddresses.city,
	stateCode: customerAddresses.stateCode,
	pincode: customerAddresses.pincode,
	isDefault: customerAddresses.isDefault
};

export type SavedAddress = AddressValues & { id: string; isDefault: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The default address first, then the most recently used. */
export async function listAddresses(storeId: string, userId: string): Promise<SavedAddress[]> {
	return db
		.select(fields)
		.from(customerAddresses)
		.where(mine(storeId, userId))
		.orderBy(desc(customerAddresses.isDefault), desc(customerAddresses.updatedAt))
		.limit(MAX_ADDRESSES);
}

export async function getAddress(storeId: string, userId: string, id: string) {
	if (!UUID.test(id)) return null;
	const [row] = await db
		.select(fields)
		.from(customerAddresses)
		.where(one(storeId, userId, id));
	return row ?? null;
}

async function countAddresses(storeId: string, userId: string) {
	const [row] = await db
		.select({ n: count() })
		.from(customerAddresses)
		.where(mine(storeId, userId));
	return row?.n ?? 0;
}

/** Clears the current default, so a new one can take its place under the one-default index. */
const clearDefault = (storeId: string, userId: string) =>
	db
		.update(customerAddresses)
		.set({ isDefault: false })
		.where(and(mine(storeId, userId), eq(customerAddresses.isDefault, true)));

export async function addAddress(
	storeId: string,
	userId: string,
	v: AddressValues,
	makeDefault: boolean
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
	const n = await countAddresses(storeId, userId);
	if (n >= MAX_ADDRESSES)
		return { ok: false, error: `You can save up to ${MAX_ADDRESSES} addresses. Remove one first.` };
	// The first address is always the default.
	const isDefault = makeDefault || n === 0;
	const insert = db
		.insert(customerAddresses)
		.values({ storeId, customerUserId: userId, ...v, isDefault })
		.returning({ id: customerAddresses.id });
	if (isDefault) {
		const [, rows] = await db.batch([clearDefault(storeId, userId), insert]);
		return { ok: true, id: rows[0]!.id };
	}
	const [row] = await insert;
	return { ok: true, id: row!.id };
}

export async function updateAddress(
	storeId: string,
	userId: string,
	id: string,
	v: AddressValues,
	makeDefault: boolean
) {
	if (!UUID.test(id)) return false;
	const update = db
		.update(customerAddresses)
		.set({ ...v, updatedAt: new Date() })
		.where(one(storeId, userId, id))
		.returning({ id: customerAddresses.id });
	if (!makeDefault) return (await update).length > 0;
	const [rows] = await db.batch([
		update,
		clearDefault(storeId, userId),
		db
			.update(customerAddresses)
			.set({ isDefault: true })
			.where(one(storeId, userId, id))
	]);
	return rows.length > 0;
}

export async function setDefaultAddress(storeId: string, userId: string, id: string) {
	if (!UUID.test(id)) return false;
	// Only clear the old default if the new one is really this customer's.
	if (!(await getAddress(storeId, userId, id))) return false;
	await db.batch([
		clearDefault(storeId, userId),
		db
			.update(customerAddresses)
			.set({ isDefault: true })
			.where(one(storeId, userId, id))
	]);
	return true;
}

/** Removes an address. If it was the default, the most recently used one takes over. */
export async function deleteAddress(storeId: string, userId: string, id: string) {
	if (!UUID.test(id)) return false;
	const [removed] = await db.batch([
		db
			.delete(customerAddresses)
			.where(one(storeId, userId, id))
			.returning({ id: customerAddresses.id }),
		db
			.update(customerAddresses)
			.set({ isDefault: true })
			.where(
				and(
					mine(storeId, userId),
					ne(customerAddresses.id, id),
					sql`not exists (select 1 from "customer_addresses" d
						where d.store_id = ${storeId} and d.customer_user_id = ${userId}
						and d.is_default and d.id <> ${id})`,
					eq(
						customerAddresses.id,
						sql`(select n.id from "customer_addresses" n
							where n.store_id = ${storeId} and n.customer_user_id = ${userId} and n.id <> ${id}
							order by n.updated_at desc limit 1)`
					)
				)
			)
	]);
	return removed.length > 0;
}

/**
 * After checkout: remembers the address unless the customer already has it.
 * A reused address moves to the top. Quietly does nothing at the limit.
 */
export async function rememberAddress(storeId: string, userId: string, v: AddressValues) {
	const saved = await db
		.select(fields)
		.from(customerAddresses)
		.where(mine(storeId, userId))
		.orderBy(asc(customerAddresses.createdAt));
	const match = saved.find((a) => sameAddress(a, v));
	if (match) {
		await db
			.update(customerAddresses)
			.set({ updatedAt: new Date() })
			.where(one(storeId, userId, match.id));
		return;
	}
	if (saved.length >= MAX_ADDRESSES) return;
	await addAddress(storeId, userId, v, false);
}
