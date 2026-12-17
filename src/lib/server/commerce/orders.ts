/**
 * Orders: placing them from a cart, marking them paid, numbering invoices,
 * and reading them back for the customer, the order link and the merchant.
 *
 * Every query is scoped by the store id from locals.store. Prices, tax and
 * stock are recomputed on the server from the catalog; the browser only says
 * where to deliver.
 */
import { createHmac } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantUsers } from '$lib/server/db/schema';
import {
	orderItems,
	orders,
	storeCounters,
	type OrderAddress,
	type OrderSeller
} from '$lib/server/db/schema-store';
import { audit } from '$lib/server/platform-ops/audit';
import { derivedKey } from '$lib/server/identity/derived-keys';
import { hashToken } from '$lib/server/identity/tokens';
import { getProfile } from '$lib/server/tenant/profile';
import { rootUrl, storeUrl } from '$lib/server/tenant/urls';
import { sendEmail } from '$lib/server/communication/email';
import { newOrderMerchantEmail, orderConfirmationEmail } from '$lib/server/communication/templates';
import {
	checkoutKey,
	createRazorpayOrder,
	ensureCaptured,
	verifyPaymentSignature
} from '$lib/server/payment/razorpay';
import { financialYear, invoiceNumber, type Discount } from '$lib/commerce/tax';
import type { OfferRule } from '$lib/commerce/offers';
import { stateName } from '$lib/tenant/gst';
import { cartCoupon, readCart, type CartLine } from './cart';
import { priceCart } from '$lib/server/offers/offers';
import { addOrderEvent } from './events';

/** Order numbers start at #1001, so a new store does not look empty. */
const ORDER_NUMBER_BASE = 1000;
/** Razorpay's smallest payment. */
export const MIN_ORDER_PAISE = 100;

export async function nextCounter(storeId: string, name: string): Promise<number> {
	const [row] = await db
		.insert(storeCounters)
		.values({ storeId, name, value: 1 })
		.onConflictDoUpdate({
			target: [storeCounters.storeId, storeCounters.name],
			set: { value: sql`${storeCounters.value} + 1` }
		})
		.returning({ value: storeCounters.value });
	return row!.value;
}

// ---------------------------------------------------------------------------
// Order links: a guest can open their order from the email without an
// account. The token is derived from the order id, so any server path (the
// checkout, a webhook) can rebuild the link; only its hash is stored.
// ---------------------------------------------------------------------------

function accessToken(storeId: string, orderId: string): string {
	const key = derivedKey('order-access');
	if (!key) throw new Error('GATEWAY_SECRETS_KEY is not set');
	return createHmac('sha256', key).update(`${storeId}:${orderId}`).digest('base64url');
}

/** What is stored for an order's link: only the hash of its token. */
export const orderAccessHash = (storeId: string, orderId: string) =>
	hashToken(accessToken(storeId, orderId));

export function orderPath(storeId: string, orderId: string, suffix = ''): string {
	return `/orders/${orderId}${suffix}?t=${accessToken(storeId, orderId)}`;
}

