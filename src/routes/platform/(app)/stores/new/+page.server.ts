import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { isUniqueViolation } from '$lib/server/db';
import { isSlugTaken, isStoreNameTaken } from '$lib/server/tenant/stores';
import { onboardMerchant } from '$lib/server/tenant/onboarding';
import { upiConfig } from '$lib/server/billing/subscriptions';
import { activePlans, findActivePlan } from '$lib/server/billing/plans';
import { slugProblem } from '$lib/tenant/host';
import { DEFAULT_COUNTRY, findCountry, normalisePhone, phoneHint } from '$lib/phone';
import type { Actions, PageServerLoad } from './$types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Field = 'storeName' | 'slug' | 'ownerName' | 'ownerEmail' | 'ownerPhone' | 'plan';
type Errors = Partial<Record<Field, string>>;

export const load: PageServerLoad = async () => {
	const [upi, plans] = await Promise.all([upiConfig(), activePlans()]);
	return {
		rootDomain: env.PUBLIC_ROOT_DOMAIN || 'localhost',
		upiReady: !!upi,
		upiDemo: upi?.demo ?? false,
		plans
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const user = requirePlatformUser(locals);
		const form = await request.formData();

		const values = {
			storeName: String(form.get('storeName') ?? '').trim(),
			slug: String(form.get('slug') ?? '')
				.trim()
				.toLowerCase(),
			ownerName: String(form.get('ownerName') ?? '').trim(),
			ownerEmail: String(form.get('ownerEmail') ?? '')
				.trim()
				.toLowerCase(),
			ownerCountry: String(form.get('ownerCountry') ?? DEFAULT_COUNTRY),
			ownerPhone: String(form.get('ownerPhone') ?? '').trim(),
			plan: String(form.get('plan') ?? '')
		};

		const errors: Errors = {};
		if (values.storeName.length < 2) errors.storeName = 'Enter the store’s name.';
		if (values.storeName.length > 80) errors.storeName = 'Keep the name under 80 characters.';
		const slugIssue = slugProblem(values.slug);
		if (slugIssue) errors.slug = slugIssue;
		if (values.ownerName.length < 2) errors.ownerName = 'Enter the owner’s name.';
		if (!EMAIL.test(values.ownerEmail)) errors.ownerEmail = 'Enter a valid email address.';
		const country = findCountry(values.ownerCountry);
		const phone = country ? normalisePhone(country, values.ownerPhone) : null;
		if (!country) errors.ownerPhone = 'Choose the country of this number.';
		else if (!phone) errors.ownerPhone = phoneHint(country);
		const plan = await findActivePlan(values.plan);
		if (!plan) errors.plan = 'Choose a subscription plan.';

		if (!errors.storeName && (await isStoreNameTaken(values.storeName))) {
			errors.storeName = 'This store name is already taken. Choose another name.';
		}
		if (!errors.slug && (await isSlugTaken(values.slug))) {
			errors.slug = 'This address is already taken by another store. Choose another.';
		}

		if (Object.keys(errors).length || !plan || !phone) return fail(400, { values, errors });
		if (!(await upiConfig())) {
			return fail(500, {
				values,
				errors: {} as Errors,
				message:
					'Add SymphoKart’s UPI ID in Your account → Billing, so the payment can be requested.'
			});
		}

		let result;
		try {
			result = await onboardMerchant({ ...values, ownerPhone: phone, plan }, user.id, url);
		} catch (err) {
			// A race on the unique slug is the one failure worth explaining.
			if (isUniqueViolation(err, 'stores_slug_key')) {
				return fail(400, {
					values,
					errors: {
						slug: 'This address is already taken by another store. Choose another.'
					} as Errors
				});
			}
			throw err;
		}

		redirect(303, `/stores/${result.storeId}?onboarded=${result.delivery}`);
	}
};
