/**
 * Phase 0 schema.
 *
 * Two kinds of table:
 * - Platform-owned (no store_id): Sympho Admin accounts and the list of stores.
 * - Store-owned (store_id NOT NULL): everything that belongs to one merchant.
 *   Their keys and indexes lead with store_id, and references between
 *   store-owned rows use composite (store_id, id) foreign keys, so a row can
 *   never point at another store's row even if application code slips.
 *
 * The three logins never share a table: platform_* for Sympho Admin,
 * merchant_* for merchants, customer_* (Phase 2) for shoppers.
 */
import { sql } from 'drizzle-orm';
import {
	bigserial,
	boolean,
	check,
	foreignKey,
	index,
	integer,
	jsonb,
	pgEnum,
	smallint,
	pgTable,
	primaryKey,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

// ---------------------------------------------------------------------------
// Platform: Sympho Admin
// ---------------------------------------------------------------------------

export const platformRole = pgEnum('platform_role', ['owner', 'admin']);

export const platformUsers = pgTable(
	'platform_users',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		email: text('email').notNull(),
		name: text('name').notNull(),
		passwordHash: text('password_hash').notNull(),
		role: platformRole('role').notNull().default('admin'),
		createdAt: createdAt(),
		lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
		disabledAt: timestamp('disabled_at', { withTimezone: true }),
		/**
		 * Two-step login (TOTP). The secret is AES-256-GCM encrypted with
		 * ENCRYPTION_KEY, never stored in clear. A secret without
		 * totp_enabled_at is a setup that was started but not yet confirmed.
		 */
		totpSecret: text('totp_secret'),
		totpEnabledAt: timestamp('totp_enabled_at', { withTimezone: true }),
		/** The last 30-second step a code was accepted for, so a code works only once. */
		totpLastStep: integer('totp_last_step')
	},
	(t) => [uniqueIndex('platform_users_email_key').on(sql`lower(${t.email})`)]
);

export const platformSessions = pgTable(
	'platform_sessions',
	{
		/** SHA-256 of the session token. The token itself is only ever in the cookie. */
		id: text('id').primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => platformUsers.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		/** Updated at most every few minutes; a session idle too long ends. */
		lastUsedAt: timestamp('last_used_at', { withTimezone: true }).notNull().defaultNow(),
		userAgent: text('user_agent'),
		ip: text('ip'),
		createdAt: createdAt()
	},
	(t) => [index('platform_sessions_user_idx').on(t.userId)]
);

/** One-time codes for when the authenticator app is lost. HMAC of the code only. */
export const platformBackupCodes = pgTable(
	'platform_backup_codes',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => platformUsers.id, { onDelete: 'cascade' }),
		codeHash: text('code_hash').notNull(),
		usedAt: timestamp('used_at', { withTimezone: true }),
		createdAt: createdAt()
	},
	(t) => [unique('platform_backup_codes_user_code_key').on(t.userId, t.codeHash)]
);

export const platformPasswordResets = pgTable(
	'platform_password_resets',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => platformUsers.id, { onDelete: 'cascade' }),
		/** SHA-256 of the reset token. The token itself is only in the email. */
		tokenHash: text('token_hash').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		usedAt: timestamp('used_at', { withTimezone: true }),
		ip: text('ip'),
		createdAt: createdAt()
	},
	(t) => [
		unique('platform_password_resets_token_hash_key').on(t.tokenHash),
		index('platform_password_resets_user_idx').on(t.userId)
	]
);

/**
 * Sign-in throttling for Sympho Admin. One row per failed password, failed
 * two-step code, or password reset request. Counted over a short window by
 * email and by IP; rows older than a day are deleted.
 */
export const platformAttemptKind = pgEnum('platform_attempt_kind', [
	'password',
	'two_step',
	'reset_request'
]);

