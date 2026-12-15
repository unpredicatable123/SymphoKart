/**
 * The merchant's own Razorpay account (core rule 4: the platform never
 * touches the money). Phase 1 connects and verifies the keys; Phase 2 uses
 * them for checkout and webhooks.
 *
 * Every function takes the store id from locals.store. The key secret is
 * encrypted at rest, decrypted only on the server when needed, and never
 * logged or returned to a page.
 */
import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { storePaymentGateways } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { decryptSecret, encryptSecret } from './secrets';

const PROVIDER = 'razorpay';

/** rzp_test_XXXXXXXXXXXXXX or rzp_live_XXXXXXXXXXXXXX */
export const KEY_ID = /^rzp_(test|live)_[A-Za-z0-9]{10,32}$/;

export const modeOfKeyId = (keyId: string) =>
	keyId.startsWith('rzp_live_') ? ('live' as const) : ('test' as const);

/** What a page may see about the connection: never the secret. */
export async function getRazorpayConnection(storeId: string) {
	const [row] = await db
		.select({
			keyId: storePaymentGateways.keyId,
			mode: storePaymentGateways.mode,
			verifiedAt: storePaymentGateways.verifiedAt,
			updatedAt: storePaymentGateways.updatedAt,
			hasWebhookSecret: sql<boolean>`${storePaymentGateways.webhookSecretEnc} is not null`
		})
		.from(storePaymentGateways)
		.where(
			and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.provider, PROVIDER))
		)
		.limit(1);
	return row ?? null;
}

export type VerifyResult = 'ok' | 'invalid' | 'unreachable';

/**
 * Checks the key pair against Razorpay with a read-only call (list one
 * order). Nothing is created in the merchant's account.
 */