export function formatAddress(a: OrderAddress): string {
	return [a.line1, a.line2, a.city, `${stateName(a.stateCode) || a.stateCode} ${a.pincode}`]
		.filter(Boolean)
		.join(', ');
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export const nextOrderNumber = async (storeId: string) =>
	ORDER_NUMBER_BASE + (await nextCounter(storeId, 'order'));

type SellerProfile = NonNullable<Awaited<ReturnType<typeof getProfile>>> & { stateCode: string };

/** The seller as printed on the invoice, copied onto the order when it is placed. */
export function sellerFor(profile: SellerProfile, storeName: string): OrderSeller {
	return {
		legalName: profile.legalName,
		storeName,
		gstin: profile.gstRegistered ? profile.gstin : null,
		address: [
			profile.addressLine1,
			profile.addressLine2,
			profile.city,
			`${stateName(profile.stateCode)} ${profile.pincode ?? ''}`.trim()
		]
			.filter(Boolean)
			.join(', '),
		stateCode: profile.stateCode,
		phone: profile.phone,
		email: profile.supportEmail
	};
}

export type CheckoutInput = {
	email: string;
	address: OrderAddress;
	customerGstin: string | null;
	customerUserId: string | null;
};

export type Quote = Awaited<ReturnType<typeof quote>>;

/**
 * The cart priced for a delivery state (null: not chosen yet), with the
 * best offer or the shopper's code. The buyer's email, once known, lets
 * per-buyer offer limits be checked.
 */
export async function quote(
	storeId: string,
	cookies: Cookies,
	buyerStateCode: string | null,
	buyerEmail: string | null = null
) {
	const [lines, profile, couponCode] = await Promise.all([
		readCart(storeId, cookies),
		getProfile(storeId),
		cartCoupon(storeId, cookies)
	]);
	const priced = await priceCart(
		storeId,
		lines.map((l) => ({
			productId: l.productId,
			categoryId: l.categoryId,
			unitPricePaise: l.unitPricePaise,
			quantity: l.quantity,
			gstRateBp: l.gstRateBp
		})),
		{
			gstRegistered: profile?.gstRegistered ?? false,
			pricesIncludeGst: profile?.pricesIncludeGst ?? true,
			sellerStateCode: profile?.stateCode ?? '',
			buyerStateCode
		},
		{
			feePaise: profile?.shippingFeePaise ?? 0,
			freeOverPaise: profile?.freeShippingOverPaise ?? null
		},
		couponCode,
		buyerEmail
	);
	return {
		lines,
		totals: priced.totals,
		profile,
		offer: priced.offer,
		discount: priced.discount,
		savingPaise: priced.savingPaise,
		codeNote: priced.codeNote,
		couponCode: priced.couponCode
	};
}

export type PlaceResult =
	| {
			ok: true;
			orderId: string;
			number: number;
			razorpayOrderId: string;
			keyId: string;
			amountPaise: number;
	  }
	| { ok: false; error: string; repriced?: { offer: PublicOffer | null; discount: Discount } };

/** What the browser may know about an offer. */
export type PublicOffer = { id: string; name: string; code: string | null };
export const publicOffer = (o: OfferRule | null): PublicOffer | null =>
	o ? { id: o.id, name: o.name, code: o.code } : null;

export async function placeOrder(
	storeId: string,
	storeName: string,
	cookies: Cookies,
	input: CheckoutInput,
	/** The offer the shopper saw at checkout (null for none), to catch a change. */
	expectedOfferId: string | null
): Promise<PlaceResult> {
	const { lines, totals, profile, offer, discount } = await quote(
		storeId,
		cookies,
		input.address.stateCode,
		input.email
	);
	// A per-buyer limit can only be checked once the email is known.
	if ((offer?.id ?? null) !== expectedOfferId)
		return {
			ok: false,
			error: offer
				? `${offer.name} applies to your order, so the total has changed. Please check it and pay again.`
				: 'The offer you saw does not apply to this email address, so the total has changed. Please check it and pay again.',
			repriced: { offer: publicOffer(offer), discount }
		};
	if (!lines.length) return { ok: false, error: 'Your cart is empty.' };
	if (lines.some((l) => l.problem))
		return { ok: false, error: 'Some items in your cart need attention. Please review your cart.' };
	if (!profile?.completedAt || !profile.stateCode)
		return { ok: false, error: 'This store is not ready to take orders yet.' };
	if (totals.totalPaise < MIN_ORDER_PAISE)
		return { ok: false, error: 'The order total must be at least ₹1.' };
	const gateway = await checkoutKey(storeId);
	if (!gateway) return { ok: false, error: 'This store cannot take payments right now.' };

	const number = await nextOrderNumber(storeId);
	const orderId = crypto.randomUUID();
	const seller = sellerFor({ ...profile, stateCode: profile.stateCode }, storeName);

	await db.batch([
		db.insert(orders).values({
			id: orderId,
			storeId,
			number,
			customerUserId: input.customerUserId,
			email: input.email,
			shippingAddress: input.address,
			customerGstin: input.customerGstin,
			seller,
			placeOfSupply: input.address.stateCode,
			gstRegistered: profile.gstRegistered,
			pricesIncludeGst: profile.pricesIncludeGst,
			subtotalPaise: totals.subtotalPaise,
			discountPaise: totals.discountPaise,
			offerId: offer?.id ?? null,
			offerCode: offer?.code ?? null,
			offerLabel: offer?.name ?? null,
			shippingPaise: totals.shippingPaise,
			taxablePaise: totals.taxablePaise,
			cgstPaise: totals.cgstPaise,
			sgstPaise: totals.sgstPaise,
			igstPaise: totals.igstPaise,
			totalPaise: totals.totalPaise,
			accessTokenHash: orderAccessHash(storeId, orderId),
			gatewayMode: gateway.mode
		}),
		db.insert(orderItems).values(
			lines.map((l: CartLine, n) => ({
				storeId,
				orderId,
				productId: l.productId,
				variantId: l.variantId,
				name: l.name,
				variantLabel: l.variantLabel,
				sku: l.sku,
				hsnSac: l.hsnSac,
				gstRateBp: profile.gstRegistered ? l.gstRateBp : 0,
				unitPricePaise: l.unitPricePaise,
				quantity: l.quantity,
				totalPaise: totals.lines[n]!.totalPaise,
				discountPaise: totals.lines[n]!.discountPaise,
				taxablePaise: totals.lines[n]!.taxablePaise,
				taxPaise: totals.lines[n]!.taxPaise,
				position: n
			}))
		)
	]);

	const rzp = await createRazorpayOrder(storeId, {
		amountPaise: totals.totalPaise,
		receipt: `#${number}`,
		orderId
	});
	if (!rzp.ok) return rzp;

	await db
		.update(orders)
		.set({ razorpayOrderId: rzp.razorpayOrderId, updatedAt: new Date() })
		.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)));

	return {
		ok: true,
		orderId,
		number,
		razorpayOrderId: rzp.razorpayOrderId,
		keyId: rzp.keyId,
		amountPaise: totals.totalPaise
	};
}

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

