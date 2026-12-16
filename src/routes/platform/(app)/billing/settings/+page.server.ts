import { fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	getBillingSettings,
	missingForInvoices,
	parseSettingsForm,
	saveBillingSettings
} from '$lib/server/billing/settings';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const settings = await getBillingSettings();
	return {
		settings,
		missing: missingForInvoices(settings)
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
