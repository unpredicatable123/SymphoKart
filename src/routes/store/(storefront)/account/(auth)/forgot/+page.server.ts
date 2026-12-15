import { fail } from '@sveltejs/kit';
import { createPasswordReset } from '$lib/server/identity/customer';
import { requireStore } from '$lib/server/identity/guards';
import { getProfile } from '$lib/server/tenant/profile';
import { storeUrl } from '$lib/server/tenant/urls';
import { sendEmail } from '$lib/server/communication/email';
import { customerPasswordResetEmail } from '$lib/server/communication/templates';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const store = requireStore(locals);
		const email = String((await request.formData()).get('email') ?? '')
			.trim()
			.slice(0, 254);
		if (!email.includes('@')) return fail(400, { email, error: 'Enter your email address.' });

		const reset = await createPasswordReset(store.id, email);
		if (reset) {
			const profile = await getProfile(store.id);
			try {
				await sendEmail(
					customerPasswordResetEmail({
						storeName: store.name,
						storeUrl: storeUrl(url, store.slug),
						replyTo: profile?.supportEmail ?? null,
						to: reset.user.email,
						name: reset.user.name,
						resetUrl: storeUrl(url, store.slug, `/account/reset/${reset.token}`)
					})
				);
			} catch (err) {
				console.error('Customer reset email failed:', err instanceof Error ? err.message : err);
			}
		}
		// The same answer either way, so this page does not reveal who has an account.
		return { sent: true, email };
	}
};