export const platformAuthAttempts = pgTable(
	'platform_auth_attempts',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		kind: platformAttemptKind('kind').notNull(),
		/** Lowercased email as typed; it may not belong to any account. */
		email: text('email').notNull(),
		ip: text('ip'),
		createdAt: createdAt()
	},
	(t) => [
		index('platform_auth_attempts_email_idx').on(t.kind, t.email, t.createdAt),
		index('platform_auth_attempts_ip_idx').on(t.kind, t.ip, t.createdAt),
		index('platform_auth_attempts_created_idx').on(t.createdAt)
	]
);

// ---------------------------------------------------------------------------
// Tenant: stores
// ---------------------------------------------------------------------------

/**
 * awaiting_payment: onboarded, waiting for the first subscription payment;
 *                   the owner's invite is sent once it is confirmed
 * setup:            paid, merchant setting up (Phase 1); storefront shows "coming soon"
 * live:             published (Phase 2)
 * suspended:        offline because the subscription ended (only ever automatic)
 */
export const storeStatus = pgEnum('store_status', [
	'setup',
	'live',
	'suspended',
	'awaiting_payment'
]);

export const stores = pgTable(
	'stores',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		/** The subdomain: {slug}.symphokart.com. Validated against the reserved list. */
		slug: text('slug').notNull(),
		name: text('name').notNull(),
		status: storeStatus('status').notNull().default('setup'),
		createdByPlatformUserId: uuid('created_by_platform_user_id').references(
			() => platformUsers.id,
			{ onDelete: 'set null' }
		),
		createdAt: createdAt(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [unique('stores_slug_key').on(t.slug)]
);

// ---------------------------------------------------------------------------
// Store-owned: merchant accounts
// ---------------------------------------------------------------------------

export const merchantRole = pgEnum('merchant_role', ['owner', 'staff']);
export const merchantStatus = pgEnum('merchant_status', ['invited', 'active', 'disabled']);

export const merchantUsers = pgTable(
	'merchant_users',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id')
			.notNull()
			.references(() => stores.id, { onDelete: 'cascade' }),
		email: text('email').notNull(),
		name: text('name').notNull(),
		/** Mobile number, digits only (e.g. 9876543210). */
		phone: text('phone'),
		/** Null until the invite is accepted and a password chosen. */
		passwordHash: text('password_hash'),
		role: merchantRole('role').notNull().default('owner'),
		status: merchantStatus('status').notNull().default('invited'),
		createdAt: createdAt(),
		lastLoginAt: timestamp('last_login_at', { withTimezone: true })
	},
	(t) => [
		// One account per email *per store*: the same person can own two stores.
		uniqueIndex('merchant_users_store_email_key').on(t.storeId, sql`lower(${t.email})`),
		// Target for composite foreign keys from other store-owned tables.
		unique('merchant_users_store_id_key').on(t.storeId, t.id)
	]
);

export const merchantSessions = pgTable(
	'merchant_sessions',
	{
		/** SHA-256 of the session token. */
		id: text('id').primaryKey(),
		storeId: uuid('store_id').notNull(),
		merchantUserId: uuid('merchant_user_id').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'merchant_sessions_user_fk',
			columns: [t.storeId, t.merchantUserId],
			foreignColumns: [merchantUsers.storeId, merchantUsers.id]
		}).onDelete('cascade'),
		index('merchant_sessions_store_user_idx').on(t.storeId, t.merchantUserId)
	]
);

export const merchantInvites = pgTable(
	'merchant_invites',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		merchantUserId: uuid('merchant_user_id').notNull(),
		/** SHA-256 of the invite token. The token itself is only in the email. */
		tokenHash: text('token_hash').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		acceptedAt: timestamp('accepted_at', { withTimezone: true }),
		revokedAt: timestamp('revoked_at', { withTimezone: true }),
		createdByPlatformUserId: uuid('created_by_platform_user_id').references(
			() => platformUsers.id,
			{ onDelete: 'set null' }
		),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'merchant_invites_user_fk',
			columns: [t.storeId, t.merchantUserId],
			foreignColumns: [merchantUsers.storeId, merchantUsers.id]
		}).onDelete('cascade'),
		unique('merchant_invites_token_hash_key').on(t.tokenHash),
		index('merchant_invites_store_user_idx').on(t.storeId, t.merchantUserId)
	]
);

