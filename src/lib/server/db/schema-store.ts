/**
 * Store-owned tables the merchant admin builds (Phase 1 onwards): business
 * profile, catalog (with product images) and payment gateway connection.
 *
 * Kept apart from schema.ts (platform and identity) so merchant and Sympho
 * Admin work don't collide. The same rules apply: every table has store_id,
 * keys and indexes lead with it, and references between store-owned rows use
 * composite (store_id, id) foreign keys, so a row can never point at another
 * store's row.
 */
import { sql } from 'drizzle-orm';
import {
	boolean,
	check,
	date,
	foreignKey,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	primaryKey,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { merchantUsers, stores } from './schema';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();
const storeId = () =>
	uuid('store_id')
		.notNull()
		.references(() => stores.id, { onDelete: 'cascade' });

// ---------------------------------------------------------------------------
// Business profile: filled in by the setup wizard, used on GST invoices
// ---------------------------------------------------------------------------

export const storeProfiles = pgTable('store_profiles', {
	storeId: uuid('store_id')
		.primaryKey()
		.references(() => stores.id, { onDelete: 'cascade' }),
	/** Name on the GST certificate / PAN. Printed on tax invoices. */
	legalName: text('legal_name').notNull(),
	gstRegistered: boolean('gst_registered').notNull().default(false),
	/** Validated with its checksum; its state code matches `stateCode`. */
	gstin: text('gstin'),
	/** Customer prices include GST (usual for Indian retail). */
	pricesIncludeGst: boolean('prices_include_gst').notNull().default(true),
	addressLine1: text('address_line1'),
	addressLine2: text('address_line2'),
	city: text('city'),
	/** GST state code, e.g. "29" for Karnataka. Decides CGST+SGST vs IGST. */
	stateCode: text('state_code'),
	pincode: text('pincode'),
	/** 10-digit Indian mobile number. */
	phone: text('phone'),
	supportEmail: text('support_email'),
	/** Flat delivery charge per order, in paise (0 = free delivery). */
	shippingFeePaise: integer('shipping_fee_paise').notNull().default(0),
	/** Orders at or above this subtotal ship free. Null = no threshold. */
	freeShippingOverPaise: integer('free_shipping_over_paise'),
	/** Storefront theme id from src/lib/storefront/themes.ts. */
	theme: text('theme').notNull().default('lotus'),
	/** stores/{store_id}/logo/… in R2, or null for the theme's own lettering. */
	logoKey: text('logo_key'),
	/** Show the store's name beside the logo (off when the logo already says it). */
	logoWithName: boolean('logo_with_name').notNull().default(true),
	/** Days after delivery a customer may ask for a return or exchange. 0 = no returns. */
	returnWindowDays: integer('return_window_days').notNull().default(7),
	/** Set when the setup wizard's last step is saved. */
	completedAt: timestamp('completed_at', { withTimezone: true }),
	createdAt: createdAt(),
	updatedAt: updatedAt()
});

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const categories = pgTable(
	'categories',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		name: text('name').notNull(),
		slug: text('slug').notNull(),
		position: integer('position').notNull().default(0),
		createdAt: createdAt()
	},
	(t) => [
		unique('categories_store_id_key').on(t.storeId, t.id),
		unique('categories_store_slug_key').on(t.storeId, t.slug)
	]
);

export const productStatus = pgEnum('product_status', ['draft', 'active', 'archived']);

export type ProductOption = { name: string; values: string[] };

export const products = pgTable(
	'products',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		name: text('name').notNull(),
		/** URL name on the storefront (Phase 2): /products/{slug}. Unique per store. */
		slug: text('slug').notNull(),
		description: text('description').notNull().default(''),
		status: productStatus('status').notNull().default('draft'),
		categoryId: uuid('category_id'),
		/** HSN code (goods) or SAC code (services). */
		hsnSac: text('hsn_sac').notNull(),
		/** GST rate in basis points: 1800 = 18%. */
		gstRateBp: integer('gst_rate_bp').notNull(),
		tags: text('tags')
			.array()
			.notNull()
			.default(sql`'{}'::text[]`),
		/** Up to three options such as Size and Colour. Empty for a single-variant product. */
		options: jsonb('options').$type<ProductOption[]>().notNull().default([]),
		/** Minimum order quantity per variant. */
		moq: integer('moq').notNull().default(1),
		/** Title and description for search engines (Phase 6). Empty = made from the name and description. */
		seoTitle: text('seo_title').notNull().default(''),
		seoDescription: text('seo_description').notNull().default(''),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		unique('products_store_id_key').on(t.storeId, t.id),
		unique('products_store_slug_key').on(t.storeId, t.slug),
		// Same-store category only. Deleting a category first clears it from products.
		foreignKey({
			name: 'products_category_fk',
			columns: [t.storeId, t.categoryId],
			foreignColumns: [categories.storeId, categories.id]
		}),
		index('products_store_status_idx').on(t.storeId, t.status),
		index('products_store_category_idx').on(t.storeId, t.categoryId)
	]
);

