import { fail } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	getBillingSettings,
	missingForInvoices,
	parseSettingsForm,
	saveBillingSettings
} from '$lib/server/billing/settings';
import { DEMO_UPI_ID } from '$lib/server/billing/subscriptions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const settings = await getBillingSettings();
	return {
		settings,
		missing: missingForInvoices(settings),
		/** Used for the QR when no UPI ID is saved here. */
		envUpiId: env.SYMPHOKART_UPI_ID?.trim() || null,
		/** Only `npm run dev` falls back to the demo ID. */
		demoUpiId: dev ? DEMO_UPI_ID : null
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const { values, errors } = parseSettingsForm(await request.formData());
		if (Object.keys(errors).length) return fail(400, { values, errors });
		await saveBillingSettings(values, user.id);
		return { saved: true };
	}
};