// ---------------------------------------------------------------------------
// Billing: SymphoKart's own subscriptions (what merchants pay SymphoKart)
// ---------------------------------------------------------------------------

/**
 * The plans merchants can buy, edited in Sympho Admin (Billing → Plans).
 * Editing a plan changes only new payment requests: each subscription keeps
 * its own copy of the name, length and price it was sold at. A plan that is
 * no longer offered is retired (active = false), never deleted once used.
 */
export const plans = pgTable(
	'plans',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		name: text('name').notNull(),
		months: integer('months').notNull(),
		/** Before the discount and GST, in paise. */
		pricePaise: integer('price_paise').notNull(),
		/** GST charged on the price after the discount, in basis points (1800 = 18%). */
		gstRateBp: integer('gst_rate_bp').notNull().default(1800),
		/** Taken off the price before GST, in basis points (1000 = 10%). */
		discountBp: integer('discount_bp').notNull().default(0),
		active: boolean('active').notNull().default(true),
		createdAt: createdAt(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		unique('plans_name_key').on(t.name),
		check('plans_months_check', sql`${t.months} between 1 and 60`),
		check('plans_price_check', sql`${t.pricePaise} > 0`),
		check('plans_gst_rate_check', sql`${t.gstRateBp} between 0 and 2800`),
		check('plans_discount_check', sql`${t.discountBp} between 0 and 9000`)
	]
);

/**
 * SymphoKart's own business details, printed on every invoice and used for
 * the UPI QR code. A single row (id = 1).
 */
export const billingSettings = pgTable(
	'billing_settings',
	{
		id: smallint('id').primaryKey().default(1),
		legalName: text('legal_name').notNull().default(''),
		gstin: text('gstin').notNull().default(''),
		address: text('address').notNull().default(''),
		city: text('city').notNull().default(''),
		pincode: text('pincode').notNull().default(''),
		/** GST state code, e.g. "29" for Karnataka. Decides CGST+SGST or IGST. */
		stateCode: text('state_code').notNull().default(''),
		sacCode: text('sac_code').notNull().default(''),
		upiId: text('upi_id').notNull().default(''),
		upiName: text('upi_name').notNull().default(''),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		updatedByPlatformUserId: uuid('updated_by_platform_user_id').references(
			() => platformUsers.id,
			{ onDelete: 'set null' }
		)
	},
	(t) => [check('billing_settings_single_row', sql`${t.id} = 1`)]
);

export type Plan = typeof plans.$inferSelect;
export type BillingSettings = typeof billingSettings.$inferSelect;

/**
 * awaiting_payment: payment requested, not yet confirmed
 * active:           paid; runs from starts_at to ends_at
 * expired:          the period ended (set by the renewal job, Phase 4)
 */
export const subscriptionStatus = pgEnum('subscription_status', [
	'awaiting_payment',
	'active',
	'expired'
]);

/**
 * One row per paid period. Amounts in paise; GST is added on top of the
 * price. Paid by UPI to SymphoKart's own account and confirmed by the team.
 */