/**
 * Pending → paid, exactly once. The status change and the stock decrement
 * are one statement, so a webhook and the checkout handler arriving
 * together cannot both win. Returns true for the caller that made the change.
 *
 * Stock is not reserved while the customer pays, so two people can buy the
 * last unit at once; stock then stops at 0 and the merchant sees both paid
 * orders, and can cancel and refund one.
 */
async function markPaid(storeId: string, orderId: string, paymentId: string): Promise<boolean> {
	const result = await db.execute(sql`
		with paid as (
			update orders
			set status = 'paid', paid_at = now(), razorpay_payment_id = ${paymentId}, updated_at = now()
			where store_id = ${storeId} and id = ${orderId} and status = 'pending'
			returning id
		), stock as (
			update product_variants v
			set stock = greatest(v.stock - i.quantity, 0), updated_at = now()
			from order_items i, paid
			where i.store_id = ${storeId} and i.order_id = paid.id
				and v.store_id = ${storeId} and v.id = i.variant_id and v.track_inventory
			returning v.id
		)
		select id from paid`);
	return result.rows.length > 0;
}

/** Numbers the invoice once the order is paid. Safe to call again. */
export async function assignInvoiceNumber(storeId: string, orderId: string, paidAt: Date) {
	const fy = financialYear(paidAt);
	const n = await nextCounter(storeId, `invoice:${fy}`);
	await db
		.update(orders)
		.set({ invoiceNumber: invoiceNumber(fy, n) })
		.where(
			and(eq(orders.storeId, storeId), eq(orders.id, orderId), sql`${orders.invoiceNumber} is null`)
		);
}

/**
 * Record a captured payment for an order of this store. Called from the
 * checkout handler and from webhooks; only the first call does anything.
 */
