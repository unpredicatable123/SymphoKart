import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { secretsConfigured } from '$lib/server/payment/secrets';
import {
	disconnectRazorpay,
	getRazorpayConnection,
	KEY_ID,
	saveRazorpayConnection,
	saveRazorpayWebhookSecret,
	verifyRazorpayKeys
} from '$lib/server/payment/razorpay';
import { storeUrl } from '$lib/server/tenant/urls';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	return {
		// Key id, mode and dates only. The secret never leaves the server.
		connection: await getRazorpayConnection(store.id),
		canManage: user.role === 'owner',
		configured: secretsConfigured(),
		webhookUrl: storeUrl(url, store.slug, '/webhooks/razorpay')
	};
};

export const actions: Actions = {
	connect: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		if (user.role !== 'owner')
			return fail(403, { message: 'Only the store owner can change payment settings.' });
		if (!secretsConfigured())
			return fail(500, {
				message: 'Payments cannot be connected yet. Please contact SymphoKart support.'
			});

		const form = await request.formData();
		const keyId = String(form.get('keyId') ?? '').trim();
		const keySecret = String(form.get('keySecret') ?? '').trim();
		// Only the key id is ever sent back to the page.
		const errors: { keyId?: string; keySecret?: string } = {};
		if (!KEY_ID.test(keyId)) errors.keyId = 'Key IDs start with rzp_test_ or rzp_live_.';
		if (keySecret.length < 10 || keySecret.length > 64 || /\s/.test(keySecret))
			errors.keySecret = 'Paste the key secret shown when you generated the key.';
		if (Object.keys(errors).length) return fail(400, { keyId, errors });

		const result = await verifyRazorpayKeys(keyId, keySecret);
		if (result === 'invalid')
			return fail(400, {
				keyId,
				errors: {
					keySecret: 'Razorpay did not accept this key ID and secret. Check both and try again.'
				}
			});
		if (result === 'unreachable')
			return fail(502, {
				keyId,
				message: 'Could not reach Razorpay to check the keys. Try again in a moment.'
			});

		await saveRazorpayConnection(store.id, user.id, keyId, keySecret);
		return { connected: true };
	},

	disconnect: async ({ locals }) => {
		const { store, user } = requireMerchant(locals);
		if (user.role !== 'owner')
			return fail(403, { message: 'Only the store owner can change payment settings.' });
		await disconnectRazorpay(store.id, user.id);
		return { disconnected: true };
	},

	webhook: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		if (user.role !== 'owner')
			return fail(403, { message: 'Only the store owner can change payment settings.' });
		if (!(await getRazorpayConnection(store.id)))
			return fail(400, { message: 'Connect Razorpay first.' });
		const secret = String((await request.formData()).get('webhookSecret') ?? '').trim();
		if (secret.length < 8 || secret.length > 128 || /\s/.test(secret))
			return fail(400, {
				webhookError:
					'Paste the secret you typed when creating the webhook (8 to 128 characters, no spaces).'
			});
		await saveRazorpayWebhookSecret(store.id, user.id, secret);
		return { webhookSaved: true };
	},

	clearWebhook: async ({ locals }) => {
		const { store, user } = requireMerchant(locals);
		if (user.role !== 'owner')
			return fail(403, { message: 'Only the store owner can change payment settings.' });
		await saveRazorpayWebhookSecret(store.id, user.id, null);
		return { webhookCleared: true };
	}
};