export const subscriptions = pgTable(
	'subscriptions',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id')
			.notNull()
			.references(() => stores.id, { onDelete: 'cascade' }),
		/** The plan it was sold from; the columns below are its copy at that time. */
		planId: uuid('plan_id').references(() => plans.id, { onDelete: 'set null' }),
		planName: text('plan_name'),
		months: integer('months').notNull(),
		/** The taxable value: the plan's price after its discount, before GST. */
		pricePaise: integer('price_paise').notNull(),
		/** What the plan's discount took off its price. */
		discountPaise: integer('discount_paise').notNull().default(0),
		gstRateBp: integer('gst_rate_bp').notNull().default(1800),
		gstPaise: integer('gst_paise').notNull(),
		totalPaise: integer('total_paise').notNull(),
		status: subscriptionStatus('status').notNull().default('awaiting_payment'),
		/** Shown on the payment email and put in the UPI note, e.g. SK-KAVERI-7F3K. */
		paymentReference: text('payment_reference').notNull(),
		/** The UPI transaction ID (UTR) the team entered when confirming. */
		upiTransactionId: text('upi_transaction_id'),
		paidAt: timestamp('paid_at', { withTimezone: true }),
		startsAt: timestamp('starts_at', { withTimezone: true }),
		endsAt: timestamp('ends_at', { withTimezone: true }),
		confirmedByPlatformUserId: uuid('confirmed_by_platform_user_id').references(
			() => platformUsers.id,
			{ onDelete: 'set null' }
		),
		createdByPlatformUserId: uuid('created_by_platform_user_id').references(
			() => platformUsers.id,
			{ onDelete: 'set null' }
		),
		createdAt: createdAt()
	},
	(t) => [
		unique('subscriptions_payment_reference_key').on(t.paymentReference),
		// One UPI transaction can confirm only one subscription.
		unique('subscriptions_upi_transaction_id_key').on(t.upiTransactionId),
		index('subscriptions_store_idx').on(t.storeId, t.createdAt),
		// One payment waiting per store: onboarding or a renewal, never two.
		uniqueIndex('subscriptions_one_awaiting_per_store')
			.on(t.storeId)
			.where(sql`${t.status} = 'awaiting_payment'`)
	]
);

/** SymphoKart's details as printed on an invoice, copied when it is issued. */
export type InvoiceSeller = {
	legalName: string;
	gstin: string;
	address: string;
	stateCode: string;
};

/** The merchant's details as printed on an invoice, copied when it is issued. */
export type InvoiceBuyer = {
	storeName: string;
	/** Business name from the merchant's setup, else the owner's name. */
	name: string;
	contactName: string;
	email: string;
	phone: string | null;
	gstin: string | null;
	address: string | null;
	stateCode: string | null;
};

/**
 * SymphoKart's GST invoices to merchants, one per paid subscription. Issued
 * when the team confirms the payment and never edited afterwards: seller and
 * buyer details are copies from that moment. Numbered SK/26-27/00001, one
 * series per financial year (GST rule 46).
 */
export const subscriptionInvoices = pgTable(
	'subscription_invoices',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		number: text('number').notNull(),
		financialYear: text('financial_year').notNull(),
		storeId: uuid('store_id')
			.notNull()
			.references(() => stores.id, { onDelete: 'restrict' }),
		subscriptionId: uuid('subscription_id')
			.notNull()
			.references(() => subscriptions.id, { onDelete: 'restrict' }),
		issuedAt: timestamp('issued_at', { withTimezone: true }).notNull(),
		seller: jsonb('seller').$type<InvoiceSeller>().notNull(),
		buyer: jsonb('buyer').$type<InvoiceBuyer>().notNull(),
		/** GST state code of the place of supply: the merchant's state, else SymphoKart's. */
		placeOfSupply: text('place_of_supply').notNull(),
		sacCode: text('sac_code').notNull(),
		description: text('description').notNull(),
		periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
		periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
		/** 1800 = 18%. */
		gstRateBp: integer('gst_rate_bp').notNull(),
		/** Discount already taken off before the taxable value. */
		discountPaise: integer('discount_paise').notNull().default(0),
		taxablePaise: integer('taxable_paise').notNull(),
		cgstPaise: integer('cgst_paise').notNull(),
		sgstPaise: integer('sgst_paise').notNull(),
		igstPaise: integer('igst_paise').notNull(),
		totalPaise: integer('total_paise').notNull(),
		paymentReference: text('payment_reference').notNull(),
		upiTransactionId: text('upi_transaction_id'),
		/** Random key in the merchant's link to view the invoice without signing in. */
		viewKey: text('view_key').notNull(),
		emailedAt: timestamp('emailed_at', { withTimezone: true }),
		createdAt: createdAt()
	},
	(t) => [
		unique('subscription_invoices_number_key').on(t.number),
		unique('subscription_invoices_subscription_key').on(t.subscriptionId),
		index('subscription_invoices_store_idx').on(t.storeId, t.issuedAt),
		index('subscription_invoices_issued_idx').on(t.issuedAt)
	]
);