/** Every product has at least one variant; a simple product has exactly one. */
export const productVariants = pgTable(
	'product_variants',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		productId: uuid('product_id').notNull(),
		sku: text('sku').notNull(),
		/** One value per product option, in the same order, e.g. ["M", "Red"]. */
		optionValues: jsonb('option_values').$type<string[]>().notNull().default([]),
		/** Selling price in paise. */
		pricePaise: integer('price_paise').notNull(),
		/** MRP / compare-at price in paise, shown struck through when higher. */
		mrpPaise: integer('mrp_paise'),
		stock: integer('stock').notNull().default(0),
		/** When false, the variant never runs out (made to order, digital, services). */
		trackInventory: boolean('track_inventory').notNull().default(true),
		position: integer('position').notNull().default(0),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		foreignKey({
			name: 'product_variants_product_fk',
			columns: [t.storeId, t.productId],
			foreignColumns: [products.storeId, products.id]
		}).onDelete('cascade'),
		uniqueIndex('product_variants_store_sku_key').on(t.storeId, sql`lower(${t.sku})`),
		// Target for composite foreign keys (cart items).
		unique('product_variants_store_id_key').on(t.storeId, t.id),
		index('product_variants_store_product_idx').on(t.storeId, t.productId)
	]
);

/**
 * Product photos. The file lives in object storage (Cloudflare R2) under
 * stores/{store_id}/products/{product_id}/…; only its key is stored here,
 * and the public URL is built from R2_PUBLIC_URL when read.
 * Position 0 is the main photo.
 */
export const productImages = pgTable(
	'product_images',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		productId: uuid('product_id').notNull(),
		storageKey: text('storage_key').notNull(),
		contentType: text('content_type').notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		alt: text('alt').notNull().default(''),
		position: integer('position').notNull().default(0),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'product_images_product_fk',
			columns: [t.storeId, t.productId],
			foreignColumns: [products.storeId, products.id]
		}).onDelete('cascade'),
		unique('product_images_storage_key_key').on(t.storageKey),
		index('product_images_store_product_idx').on(t.storeId, t.productId, t.position)
	]
);

// ---------------------------------------------------------------------------
// Payment gateway: the merchant's own account (core rule 4)
// ---------------------------------------------------------------------------

export const gatewayMode = pgEnum('gateway_mode', ['test', 'live']);

/**
 * The secret is encrypted with AES-256-GCM (src/lib/server/payment/secrets.ts),
 * bound to this store, and never sent to the browser or written to logs.
 */
export const storePaymentGateways = pgTable(
	'store_payment_gateways',
	{
		storeId: storeId(),
		provider: text('provider').notNull(),
		mode: gatewayMode('mode').notNull(),
		/** Public key id (rzp_test_… / rzp_live_…), safe to show and to use in checkout. */
		keyId: text('key_id').notNull(),
		keySecretEnc: text('key_secret_enc').notNull(),
		/** Webhook signing secret the merchant chose in Razorpay, encrypted like the key secret. */
		webhookSecretEnc: text('webhook_secret_enc'),
		verifiedAt: timestamp('verified_at', { withTimezone: true }),
		connectedByMerchantUserId: uuid('connected_by_merchant_user_id'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		primaryKey({ name: 'store_payment_gateways_pkey', columns: [t.storeId, t.provider] }),
		foreignKey({
			name: 'store_payment_gateways_user_fk',
			columns: [t.storeId, t.connectedByMerchantUserId],
			foreignColumns: [merchantUsers.storeId, merchantUsers.id]
		})
	]
);

// ---------------------------------------------------------------------------
// Customer accounts (Phase 2). Separate from merchant and platform accounts
// (core rule 3): one account per email per store.
// ---------------------------------------------------------------------------

export const customerUsers = pgTable(
	'customer_users',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		email: text('email').notNull(),
		name: text('name').notNull(),
		phone: text('phone'),
		passwordHash: text('password_hash').notNull(),
		createdAt: createdAt(),
		lastLoginAt: timestamp('last_login_at', { withTimezone: true })
	},
	(t) => [
		uniqueIndex('customer_users_store_email_key').on(t.storeId, sql`lower(${t.email})`),
		unique('customer_users_store_id_key').on(t.storeId, t.id)
	]
);

export const customerSessions = pgTable(
	'customer_sessions',
	{
		/** SHA-256 of the session token. */
		id: text('id').primaryKey(),
		storeId: uuid('store_id').notNull(),
		customerUserId: uuid('customer_user_id').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'customer_sessions_user_fk',
			columns: [t.storeId, t.customerUserId],
			foreignColumns: [customerUsers.storeId, customerUsers.id]
		}).onDelete('cascade'),
		index('customer_sessions_store_user_idx').on(t.storeId, t.customerUserId)
	]
);