export async function recordPayment(
	store: { id: string; slug: string },
	orderId: string,
	paymentId: string,
	current: URL,
	actor: { type: 'customer' | 'system'; id: string | null }
): Promise<boolean> {
	const storeId = store.id;
	if (!(await markPaid(storeId, orderId, paymentId))) return false;
	await assignInvoiceNumber(storeId, orderId, new Date());
	await addOrderEvent(storeId, orderId, { type: 'paid', actor: actor.type });
	await audit({
		storeId,
		actorType: actor.type,
		actorId: actor.id,
		action: 'order.paid',
		metadata: { orderId }
	});
	await sendOrderEmails(store, orderId, current).catch((err) =>
		console.error(
			`Order emails failed for order ${orderId}:`,
			err instanceof Error ? err.message : err
		)
	);
	return true;
}

export type ConfirmResult = 'paid' | 'pending' | 'invalid';

/** The checkout handler's callback: verify the signature, capture, record. */
export async function confirmCheckoutPayment(
	store: { id: string; slug: string },
	orderId: string,
	p: { razorpayOrderId: string; razorpayPaymentId: string; signature: string },
	current: URL,
	customerUserId: string | null
): Promise<ConfirmResult> {
	const storeId = store.id;
	const [order] = await db
		.select({
			status: orders.status,
			razorpayOrderId: orders.razorpayOrderId,
			totalPaise: orders.totalPaise
		})
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
		.limit(1);
	if (!order || !order.razorpayOrderId || order.razorpayOrderId !== p.razorpayOrderId)
		return 'invalid';
	if (order.status === 'paid') return 'paid';
	if (!(await verifyPaymentSignature(storeId, p.razorpayOrderId, p.razorpayPaymentId, p.signature)))
		return 'invalid';

	const state = await ensureCaptured(storeId, p.razorpayPaymentId, {
		amountPaise: order.totalPaise,
		razorpayOrderId: order.razorpayOrderId
	});
	if (state === 'failed') return 'invalid';
	if (state === 'pending') return 'pending';
	await recordPayment(store, orderId, p.razorpayPaymentId, current, {
		type: customerUserId ? 'customer' : 'system',
		id: customerUserId
	});
	return 'paid';
}

/** For webhooks: the order of this store behind a Razorpay order id. */
export async function findOrderByRazorpayId(storeId: string, razorpayOrderId: string) {
	const [row] = await db
		.select({ id: orders.id, totalPaise: orders.totalPaise, status: orders.status })
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.razorpayOrderId, razorpayOrderId)))
		.limit(1);
	return row ?? null;
}

/**
 * The customer's confirmation and the owners' new-order email. A manual
 * order skips the owners (they entered it) and a customer with no email.
 */