export type SubscriptionInvoice = typeof subscriptionInvoices.$inferSelect;

/** Last number used per series, e.g. ("invoice", "2026-27") → 12. */
export const billingCounters = pgTable(
	'billing_counters',
	{
		name: text('name').notNull(),
		financialYear: text('financial_year').notNull(),
		value: integer('value').notNull()
	},
	(t) => [primaryKey({ name: 'billing_counters_pkey', columns: [t.name, t.financialYear] })]
);

// ---------------------------------------------------------------------------
// Support access (core rule 5): the SymphoKart team looks inside a store only
// after the store owner approves, read-only, for a limited time, and every
// page viewed is written to the audit log.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Support tickets: merchants raise them from Help in their admin, the
// SymphoKart team answers in Sympho Admin → Tickets. A ticket holds only
// what the merchant writes in it; to look inside the store the team asks
// for support access from the ticket.
// ---------------------------------------------------------------------------

export const ticketStatus = pgEnum('ticket_status', ['open', 'answered', 'resolved']);
export const ticketPriority = pgEnum('ticket_priority', ['low', 'normal', 'high', 'urgent']);
export const ticketCategory = pgEnum('ticket_category', [
	'orders',
	'payments',
	'products',
	'storefront',
	'billing',
	'account',
	'other'
]);

export const supportTickets = pgTable(
	'support_tickets',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		/** Shown as T-1001. One series for the whole platform. */
		number: integer('number').notNull().generatedAlwaysAsIdentity({ startWith: 1001 }),
		storeId: uuid('store_id')
			.notNull()
			.references(() => stores.id, { onDelete: 'cascade' }),
		subject: text('subject').notNull(),
		category: ticketCategory('category').notNull().default('other'),
		/** open: waiting for the team · answered: waiting for the merchant · resolved. */
		status: ticketStatus('status').notNull().default('open'),
		priority: ticketPriority('priority').notNull().default('normal'),
		createdByMerchantUserId: uuid('created_by_merchant_user_id').notNull(),
		assignedPlatformUserId: uuid('assigned_platform_user_id').references(() => platformUsers.id, {
			onDelete: 'set null'
		}),
		createdAt: createdAt(),
		lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
		resolvedAt: timestamp('resolved_at', { withTimezone: true }),
		/** When someone at the store last opened the ticket: a resolution after it is "new" in Help. */
		merchantSeenAt: timestamp('merchant_seen_at', { withTimezone: true })
	},
	(t) => [
		unique('support_tickets_number_key').on(t.number),
		unique('support_tickets_store_id_key').on(t.storeId, t.id),
		foreignKey({
			name: 'support_tickets_author_fk',
			columns: [t.storeId, t.createdByMerchantUserId],
			foreignColumns: [merchantUsers.storeId, merchantUsers.id]
		}).onDelete('cascade'),
		index('support_tickets_store_idx').on(t.storeId, t.lastMessageAt),
		index('support_tickets_status_idx').on(t.status, t.lastMessageAt)
	]
);

export const ticketAuthor = pgEnum('ticket_author', ['merchant', 'platform']);

export const ticketMessages = pgTable(
	'ticket_messages',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id').notNull(),
		ticketId: uuid('ticket_id').notNull(),
		authorType: ticketAuthor('author_type').notNull(),
		/** No FKs on the authors: a message stays if the account is removed. */
		merchantUserId: uuid('merchant_user_id'),
		platformUserId: uuid('platform_user_id'),
		body: text('body').notNull(),
		createdAt: createdAt()
	},
	(t) => [
		foreignKey({
			name: 'ticket_messages_ticket_fk',
			columns: [t.storeId, t.ticketId],
			foreignColumns: [supportTickets.storeId, supportTickets.id]
		}).onDelete('cascade'),
		index('ticket_messages_ticket_idx').on(t.storeId, t.ticketId, t.createdAt)
	]
);