export const customerPasswordResets = pgTable(
	'customer_password_resets',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		customerUserId: uuid('customer_user_id').notNull(),
		/** SHA-256 of the token; the token itself is only in the email. */
		tokenHash: text('token_hash').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		usedAt: timestamp('used_at', { withTimezone: true }),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'customer_password_resets_user_fk',
			columns: [t.storeId, t.customerUserId],
			foreignColumns: [customerUsers.storeId, customerUsers.id]
		}).onDelete('cascade'),
		unique('customer_password_resets_token_hash_key').on(t.tokenHash)
	]
);

// ---------------------------------------------------------------------------
// Cart: one per browser, found by the hash of the sk_cart cookie token
// ---------------------------------------------------------------------------

export const carts = pgTable(
	'carts',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		tokenHash: text('token_hash').notNull(),
		/** A coupon code the shopper entered (Phase 5), checked again every time the cart is priced. */
		couponCode: text('coupon_code'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		unique('carts_store_id_key').on(t.storeId, t.id),
		unique('carts_token_hash_key').on(t.tokenHash)
	]
);

export const cartItems = pgTable(
	'cart_items',
	{
		storeId: uuid('store_id').notNull(),
		cartId: uuid('cart_id').notNull(),
		variantId: uuid('variant_id').notNull(),
		quantity: integer('quantity').notNull(),
		createdAt: createdAt()
	},
	(t) => [
		primaryKey({ name: 'cart_items_pkey', columns: [t.cartId, t.variantId] }),
		foreignKey({
			name: 'cart_items_cart_fk',
			columns: [t.storeId, t.cartId],
			foreignColumns: [carts.storeId, carts.id]
		}).onDelete('cascade'),
		// A variant deleted by the merchant simply drops out of carts.
		foreignKey({
			name: 'cart_items_variant_fk',
			columns: [t.storeId, t.variantId],
			foreignColumns: [productVariants.storeId, productVariants.id]
		}).onDelete('cascade'),
		index('cart_items_store_cart_idx').on(t.storeId, t.cartId)
	]
);

// ---------------------------------------------------------------------------
// Orders and GST invoices
// ---------------------------------------------------------------------------

/** Payment state. Fulfilment (packing and shipping) is tracked separately. */
export const orderStatus = pgEnum('order_status', ['pending', 'paid', 'cancelled']);

/** Manual shipping: the merchant packs, ships with any courier, then marks delivered. */
export const fulfilmentStatus = pgEnum('fulfilment_status', [
	'unfulfilled',
	'packed',
	'shipped',
	'delivered'
]);

export type OrderAddress = {
	name: string;
	phone: string;
	line1: string;
	line2: string;
	city: string;
	stateCode: string;
	pincode: string;
};

/** The seller as printed on the invoice, copied when the order is placed. */
export type OrderSeller = {
	legalName: string;
	storeName: string;
	gstin: string | null;
	address: string;
	stateCode: string;
	phone: string | null;
	email: string | null;
};

