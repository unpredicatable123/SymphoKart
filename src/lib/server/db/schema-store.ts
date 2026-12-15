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

export type StoreProfile = typeof storeProfiles.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductVariant = typeof productVariants.$inferSelect;
export type ProductImage = typeof productImages.$inferSelect;
