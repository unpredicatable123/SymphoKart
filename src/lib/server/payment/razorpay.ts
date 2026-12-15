/**
 * The merchant's own Razorpay account (core rule 4: the platform never
 * touches the money). Phase 1 connects and verifies the keys; Phase 2 uses
 * them for checkout and webhooks.
 *
 * Every function takes the store id from locals.store. The key secret is
 * encrypted at rest, decrypted only on the server when needed, and never
 * logged or returned to a page.
 */
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { storePaymentGateways } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { encryptSecret } from './secrets';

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
			updatedAt: storePaymentGateways.updatedAt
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