export const orders = pgTable(
	'orders',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		/** Per-store running number shown to people: #1001, #1002… */
		number: integer('number').notNull(),
		status: orderStatus('status').notNull().default('pending'),
		customerUserId: uuid('customer_user_id'),
		email: text('email').notNull(),
		shippingAddress: jsonb('shipping_address').$type<OrderAddress>().notNull(),
		/** Buyer's GSTIN for a business purchase, printed on the invoice. */
		customerGstin: text('customer_gstin'),
		seller: jsonb('seller').$type<OrderSeller>().notNull(),
		/** GST state code of the delivery address: decides CGST+SGST or IGST. */
		placeOfSupply: text('place_of_supply').notNull(),
		gstRegistered: boolean('gst_registered').notNull(),
		pricesIncludeGst: boolean('prices_include_gst').notNull(),
		/** Items before any discount. total = subtotal − discount + shipping. */
		subtotalPaise: integer('subtotal_paise').notNull(),
		/** Taken off the items by an offer (Phase 5), GST included. */
		discountPaise: integer('discount_paise').notNull().default(0),
		/** The offer used, as it was when the order was placed. Not a foreign key: offers can be deleted. */
		offerId: uuid('offer_id'),
		offerCode: text('offer_code'),
		offerLabel: text('offer_label'),
		shippingPaise: integer('shipping_paise').notNull(),
		taxablePaise: integer('taxable_paise').notNull(),
		cgstPaise: integer('cgst_paise').notNull(),
		sgstPaise: integer('sgst_paise').notNull(),
		igstPaise: integer('igst_paise').notNull(),
		totalPaise: integer('total_paise').notNull(),
		/** SHA-256 of the token in the order link a guest gets by email. */
		accessTokenHash: text('access_token_hash').notNull(),
		gatewayMode: gatewayMode('gateway_mode').notNull(),
		razorpayOrderId: text('razorpay_order_id'),
		razorpayPaymentId: text('razorpay_payment_id'),
		/** online: the shopper paid at checkout. manual: the merchant entered it, paid outside SymphoKart. */
		source: text('source').$type<'online' | 'manual'>().notNull().default('online'),
		/** Manual orders: how the customer paid (cash, upi, card, bank, other) and any reference. */
		paymentMethod: text('payment_method'),
		paymentReference: text('payment_reference'),
		paidAt: timestamp('paid_at', { withTimezone: true }),
		/** e.g. INV/26-27/00001: one series per store per financial year. */
		invoiceNumber: text('invoice_number'),
		fulfilment: fulfilmentStatus('fulfilment').notNull().default('unfulfilled'),
		packedAt: timestamp('packed_at', { withTimezone: true }),
		shippedAt: timestamp('shipped_at', { withTimezone: true }),
		deliveredAt: timestamp('delivered_at', { withTimezone: true }),
		cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
		/** Courier name, AWB and tracking link the merchant enters when shipping. */
		courier: text('courier'),
		awb: text('awb'),
		trackingUrl: text('tracking_url'),
		/** Refunds taken off this order so far (pending or processed). Never above the total. */
		refundedPaise: integer('refunded_paise').notNull().default(0),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		check(
			'orders_refunded_check',
			sql`${t.refundedPaise} >= 0 and ${t.refundedPaise} <= ${t.totalPaise}`
		),
		unique('orders_store_id_key').on(t.storeId, t.id),
		unique('orders_store_number_key').on(t.storeId, t.number),
		unique('orders_store_invoice_key').on(t.storeId, t.invoiceNumber),
		unique('orders_razorpay_order_key').on(t.razorpayOrderId),
		foreignKey({
			name: 'orders_customer_fk',
			columns: [t.storeId, t.customerUserId],
			foreignColumns: [customerUsers.storeId, customerUsers.id]
		}),
		index('orders_store_created_idx').on(t.storeId, t.createdAt),
		index('orders_store_customer_idx').on(t.storeId, t.customerUserId),
		// Counting how often an offer was used.
		index('orders_store_offer_idx').on(t.storeId, t.offerId)
	]
);

/** Each line is a snapshot: later catalog edits never change a placed order. */
export const orderItems = pgTable(
	'order_items',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		orderId: uuid('order_id').notNull(),
		/** Kept for stock and links; not foreign keys, so deleting a product keeps the order. */
		productId: uuid('product_id'),
		variantId: uuid('variant_id'),
		name: text('name').notNull(),
		variantLabel: text('variant_label').notNull().default(''),
		sku: text('sku').notNull(),
		hsnSac: text('hsn_sac').notNull(),
		gstRateBp: integer('gst_rate_bp').notNull(),
		unitPricePaise: integer('unit_price_paise').notNull(),
		quantity: integer('quantity').notNull(),
		/** What the customer pays for this line, after any discount. */
		totalPaise: integer('total_paise').notNull(),
		/** How much an offer took off this line (Phase 5), GST included. */
		discountPaise: integer('discount_paise').notNull().default(0),
		taxablePaise: integer('taxable_paise').notNull(),
		taxPaise: integer('tax_paise').notNull(),
		/** Units refunded so far (cancellations, returns). Never above the quantity. */
		refundedQuantity: integer('refunded_quantity').notNull().default(0),
		position: integer('position').notNull().default(0)
	},
	(t) => [
		check(
			'order_items_refunded_check',
			sql`${t.refundedQuantity} >= 0 and ${t.refundedQuantity} <= ${t.quantity}`
		),
		unique('order_items_store_id_key').on(t.storeId, t.id),
		foreignKey({
			name: 'order_items_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		index('order_items_store_order_idx').on(t.storeId, t.orderId),
		// "Often bought together", best sellers and analytics look items up by product.
		index('order_items_store_product_idx').on(t.storeId, t.productId)
	]
);

/** Per-store counters: order numbers and invoice series. */
export const storeCounters = pgTable(
	'store_counters',
	{
		storeId: storeId(),
		name: text('name').notNull(),
		value: integer('value').notNull()
	},
	(t) => [primaryKey({ name: 'store_counters_pkey', columns: [t.storeId, t.name] })]
);

/** Webhook deliveries already handled, so a retried delivery does nothing twice. */
export const paymentEvents = pgTable(
	'payment_events',
	{
		storeId: storeId(),
		provider: text('provider').notNull(),
		eventId: text('event_id').notNull(),
		type: text('type').notNull(),
		receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ name: 'payment_events_pkey', columns: [t.storeId, t.provider, t.eventId] })]
);

// ---------------------------------------------------------------------------
// Order operations (Phase 3): timeline, refunds and credit notes, returns
// ---------------------------------------------------------------------------

/**
 * What happened to an order, newest last. Events marked visible are shown to
 * the customer on their order page; the others only in the merchant admin.
 */