export async function verifyRazorpayKeys(keyId: string, keySecret: string): Promise<VerifyResult> {
	try {
		const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
			headers: {
				Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`
			},
			signal: AbortSignal.timeout(10_000)
		});
		if (res.ok) return 'ok';
		if (res.status === 401 || res.status === 400) return 'invalid';
		return 'unreachable';
	} catch {
		return 'unreachable';
	}
}

export async function saveRazorpayConnection(
	storeId: string,
	merchantUserId: string,
	keyId: string,
	keySecret: string
) {
	const now = new Date();
	const values = {
		mode: modeOfKeyId(keyId),
		keyId,
		keySecretEnc: encryptSecret(keySecret, storeId, PROVIDER),
		verifiedAt: now,
		connectedByMerchantUserId: merchantUserId,
		updatedAt: now
	};
	await db.batch([
		db
			.insert(storePaymentGateways)
			.values({ storeId, provider: PROVIDER, ...values })
			.onConflictDoUpdate({
				target: [storePaymentGateways.storeId, storePaymentGateways.provider],
				set: values
			}),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId: merchantUserId,
			action: 'payment.razorpay_connected',
			// The key id is public; the secret never goes in the audit log.
			metadata: { keyId, mode: values.mode }
		})
	]);
}

export async function disconnectRazorpay(storeId: string, merchantUserId: string) {
	await db.batch([
		db
			.delete(storePaymentGateways)
			.where(
				and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.provider, PROVIDER))
			),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId: merchantUserId,
			action: 'payment.razorpay_disconnected'
		})
	]);
}

const WEBHOOK_PURPOSE = 'razorpay_webhook';

/** Saves (or clears, with null) the webhook signing secret the merchant chose in Razorpay. */
export async function saveRazorpayWebhookSecret(
	storeId: string,
	merchantUserId: string,
	secret: string | null
) {
	await db.batch([
		db
			.update(storePaymentGateways)
			.set({
				webhookSecretEnc: secret ? encryptSecret(secret, storeId, WEBHOOK_PURPOSE) : null,
				updatedAt: new Date()
			})
			.where(
				and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.provider, PROVIDER))
			),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId: merchantUserId,
			action: secret ? 'payment.webhook_secret_saved' : 'payment.webhook_secret_cleared'
		})
	]);
}

// ---------------------------------------------------------------------------
// Checkout (Phase 2). Server only: secrets are decrypted here and used for
// one request to Razorpay, never returned or logged.
// ---------------------------------------------------------------------------

type Credentials = { keyId: string; keySecret: string; mode: 'test' | 'live' };

async function credentials(storeId: string): Promise<Credentials | null> {
	const [row] = await db
		.select({
			keyId: storePaymentGateways.keyId,
			keySecretEnc: storePaymentGateways.keySecretEnc,
			mode: storePaymentGateways.mode
		})
		.from(storePaymentGateways)
		.where(
			and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.provider, PROVIDER))
		)
		.limit(1);
	if (!row) return null;
	return {
		keyId: row.keyId,
		keySecret: decryptSecret(row.keySecretEnc, storeId, PROVIDER),
		mode: row.mode
	};
}

const basic = (c: Credentials) =>
	`Basic ${Buffer.from(`${c.keyId}:${c.keySecret}`).toString('base64')}`;

/** Public checkout details: the key id and mode, never the secret. */
export async function checkoutKey(storeId: string) {
	const c = await getRazorpayConnection(storeId);
	return c ? { keyId: c.keyId, mode: c.mode } : null;
}

export type RazorpayOrderResult =
	{ ok: true; razorpayOrderId: string; keyId: string } | { ok: false; error: string };

/** Creates the order in the merchant's own Razorpay account (core rule 4). */
export async function createRazorpayOrder(
	storeId: string,
	o: { amountPaise: number; receipt: string; orderId: string }
): Promise<RazorpayOrderResult> {
	const c = await credentials(storeId);
	if (!c) return { ok: false, error: 'This store cannot take payments right now.' };
	try {
		const res = await fetch('https://api.razorpay.com/v1/orders', {
			method: 'POST',
			headers: { Authorization: basic(c), 'Content-Type': 'application/json' },
			body: JSON.stringify({
				amount: o.amountPaise,
				currency: 'INR',
				receipt: o.receipt,
				// Read back by the webhook to find the order in this store.
				notes: { symphokart_order_id: o.orderId, symphokart_store_id: storeId }
			}),
			signal: AbortSignal.timeout(15_000)
		});
		if (!res.ok) {
			// Status only: the body may echo request details.
			console.error(`Razorpay order create failed for store ${storeId}: HTTP ${res.status}`);
			return { ok: false, error: 'The payment could not be started. Please try again.' };
		}
		const body = (await res.json()) as { id?: string };
		if (!body.id)
			return { ok: false, error: 'The payment could not be started. Please try again.' };
		return { ok: true, razorpayOrderId: body.id, keyId: c.keyId };
	} catch {
		return { ok: false, error: 'Could not reach the payment gateway. Please try again.' };
	}
}

function safeEqualHex(a: string, b: string) {
	const x = Buffer.from(a);
	const y = Buffer.from(b);
	return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout handler signature: HMAC-SHA256(order_id|payment_id) with the key secret. */
export async function verifyPaymentSignature(
	storeId: string,
	razorpayOrderId: string,
	razorpayPaymentId: string,
	signature: string
): Promise<boolean> {
	const c = await credentials(storeId);
	if (!c) return false;
	const expected = createHmac('sha256', c.keySecret)
		.update(`${razorpayOrderId}|${razorpayPaymentId}`)
		.digest('hex');
	return safeEqualHex(expected, signature);
}

export type PaymentState = 'captured' | 'pending' | 'failed';

/**
 * Makes sure an authorised payment is captured, so the money actually
 * reaches the merchant (an uncaptured payment is refunded by Razorpay after
 * a few days). Returns what the payment is now.
 */
export async function ensureCaptured(
	storeId: string,
	razorpayPaymentId: string,
	o: { amountPaise: number; razorpayOrderId: string }
): Promise<PaymentState> {
	const c = await credentials(storeId);
	if (!c) return 'pending';
	const id = encodeURIComponent(razorpayPaymentId);
	try {
		const res = await fetch(`https://api.razorpay.com/v1/payments/${id}`, {
			headers: { Authorization: basic(c) },
			signal: AbortSignal.timeout(15_000)
		});
		if (!res.ok) return 'pending';
		const p = (await res.json()) as {
			status?: string;
			amount?: number;
			order_id?: string;
			currency?: string;
		};
		// The payment must be for this order and the full amount.
		if (p.order_id !== o.razorpayOrderId || p.amount !== o.amountPaise || p.currency !== 'INR')
			return 'failed';
		if (p.status === 'captured') return 'captured';
		if (p.status === 'failed') return 'failed';
		if (p.status !== 'authorized') return 'pending';

		const cap = await fetch(`https://api.razorpay.com/v1/payments/${id}/capture`, {
			method: 'POST',
			headers: { Authorization: basic(c), 'Content-Type': 'application/json' },
			body: JSON.stringify({ amount: o.amountPaise, currency: 'INR' }),
			signal: AbortSignal.timeout(15_000)
		});
		if (cap.ok) return 'captured';
		// Captured meanwhile by Razorpay's auto-capture: check again.
		const again = await fetch(`https://api.razorpay.com/v1/payments/${id}`, {
			headers: { Authorization: basic(c) },
			signal: AbortSignal.timeout(15_000)
		});
		const p2 = again.ok ? ((await again.json()) as { status?: string }) : null;
		return p2?.status === 'captured' ? 'captured' : 'pending';
	} catch {
		return 'pending';
	}
}

/**
 * Webhook signature: HMAC-SHA256 of the raw body with the webhook secret.
 * False when the store has not saved a webhook secret.
 */