export const supportRequestStatus = pgEnum('support_request_status', [
	'pending',
	'approved',
	'declined',
	'cancelled',
	'ended'
]);

export const supportAccessRequests = pgTable(
	'support_access_requests',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		storeId: uuid('store_id')
			.notNull()
			.references(() => stores.id, { onDelete: 'cascade' }),
		/** The team member who asked. */
		platformUserId: uuid('platform_user_id')
			.notNull()
			.references(() => platformUsers.id, { onDelete: 'cascade' }),
		/** The ticket the request was made from. */
		ticketId: uuid('ticket_id').references(() => supportTickets.id, { onDelete: 'set null' }),
		reason: text('reason').notNull(),
		/** How long access lasts once approved. */
		durationHours: smallint('duration_hours').notNull(),
		status: supportRequestStatus('status').notNull().default('pending'),
		createdAt: createdAt(),
		decidedAt: timestamp('decided_at', { withTimezone: true }),
		/** The store owner who approved or declined (no FK: kept if the account goes). */
		decidedByMerchantUserId: uuid('decided_by_merchant_user_id'),
		declineReason: text('decline_reason'),
		/** Set on approval: decidedAt + durationHours. */
		expiresAt: timestamp('expires_at', { withTimezone: true }),
		/** When access was ended early, by either side. */
		endedAt: timestamp('ended_at', { withTimezone: true })
	},
	(t) => [
		check('support_access_requests_duration_check', sql`${t.durationHours} between 1 and 72`),
		index('support_access_requests_store_idx').on(t.storeId, t.createdAt),
		index('support_access_requests_created_idx').on(t.createdAt)
	]
);

/**
 * A support viewer's session on one store's admin host (cookie sk_support).
 * Created when a team member opens an approved request; the token travels
 * once in the redirect URL and must be claimed within a minute.
 */
export const supportSessions = pgTable(
	'support_sessions',
	{
		/** SHA-256 of the session token. */
		id: text('id').primaryKey(),
		requestId: uuid('request_id')
			.notNull()
			.references(() => supportAccessRequests.id, { onDelete: 'cascade' }),
		storeId: uuid('store_id')
			.notNull()
			.references(() => stores.id, { onDelete: 'cascade' }),
		platformUserId: uuid('platform_user_id')
			.notNull()
			.references(() => platformUsers.id, { onDelete: 'cascade' }),
		createdAt: createdAt(),
		claimedAt: timestamp('claimed_at', { withTimezone: true })
	},
	(t) => [index('support_sessions_request_idx').on(t.requestId)]
);

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

export const actorType = pgEnum('actor_type', ['platform', 'merchant', 'customer', 'system']);

/**
 * Who did what, when. store_id is null for platform-wide events.
 * Never put secrets, tokens, passwords or gateway keys in `metadata`.
 */
export const auditLog = pgTable(
	'audit_log',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		storeId: uuid('store_id').references(() => stores.id, { onDelete: 'set null' }),
		actorType: actorType('actor_type').notNull(),
		actorId: uuid('actor_id'),
		action: text('action').notNull(),
		metadata: jsonb('metadata').$type<Record<string, unknown>>(),
		createdAt: createdAt()
	},
	(t) => [
		index('audit_log_store_created_idx').on(t.storeId, t.createdAt),
		index('audit_log_created_idx').on(t.createdAt)
	]
);

export type PlatformUser = typeof platformUsers.$inferSelect;
export type Store = typeof stores.$inferSelect;
export type MerchantUser = typeof merchantUsers.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type StoreStatus = (typeof storeStatus.enumValues)[number];