export const orderEvents = pgTable(
	'order_events',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		orderId: uuid('order_id').notNull(),
		/** e.g. paid, packed, shipped, delivered, cancelled, refund, return_requested */
		type: text('type').notNull(),
		message: text('message').notNull().default(''),
		actorType: text('actor_type').notNull(),
		visibleToCustomer: boolean('visible_to_customer').notNull().default(true),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'order_events_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		index('order_events_store_order_idx').on(t.storeId, t.orderId, t.createdAt)
	]
);

export type RefundLine = { orderItemId: string; quantity: number };

export const refundStatus = pgEnum('refund_status', ['pending', 'processed', 'failed']);

/**
 * Money sent back through the merchant's own Razorpay account. The amount
 * is reserved on the order (refunded_paise) before Razorpay is called, so two
 * refunds can never add up to more than was paid.
 */
export const refunds = pgTable(
	'refunds',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		orderId: uuid('order_id').notNull(),
		returnId: uuid('return_id'),
		amountPaise: integer('amount_paise').notNull(),
		reason: text('reason').notNull().default(''),
		/** Units this refund covers; their stock goes back when `restock` is set. */
		items: jsonb('items').$type<RefundLine[]>().notNull().default([]),
		restock: boolean('restock').notNull().default(false),
		/** Set once the units went back into stock, so it happens only once. */
		restockedAt: timestamp('restocked_at', { withTimezone: true }),
		/** A whole-order cancellation: the order is cancelled once Razorpay accepts the refund. */
		cancelsOrder: boolean('cancels_order').notNull().default(false),
		status: refundStatus('status').notNull().default('pending'),
		razorpayRefundId: text('razorpay_refund_id'),
		/** e.g. CN/26-27/00001, for GST-registered sellers once the refund is processed. */
		creditNoteNumber: text('credit_note_number'),
		createdByMerchantUserId: uuid('created_by_merchant_user_id'),
		createdAt: createdAt(),
		processedAt: timestamp('processed_at', { withTimezone: true })
	},
	(t) => [
		check('refunds_amount_check', sql`${t.amountPaise} > 0`),
		foreignKey({
			name: 'refunds_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		unique('refunds_store_id_key').on(t.storeId, t.id),
		unique('refunds_razorpay_refund_key').on(t.razorpayRefundId),
		unique('refunds_store_credit_note_key').on(t.storeId, t.creditNoteNumber),
		index('refunds_store_order_idx').on(t.storeId, t.orderId)
	]
);

export const returnKind = pgEnum('return_kind', ['return', 'exchange']);
export const returnStatus = pgEnum('return_status', [
	'requested',
	'approved',
	'rejected',
	'received',
	'completed'
]);

/** A customer's request to return or exchange items from a delivered order. */
export const returnRequests = pgTable(
	'return_requests',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		orderId: uuid('order_id').notNull(),
		/** Per-store running number: R-1001, R-1002… */
		number: integer('number').notNull(),
		kind: returnKind('kind').notNull(),
		reason: text('reason').notNull(),
		note: text('note').notNull().default(''),
		items: jsonb('items').$type<RefundLine[]>().notNull(),
		status: returnStatus('status').notNull().default('requested'),
		/** Shown to the customer: pickup or send-back instructions, or why it was declined. */
		merchantNote: text('merchant_note').notNull().default(''),
		replacementCourier: text('replacement_courier'),
		replacementAwb: text('replacement_awb'),
		replacementTrackingUrl: text('replacement_tracking_url'),
		refundId: uuid('refund_id'),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
		resolvedAt: timestamp('resolved_at', { withTimezone: true })
	},
	(t) => [
		foreignKey({
			name: 'return_requests_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		unique('return_requests_store_id_key').on(t.storeId, t.id),
		unique('return_requests_store_number_key').on(t.storeId, t.number),
		index('return_requests_store_status_idx').on(t.storeId, t.status, t.createdAt),
		index('return_requests_store_order_idx').on(t.storeId, t.orderId)
	]
);

// ---------------------------------------------------------------------------
// Merchant staff (Phase 4): the role of each staff account. Owners are
// merchant_users with role 'owner' and have no row here. Kept in this file so
// the shared identity tables in schema.ts stay as Sympho Admin uses them.
// ---------------------------------------------------------------------------

export const staffRole = pgEnum('staff_role', ['manager', 'orders', 'catalog']);

export const merchantStaff = pgTable(
	'merchant_staff',
	{
		storeId: storeId(),
		merchantUserId: uuid('merchant_user_id').notNull(),
		role: staffRole('role').notNull(),
		invitedByMerchantUserId: uuid('invited_by_merchant_user_id'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		primaryKey({ name: 'merchant_staff_pkey', columns: [t.storeId, t.merchantUserId] }),
		foreignKey({
			name: 'merchant_staff_user_fk',
			columns: [t.storeId, t.merchantUserId],
			foreignColumns: [merchantUsers.storeId, merchantUsers.id]
		}).onDelete('cascade')
	]
);

// ---------------------------------------------------------------------------
// Custom domains (Phase 4): one per store, connected by hand (README).
// pending  → added; the TXT record proving ownership is not found yet
// verified → ownership proven; the store answers on the domain, and the
//            SymphoKart team adds it to Vercel, which issues SSL
// active   → reached over HTTPS; the store's main address from now on
// ---------------------------------------------------------------------------

export const domainStatus = pgEnum('domain_status', ['pending', 'verified', 'active']);

export const storeDomains = pgTable(
	'store_domains',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		/** Lowercase, no port or trailing dot. */
		hostname: text('hostname').notNull(),
		/** Public: it goes in the merchant's TXT record. */
		verificationToken: text('verification_token').notNull(),
		status: domainStatus('status').notNull().default('pending'),
		/** Whether the domain's A or CNAME record pointed at SymphoKart at the last check. */
		dnsOk: boolean('dns_ok').notNull().default(false),
		lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
		lastProblem: text('last_problem'),
		verifiedAt: timestamp('verified_at', { withTimezone: true }),
		activeAt: timestamp('active_at', { withTimezone: true }),
		addedByMerchantUserId: uuid('added_by_merchant_user_id'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		unique('store_domains_store_key').on(t.storeId),
		unique('store_domains_store_id_key').on(t.storeId, t.id),
		// Anyone may add a name while it is unproven, so nobody can squat a domain
		// they do not own; once one store proves it, no other store can.
		uniqueIndex('store_domains_verified_hostname_key')
			.on(t.hostname)
			.where(sql`${t.verifiedAt} is not null`),
		index('store_domains_hostname_idx').on(t.hostname)
	]
);

// ---------------------------------------------------------------------------
// Storefront home page (Phase 5): what the merchant arranged. No row means
// the defaults in src/lib/storefront/home.ts.
// ---------------------------------------------------------------------------

export const storefrontHome = pgTable('storefront_home', {
	storeId: uuid('store_id')
		.primaryKey()
		.references(() => stores.id, { onDelete: 'cascade' }),
	announcement: text('announcement'),
	heroTitle: text('hero_title'),
	heroSubtitle: text('hero_subtitle'),
	heroButton: text('hero_button'),
	/** stores/{store_id}/home/… in R2, or null for no picture. */
	heroImageKey: text('hero_image_key'),
	/** HomeSection[], one of each type, in display order. */
	sections: jsonb('sections').$type<unknown>().notNull(),
	updatedAt: updatedAt()
});

/**
 * Banner slides at the top of the home page (Phase 5), up to 5 per store.
 * `link` is where the button goes: 'all', 'sale', 'category:{id}' or
 * 'product:{id}', checked against the store's own rows when saved and looked
 * up again (store-scoped) when shown, so a deleted target falls back to all
 * products.
 */
export const storefrontSlides = pgTable(
	'storefront_slides',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		/** stores/{store_id}/slides/… in R2. */
		imageKey: text('image_key').notNull(),
		title: text('title'),
		subtitle: text('subtitle'),
		buttonLabel: text('button_label'),
		link: text('link').notNull().default('all'),
		position: integer('position').notNull().default(0),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		unique('storefront_slides_image_key_key').on(t.imageKey),
		index('storefront_slides_store_idx').on(t.storeId, t.position)
	]
);

// ---------------------------------------------------------------------------
// Customer address book (Phase 5): saved delivery addresses that prefill
// checkout. Orders keep their own copy, so editing one never changes an order.
// ---------------------------------------------------------------------------

export const customerAddresses = pgTable(
	'customer_addresses',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		customerUserId: uuid('customer_user_id').notNull(),
		name: text('name').notNull(),
		phone: text('phone').notNull(),
		line1: text('line1').notNull(),
		line2: text('line2').notNull().default(''),
		city: text('city').notNull(),
		stateCode: text('state_code').notNull(),
		pincode: text('pincode').notNull(),
		isDefault: boolean('is_default').notNull().default(false),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		foreignKey({
			name: 'customer_addresses_user_fk',
			columns: [t.storeId, t.customerUserId],
			foreignColumns: [customerUsers.storeId, customerUsers.id]
		}).onDelete('cascade'),
		unique('customer_addresses_store_id_key').on(t.storeId, t.id),
		index('customer_addresses_store_user_idx').on(t.storeId, t.customerUserId),
		// At most one default address per customer.
		uniqueIndex('customer_addresses_one_default_key')
			.on(t.storeId, t.customerUserId)
			.where(sql`${t.isDefault}`)
	]
);

/**
 * Product reviews (Phase 5). Only a buyer whose order was delivered can write
 * one, from that order's page; one review per product per buyer email, which
 * they can edit. Reviews show at once; the merchant can hide abusive ones
 * (hidden reviews leave the average) and reply in public.
 */
export const productReviews = pgTable(
	'product_reviews',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		productId: uuid('product_id').notNull(),
		/** The delivered order that proves the purchase. */
		orderId: uuid('order_id').notNull(),
		/** The buyer's email, lower-cased. Shown to the merchant, never to shoppers. */
		email: text('email').notNull(),
		/** Shown with the review, e.g. "Asha R." */
		authorName: text('author_name').notNull(),
		rating: integer('rating').notNull(),
		title: text('title').notNull().default(''),
		body: text('body').notNull().default(''),
		hiddenAt: timestamp('hidden_at', { withTimezone: true }),
		hiddenReason: text('hidden_reason'),
		reply: text('reply'),
		repliedAt: timestamp('replied_at', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		unique('product_reviews_store_id_key').on(t.storeId, t.id),
		unique('product_reviews_one_per_buyer_key').on(t.storeId, t.productId, t.email),
		foreignKey({
			name: 'product_reviews_product_fk',
			columns: [t.storeId, t.productId],
			foreignColumns: [products.storeId, products.id]
		}).onDelete('cascade'),
		foreignKey({
			name: 'product_reviews_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		check('product_reviews_rating_check', sql`${t.rating} between 1 and 5`),
		index('product_reviews_store_product_idx').on(t.storeId, t.productId, t.createdAt),
		index('product_reviews_store_created_idx').on(t.storeId, t.createdAt)
	]
);

/**
 * Offers and coupons (Phase 5). With a code, a shopper enters it in the cart;
 * without one, it applies by itself. One offer per order: the best saving.
 * Product and category lists are plain arrays checked against the store's
 * own catalog when a cart is priced.
 */
export const offerKind = pgEnum('offer_kind', ['percent', 'amount', 'free_shipping']);
export const offerScope = pgEnum('offer_scope', ['all', 'products', 'categories']);
/**
 * Who made an offer: the merchant, or the referral programme. A
 * 'referral_friend' offer is one customer's invite code; a
 * 'referral_reward' offer is a coupon that customer earned.
 */
export const offerSource = pgEnum('offer_source', [
	'merchant',
	'referral_friend',
	'referral_reward'
]);

export const offers = pgTable(
	'offers',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		/** Shown to shoppers, e.g. "Diwali sale". */
		name: text('name').notNull(),
		/** Upper case; null for an automatic offer. */
		code: text('code'),
		kind: offerKind('kind').notNull(),
		percentBp: integer('percent_bp'),
		amountPaise: integer('amount_paise'),
		maxDiscountPaise: integer('max_discount_paise'),
		minSubtotalPaise: integer('min_subtotal_paise').notNull().default(0),
		appliesTo: offerScope('applies_to').notNull().default('all'),
		productIds: uuid('product_ids')
			.array()
			.notNull()
			.default(sql`'{}'::uuid[]`),
		categoryIds: uuid('category_ids')
			.array()
			.notNull()
			.default(sql`'{}'::uuid[]`),
		startsAt: timestamp('starts_at', { withTimezone: true }),
		endsAt: timestamp('ends_at', { withTimezone: true }),
		/** Paid orders allowed in all; null for no limit. */
		usageLimit: integer('usage_limit'),
		/** Paid orders allowed per buyer email; null for no limit. */
		perCustomerLimit: integer('per_customer_limit'),
		/** Only for an email with no paid order at this store yet. */
		firstOrderOnly: boolean('first_order_only').notNull().default(false),
		active: boolean('active').notNull().default(true),
		source: offerSource('source').notNull().default('merchant'),
		/** Referral offers only: whose invite code or reward this is. */
		customerUserId: uuid('customer_user_id'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		foreignKey({
			name: 'offers_customer_fk',
			columns: [t.storeId, t.customerUserId],
			foreignColumns: [customerUsers.storeId, customerUsers.id]
		}).onDelete('cascade'),
		// One invite code per customer.
		uniqueIndex('offers_referral_friend_key')
			.on(t.storeId, t.customerUserId)
			.where(sql`${t.source} = 'referral_friend'`),
		check('offers_source_check', sql`(${t.source} = 'merchant') = (${t.customerUserId} is null)`),
		unique('offers_store_id_key').on(t.storeId, t.id),
		uniqueIndex('offers_store_code_key')
			.on(t.storeId, t.code)
			.where(sql`${t.code} is not null`),
		check(
			'offers_value_check',
			sql`(${t.kind} = 'percent' and ${t.percentBp} between 1 and 9000)
				or (${t.kind} = 'amount' and ${t.amountPaise} > 0)
				or ${t.kind} = 'free_shipping'`
		),
		index('offers_store_active_idx').on(t.storeId, t.active)
	]
);

/** Refer a friend (Phase 5): one row per store; no row means it is off. */
export const referralSettings = pgTable('referral_settings', {
	storeId: uuid('store_id')
		.primaryKey()
		.references(() => stores.id, { onDelete: 'cascade' }),
	enabled: boolean('enabled').notNull().default(false),
	/** Off the friend's first order. */
	friendPaise: integer('friend_paise').notNull(),
	/** The coupon the customer earns once that order is delivered. */
	rewardPaise: integer('reward_paise').notNull(),
	/** Smallest order either coupon works on. */
	minSubtotalPaise: integer('min_subtotal_paise').notNull(),
	/** Days an earned coupon stays valid. */
	rewardDays: integer('reward_days').notNull().default(90),
	updatedAt: updatedAt()
});

/**
 * One row per delivered order placed with an invite code, so an order can
 * never earn two rewards. `reward_offer_id` is null when no reward was given
 * (the order looked like the customer's own).
 */
export const referrals = pgTable(
	'referrals',
	{
		storeId: storeId(),
		orderId: uuid('order_id').notNull(),
		referrerId: uuid('referrer_id').notNull(),
		rewardOfferId: uuid('reward_offer_id'),
		createdAt: createdAt()
	},
	(t) => [
		primaryKey({ columns: [t.storeId, t.orderId] }),
		foreignKey({
			name: 'referrals_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		foreignKey({
			name: 'referrals_referrer_fk',
			columns: [t.storeId, t.referrerId],
			foreignColumns: [customerUsers.storeId, customerUsers.id]
		}).onDelete('cascade'),
		index('referrals_store_referrer_idx').on(t.storeId, t.referrerId)
	]
);

// ---------------------------------------------------------------------------
// Expenses: what the store spends. Rows come from three places: typed in by
// hand, the courier's charge for an order or a replacement, and stock bought.
// ---------------------------------------------------------------------------

export const expenses = pgTable(
	'expenses',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: storeId(),
		/** One of EXPENSE_CATEGORIES (src/lib/commerce/expenses.ts). */
		category: text('category').notNull(),
		/** What was paid, GST included. */
		amountPaise: integer('amount_paise').notNull(),
		/** The day it was paid, in India. */
		spentOn: date('spent_on').notNull(),
		note: text('note').notNull().default(''),
		/** The courier's charge for this order… */
		orderId: uuid('order_id'),
		/** …or for the replacement sent on this exchange. */
		returnId: uuid('return_id'),
		/** Stock bought. Not a foreign key: the cost stays when the product is deleted. */
		variantId: uuid('variant_id'),
		quantity: integer('quantity'),
		/** The product as it was called then. */
		itemLabel: text('item_label'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		check('expenses_amount_check', sql`${t.amountPaise} > 0`),
		check('expenses_quantity_check', sql`${t.quantity} is null or ${t.quantity} > 0`),
		check('expenses_return_order_check', sql`${t.returnId} is null or ${t.orderId} is not null`),
		foreignKey({
			name: 'expenses_order_fk',
			columns: [t.storeId, t.orderId],
			foreignColumns: [orders.storeId, orders.id]
		}).onDelete('cascade'),
		foreignKey({
			name: 'expenses_return_fk',
			columns: [t.storeId, t.returnId],
			foreignColumns: [returnRequests.storeId, returnRequests.id]
		}).onDelete('cascade'),
		// One courier charge per order and per replacement: entering it again corrects it.
		uniqueIndex('expenses_store_order_key')
			.on(t.storeId, t.orderId)
			.where(sql`${t.returnId} is null`),
		uniqueIndex('expenses_store_return_key').on(t.storeId, t.returnId),
		index('expenses_store_day_idx').on(t.storeId, t.spentOn)
	]
);

export type StoreProfile = typeof storeProfiles.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductVariant = typeof productVariants.$inferSelect;
export type ProductImage = typeof productImages.$inferSelect;
export type CustomerUser = typeof customerUsers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderEvent = typeof orderEvents.$inferSelect;
export type Refund = typeof refunds.$inferSelect;
export type ReturnRequest = typeof returnRequests.$inferSelect;
export type MerchantStaff = typeof merchantStaff.$inferSelect;
export type StoreDomain = typeof storeDomains.$inferSelect;
export type CustomerAddress = typeof customerAddresses.$inferSelect;
export type ProductReview = typeof productReviews.$inferSelect;
export type Offer = typeof offers.$inferSelect;

// ---------------------------------------------------------------------------
// AI writer (Phase 6): how many drafts each store asked for, per calendar
// month (India time). Keeps SymphoKart's AI bill bounded; holds no text.
// ---------------------------------------------------------------------------

export const aiUsage = pgTable(
	'ai_usage',
	{
		storeId: storeId(),
		/** e.g. "2026-12" */
		month: text('month').notNull(),
		drafts: integer('drafts').notNull().default(0),
		inputTokens: integer('input_tokens').notNull().default(0),
		outputTokens: integer('output_tokens').notNull().default(0),
		updatedAt: updatedAt()
	},
	(t) => [
		primaryKey({ name: 'ai_usage_pkey', columns: [t.storeId, t.month] }),
		check('ai_usage_drafts_check', sql`${t.drafts} >= 0`)
	]
);