export async function verifyWebhookSignature(
	storeId: string,
	rawBody: string,
	signature: string
): Promise<boolean> {
	const [row] = await db
		.select({ enc: storePaymentGateways.webhookSecretEnc })
		.from(storePaymentGateways)
		.where(
			and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.provider, PROVIDER))
		)
		.limit(1);
	if (!row?.enc) return false;
	const secret = decryptSecret(row.enc, storeId, WEBHOOK_PURPOSE);
	const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
	return safeEqualHex(expected, signature);
}

// ---------------------------------------------------------------------------
// Refunds (Phase 3): sent from the merchant's own account, like payments
// ---------------------------------------------------------------------------

export type RazorpayRefund = {
	id: string;
	status: 'pending' | 'processed' | 'failed';
	amount: number;
	notes?: Record<string, string>;
};

export type RefundCallResult =
	| { ok: true; refund: RazorpayRefund }
	/** Razorpay said no: nothing was refunded. */
	| { ok: false; rejected: true; error: string }
	/** No clear answer (timeout, outage): the refund may or may not exist. */
	| { ok: false; rejected: false; error: string };

function asRefund(body: unknown): RazorpayRefund | null {
	const r = body as Partial<RazorpayRefund> | null;
	if (!r?.id || typeof r.amount !== 'number') return null;
	const status = r.status === 'processed' || r.status === 'failed' ? r.status : 'pending';
	return { id: r.id, status, amount: r.amount, notes: r.notes };
}

/**
 * Refunds part or all of a captured payment. Our refund id goes into the
 * notes, so a refund whose answer was lost can be found again.
 */
export async function createRazorpayRefund(
	storeId: string,
	razorpayPaymentId: string,
	r: { amountPaise: number; refundId: string }
): Promise<RefundCallResult> {
	const c = await credentials(storeId);
	if (!c) return { ok: false, rejected: true, error: 'Razorpay is not connected.' };
	try {
		const res = await fetch(
			`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}/refund`,
			{
				method: 'POST',
				headers: { Authorization: basic(c), 'Content-Type': 'application/json' },
				body: JSON.stringify({
					amount: r.amountPaise,
					speed: 'normal',
					notes: { symphokart_refund_id: r.refundId, symphokart_store_id: storeId }
				}),
				signal: AbortSignal.timeout(20_000)
			}
		);
		if (res.ok) {
			const refund = asRefund(await res.json());
			return refund
				? { ok: true, refund }
				: { ok: false, rejected: false, error: 'Razorpay sent an unexpected answer.' };
		}
		if (res.status === 401)
			return {
				ok: false,
				rejected: true,
				error: 'Razorpay did not accept your API keys. Check them in Settings → Payments.'
			};
		if (res.status >= 400 && res.status < 500) {
			// Razorpay's description is about the merchant's own payment (e.g. amount too
			// high, payment not captured) and safe to show them. Never logged with the body.
			const body = (await res.json().catch(() => null)) as {
				error?: { description?: string };
			} | null;
			const error = (body?.error?.description ?? 'Razorpay refused the refund.').slice(0, 200);
			return { ok: false, rejected: true, error };
		}
		console.error(`Razorpay refund failed for store ${storeId}: HTTP ${res.status}`);
		return { ok: false, rejected: false, error: 'Razorpay did not answer clearly.' };
	} catch {
		return { ok: false, rejected: false, error: 'Could not reach Razorpay.' };
	}
}

/** A refund's current state; null when Razorpay could not be asked. */
export async function fetchRazorpayRefund(
	storeId: string,
	razorpayRefundId: string
): Promise<RazorpayRefund | null> {
	const c = await credentials(storeId);
	if (!c) return null;
	try {
		const res = await fetch(
			`https://api.razorpay.com/v1/refunds/${encodeURIComponent(razorpayRefundId)}`,
			{ headers: { Authorization: basic(c) }, signal: AbortSignal.timeout(15_000) }
		);
		return res.ok ? asRefund(await res.json()) : null;
	} catch {
		return null;
	}
}

/**
 * Looks for a refund we started but never heard back about, by the refund
 * id in its notes. 'none' means Razorpay answered and there is no such refund.
 */
export async function findRazorpayRefund(
	storeId: string,
	razorpayPaymentId: string,
	refundId: string
): Promise<RazorpayRefund | 'none' | null> {
	const c = await credentials(storeId);
	if (!c) return null;
	try {
		const res = await fetch(
			`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}/refunds?count=100`,
			{ headers: { Authorization: basic(c) }, signal: AbortSignal.timeout(15_000) }
		);
		if (!res.ok) return null;
		const body = (await res.json()) as { items?: unknown[] };
		for (const item of body.items ?? []) {
			const r = asRefund(item);
			if (r?.notes?.symphokart_refund_id === refundId) return r;
		}
		return 'none';
	} catch {
		return null;
	}
}