export async function sendOrderEmails(
	{ id: storeId, slug }: { id: string; slug: string },
	orderId: string,
	current: URL,
	only: 'all' | 'customer' = 'all'
) {
	const data = await getOrder(storeId, orderId);
	if (!data) return;
	const { order, items } = data;
	const emailItems = items.map((i) => ({
		name: i.name,
		variantLabel: i.variantLabel,
		quantity: i.quantity,
		// Before the discount, which gets its own line.
		totalPaise: i.totalPaise + i.discountPaise
	}));

	const customer = orderConfirmationEmail({
		storeName: order.seller.storeName,
		storeUrl: storeUrl(current, slug),
		replyTo: order.seller.email,
		to: order.email,
		customerName: order.shippingAddress.name,
		orderNumber: order.number,
		orderUrl: storeUrl(current, slug, orderPath(storeId, orderId)),
		invoiceNumber: order.invoiceNumber,
		items: emailItems,
		discountPaise: order.discountPaise,
		discountLabel: order.offerCode ?? order.offerLabel,
		shippingPaise: order.shippingPaise,
		totalPaise: order.totalPaise,
		address: formatAddress(order.shippingAddress)
	});
	if (order.email)
		await sendEmail({ ...customer, idempotencyKey: `order-confirmation/${orderId}` });
	if (only === 'customer') return;

	const owners = await db
		.select({ email: merchantUsers.email })
		.from(merchantUsers)
		.where(
			and(
				eq(merchantUsers.storeId, storeId),
				eq(merchantUsers.role, 'owner'),
				eq(merchantUsers.status, 'active')
			)
		);
	for (const owner of owners) {
		await sendEmail({
			...newOrderMerchantEmail({
				homeUrl: rootUrl(current),
				to: owner.email,
				storeName: order.seller.storeName,
				orderNumber: order.number,
				adminOrderUrl: storeUrl(current, slug, `/admin/orders/${orderId}`),
				customerName: order.shippingAddress.name,
				customerEmail: order.email,
				items: emailItems,
				discountPaise: order.discountPaise,
				discountLabel: order.offerCode ?? order.offerLabel,
				totalPaise: order.totalPaise,
				testMode: order.gatewayMode === 'test'
			}),
			idempotencyKey: `merchant-new-order/${orderId}/${owner.email}`
		});
	}
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function getOrder(storeId: string, orderId: string) {
	const [order] = await db
		.select()
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
		.limit(1);
	if (!order) return null;
	const items = await db
		.select()
		.from(orderItems)
		.where(and(eq(orderItems.storeId, storeId), eq(orderItems.orderId, orderId)))
		.orderBy(asc(orderItems.position));
	return { order, items };
}

/**
 * An order a shopper may see: with the link token from their email, or
 * because it belongs to the signed-in customer.
 */
export async function getOrderForShopper(
	storeId: string,
	orderId: string,
	viewer: { token: string | null; customerUserId: string | null }
) {
	if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
	const data = await getOrder(storeId, orderId);
	if (!data) return null;
	const byToken = viewer.token != null && hashToken(viewer.token) === data.order.accessTokenHash;
	const byAccount =
		viewer.customerUserId != null && data.order.customerUserId === viewer.customerUserId;
	return byToken || byAccount ? data : null;
}

export async function listCustomerOrders(storeId: string, customerUserId: string) {
	return db
		.select({
			id: orders.id,
			number: orders.number,
			status: orders.status,
			fulfilment: orders.fulfilment,
			totalPaise: orders.totalPaise,
			refundedPaise: orders.refundedPaise,
			createdAt: orders.createdAt,
			itemCount:
				sql<number>`(select coalesce(sum(quantity), 0) from ${orderItems} oi where oi.store_id = "orders"."store_id" and oi.order_id = "orders"."id")`.mapWith(
					Number
				)
		})
		.from(orders)
		.where(and(eq(orders.storeId, storeId), eq(orders.customerUserId, customerUserId)))
		.orderBy(desc(orders.createdAt))
		.limit(100);
}

export const ORDERS_PAGE_SIZE = 25;
/** The steps an order waits at, and "all" for looking one up. */
export const ORDER_STAGES = ['pack', 'ship', 'transit', 'all'] as const;
export type OrderStage = (typeof ORDER_STAGES)[number];
/** Narrows "all". */
export const ORDER_FILTERS = ['paid', 'delivered', 'pending', 'cancelled'] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

const STAGE_FULFILMENT = { pack: 'unfulfilled', ship: 'packed', transit: 'shipped' } as const;

/** Paid through Razorpay, or by hand (a manual order is refunded by hand too). */
const refundable = sql<boolean>`(${orders.razorpayPaymentId} is not null or ${orders.source} = 'manual')`;

/** A whole-order cancellation is waiting for Razorpay, which blocks shipping (fulfilment.ts). */
const cancelling = sql<boolean>`exists (
	select 1 from refunds r
	where r.store_id = "orders"."store_id" and r.order_id = "orders"."id"
		and r.cancels_order and r.status = 'pending' and r.razorpay_refund_id is null
)`;

export async function listOrders(
	storeId: string,
	f: { stage: OrderStage; filter?: OrderFilter | null; q?: string; page?: number }
) {
	const where: (SQL | undefined)[] = [eq(orders.storeId, storeId)];
	if (f.stage !== 'all')
		where.push(eq(orders.status, 'paid'), eq(orders.fulfilment, STAGE_FULFILMENT[f.stage]));
	else if (f.filter === 'delivered')
		where.push(eq(orders.status, 'paid'), eq(orders.fulfilment, 'delivered'));
	else if (f.filter) where.push(eq(orders.status, f.filter));
	if (f.q) {
		const q = f.q.replace(/^#/, '');
		const pattern = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
		where.push(
			or(
				/^\d{1,9}$/.test(q) ? eq(orders.number, Number(q)) : undefined,
				ilike(orders.email, pattern),
				sql`${orders.shippingAddress}->>'name' ilike ${pattern}`,
				sql`${orders.shippingAddress}->>'phone' ilike ${pattern}`,
				ilike(orders.invoiceNumber, pattern)
			)
		);
	}
	const page = Math.max(1, f.page ?? 1);
	const [rows, [total]] = await Promise.all([
		db
			.select({
				id: orders.id,
				number: orders.number,
				status: orders.status,
				fulfilment: orders.fulfilment,
				email: orders.email,
				customerUserId: orders.customerUserId,
				customerName: sql<string>`${orders.shippingAddress}->>'name'`,
				city: sql<string>`${orders.shippingAddress}->>'city'`,
				stateCode: sql<string>`${orders.shippingAddress}->>'stateCode'`,
				pincode: sql<string>`${orders.shippingAddress}->>'pincode'`,
				totalPaise: orders.totalPaise,
				refundedPaise: orders.refundedPaise,
				shippingPaise: orders.shippingPaise,
				gatewayMode: orders.gatewayMode,
				invoiceNumber: orders.invoiceNumber,
				refundable,
				source: orders.source,
				paymentMethod: orders.paymentMethod,
				cancelling,
				createdAt: orders.createdAt,
				paidAt: orders.paidAt,
				packedAt: orders.packedAt,
				shippedAt: orders.shippedAt,
				courier: orders.courier,
				awb: orders.awb,
				trackingUrl: orders.trackingUrl,
				units:
					sql<number>`(select coalesce(sum(oi.quantity), 0) from ${orderItems} oi where oi.store_id = "orders"."store_id" and oi.order_id = "orders"."id")`.mapWith(
						Number
					)
			})
			.from(orders)
			.where(and(...where))
			// Waiting work: the order waiting longest goes out first. Otherwise newest first.
			.orderBy(
				f.stage === 'pack' || f.stage === 'ship'
					? asc(orders.paidAt)
					: f.stage === 'transit'
						? asc(orders.shippedAt)
						: desc(orders.createdAt)
			)
			.limit(ORDERS_PAGE_SIZE)
			.offset((page - 1) * ORDERS_PAGE_SIZE),
		db
			.select({ n: count() })
			.from(orders)
			.where(and(...where))
	]);
	return { rows, total: total?.n ?? 0, page, pageSize: ORDERS_PAGE_SIZE };
}

/** The order that has waited longest to be packed or shipped, other than this one. */
export async function nextWaitingOrder(storeId: string, exceptId: string) {
	const [row] = await db
		.select({ id: orders.id, number: orders.number, fulfilment: orders.fulfilment })
		.from(orders)
		.where(
			and(
				eq(orders.storeId, storeId),
				ne(orders.id, exceptId),
				eq(orders.status, 'paid'),
				inArray(orders.fulfilment, ['unfulfilled', 'packed']),
				sql`not ${cancelling}`
			)
		)
		.orderBy(asc(orders.paidAt))
		.limit(1);
	return row ?? null;
}

/** Merchant cancels an unpaid order (e.g. an abandoned checkout). */
export async function cancelPendingOrder(storeId: string, actorId: string, orderId: string) {
	const updated = await db
		.update(orders)
		.set({ status: 'cancelled', cancelledAt: new Date(), updatedAt: new Date() })
		.where(and(eq(orders.storeId, storeId), eq(orders.id, orderId), eq(orders.status, 'pending')))
		.returning({ id: orders.id });
	if (updated.length) {
		await addOrderEvent(storeId, orderId, {
			type: 'cancelled',
			message: 'Cancelled before payment',
			actor: 'merchant'
		});
		await audit({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'order.cancelled',
			metadata: { orderId }
		});
	}
	return updated.length > 0;
}
