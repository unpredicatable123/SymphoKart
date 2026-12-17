/**
 * Orders the merchant enters by hand (a sale on the phone, on WhatsApp or at
 * the counter), paid outside SymphoKart. They become ordinary paid orders:
 * numbered with the rest, priced and taxed from the catalog, stock taken
 * off, a GST invoice, and counted in To pack, customers, sales and expenses.
 *
 * The store comes from locals.store; variant ids from the form are only used
 * together with it.
 */
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	customerUsers,
	orderItems,
	orders,
	products,
	productVariants
} from '$lib/server/db/schema-store';
import { audit } from '$lib/server/platform-ops/audit';
import { getProfile } from '$lib/server/tenant/profile';
import { variantLabel } from '$lib/commerce/cart';
import { computeTotals } from '$lib/commerce/tax';
import { PAYMENT_METHODS, spreadDiscount, type ManualOrderClean } from '$lib/commerce/manual-order';
import { formatINR } from '$lib/format';
import {
	assignInvoiceNumber,
	nextOrderNumber,
	orderAccessHash,
	sellerFor,
	sendOrderEmails
} from './orders';
import { addOrderEvent } from './events';

/** Everything that can be sold by hand: active and draft products, not archived ones. */
export async function sellableVariants(storeId: string) {
	const rows = await db
		.select({
			variantId: productVariants.id,
			name: products.name,
			status: products.status,
			options: products.options,
			optionValues: productVariants.optionValues,
			sku: productVariants.sku,
			pricePaise: productVariants.pricePaise,
			gstRateBp: products.gstRateBp,
			stock: productVariants.stock,
			track: productVariants.trackInventory
		})
		.from(productVariants)
		.innerJoin(
			products,
			and(eq(products.storeId, productVariants.storeId), eq(products.id, productVariants.productId))
		)
		.where(and(eq(productVariants.storeId, storeId), ne(products.status, 'archived')))
		.orderBy(asc(products.name), asc(productVariants.position))
		.limit(2000);
	return rows.map((r) => ({
		variantId: r.variantId,
		name: r.name,
		label: variantLabel(r.options, r.optionValues),
		sku: r.sku,
		pricePaise: r.pricePaise,
		gstRateBp: r.gstRateBp,
		/** null: stock is not counted. */
		stock: r.track ? r.stock : null,
		draft: r.status === 'draft'
	}));
}

export type ManualResult =
	{ ok: true; orderId: string; number: number } | { ok: false; error: string };

export async function createManualOrder(
	store: { id: string; slug: string; name: string },
	actorId: string,
	input: ManualOrderClean,
	current: URL
): Promise<ManualResult> {
	const storeId = store.id;
	const profile = await getProfile(storeId);
	if (!profile?.completedAt || !profile.stateCode)
		return { ok: false, error: 'Finish your business details first: invoices need them.' };
	const sellerState = profile.stateCode;

	const ids = input.lines.map((l) => l.variantId);
	const found = await db
		.select({
			variantId: productVariants.id,
			productId: products.id,
			name: products.name,
			status: products.status,
			options: products.options,
			hsnSac: products.hsnSac,
			gstRateBp: products.gstRateBp,
			sku: productVariants.sku,
			optionValues: productVariants.optionValues,
			pricePaise: productVariants.pricePaise,
			stock: productVariants.stock,
			track: productVariants.trackInventory
		})
		.from(productVariants)
		.innerJoin(
			products,
			and(eq(products.storeId, productVariants.storeId), eq(products.id, productVariants.productId))
		)
		.where(and(eq(productVariants.storeId, storeId), inArray(productVariants.id, ids)));
	const byId = new Map(found.map((v) => [v.variantId, v]));

	const lines = [];
	for (const l of input.lines) {
		const v = byId.get(l.variantId);
		if (!v || v.status === 'archived')
			return { ok: false, error: 'An item is no longer in your catalog. Remove it and try again.' };
		if (v.track && v.stock < l.quantity) {
			const what = [v.name, variantLabel(v.options, v.optionValues)].filter(Boolean).join(' · ');
			return {
				ok: false,
				error: `Only ${Math.max(0, v.stock)} of ${what} in stock. Add stock first, or lower the quantity.`
			};
		}
		lines.push({ ...v, quantity: l.quantity });
	}

	// Sold at the counter: the place of supply is the store's own state.
	const address = input.address ?? {
		line1: '',
		line2: '',
		city: profile.city ?? '',
		stateCode: sellerState,
		pincode: profile.pincode ?? ''
	};
	const items = lines.map((l) => ({
		unitPricePaise: l.pricePaise,
		quantity: l.quantity,
		gstRateBp: l.gstRateBp
	}));
	const itemsPaise = items.map((i) => i.unitPricePaise * i.quantity);
	const itemsTotal = itemsPaise.reduce((s, p) => s + p, 0);
	if (input.discountPaise > itemsTotal)
		return {
			ok: false,
			error: `The discount cannot be more than the items, ${formatINR(itemsTotal)}.`
		};
	const totals = computeTotals(
		items,
		{
			gstRegistered: profile.gstRegistered,
			pricesIncludeGst: profile.pricesIncludeGst,
			sellerStateCode: sellerState,
			buyerStateCode: address.stateCode
		},
		{ feePaise: input.shippingPaise, freeOverPaise: null },
		{ lines: spreadDiscount(itemsPaise, input.discountPaise) }
	);
	if (totals.totalPaise < 100) return { ok: false, error: 'The order total must be at least ₹1.' };

	// The customer's account at this store, if they have one, so it shows in their orders.
	const [account] = input.email
		? await db
				.select({ id: customerUsers.id })
				.from(customerUsers)
				.where(
					and(
						eq(customerUsers.storeId, storeId),
						sql`lower(${customerUsers.email}) = ${input.email}`
					)
				)
				.limit(1)
		: [];

	const orderId = crypto.randomUUID();
	const number = await nextOrderNumber(storeId);
	const now = new Date();
	const delivered = input.handover === 'store';

	await db.batch([
		db.insert(orders).values({
			id: orderId,
			storeId,
			number,
			status: 'paid',
			customerUserId: account?.id ?? null,
			email: input.email,
			shippingAddress: { name: input.name, phone: input.phone, ...address },
			customerGstin: null,
			seller: sellerFor({ ...profile, stateCode: sellerState }, store.name),
			placeOfSupply: address.stateCode,
			gstRegistered: profile.gstRegistered,
			pricesIncludeGst: profile.pricesIncludeGst,
			subtotalPaise: totals.subtotalPaise,
			discountPaise: totals.discountPaise,
			offerLabel: totals.discountPaise ? 'Discount' : null,
			shippingPaise: totals.shippingPaise,
			taxablePaise: totals.taxablePaise,
			cgstPaise: totals.cgstPaise,
			sgstPaise: totals.sgstPaise,
			igstPaise: totals.igstPaise,
			totalPaise: totals.totalPaise,
			accessTokenHash: orderAccessHash(storeId, orderId),
			// Real money: counted with live sales whatever mode Razorpay is in.
			gatewayMode: 'live',
			source: 'manual',
			paymentMethod: input.method,
			paymentReference: input.reference || null,
			paidAt: now,
			fulfilment: delivered ? 'delivered' : 'unfulfilled',
			deliveredAt: delivered ? now : null
		}),
		db.insert(orderItems).values(
			lines.map((l, n) => ({
				storeId,
				orderId,
				productId: l.productId,
				variantId: l.variantId,
				name: l.name,
				variantLabel: variantLabel(l.options, l.optionValues),
				sku: l.sku,
				hsnSac: l.hsnSac,
				gstRateBp: profile.gstRegistered ? l.gstRateBp : 0,
				unitPricePaise: l.pricePaise,
				quantity: l.quantity,
				totalPaise: totals.lines[n]!.totalPaise,
				discountPaise: totals.lines[n]!.discountPaise,
				taxablePaise: totals.lines[n]!.taxablePaise,
				taxPaise: totals.lines[n]!.taxPaise,
				position: n
			}))
		),
		// Sold: the stock goes down now, as when a payment is captured.
		...lines.map((l) =>
			db
				.update(productVariants)
				.set({
					stock: sql`greatest(${productVariants.stock} - ${l.quantity}, 0)`,
					updatedAt: now
				})
				.where(
					and(
						eq(productVariants.storeId, storeId),
						eq(productVariants.id, l.variantId),
						eq(productVariants.trackInventory, true)
					)
				)
		)
	]);

	await assignInvoiceNumber(storeId, orderId, now);
	const how = PAYMENT_METHODS[input.method];
	await addOrderEvent(storeId, orderId, {
		type: 'paid',
		message: `Entered by the store, paid by ${how}${input.reference ? ` (${input.reference})` : ''}`,
		actor: 'merchant',
		visibleToCustomer: false
	});
	if (delivered)
		await addOrderEvent(storeId, orderId, {
			type: 'delivered',
			message: 'Handed over at the store',
			actor: 'merchant'
		});
	await audit({
		storeId,
		actorType: 'merchant',
		actorId,
		action: 'order.manual_created',
		metadata: { orderId, number, method: input.method, totalPaise: totals.totalPaise }
	});
	if (input.notify)
		await sendOrderEmails(store, orderId, current, 'customer').catch((err) =>
			console.error(
				`Manual order email failed for order ${orderId}:`,
				err instanceof Error ? err.message : err
			)
		);
	return { ok: true, orderId, number };
}
