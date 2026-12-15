import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { isUniqueViolation } from '$lib/server/db';
import { isSlugTaken } from '$lib/server/tenant/stores';
import { onboardMerchant } from '$lib/server/tenant/onboarding';
import { slugProblem } from '$lib/tenant/host';
import type { Actions, PageServerLoad } from './$types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Field = 'storeName' | 'slug' | 'ownerName' | 'ownerEmail';
type Errors = Partial<Record<Field, string>>;

export const load: PageServerLoad = () => ({
	rootDomain: env.PUBLIC_ROOT_DOMAIN || 'localhost'
});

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
				.toLowerCase()
		};

		const errors: Errors = {};
		if (values.storeName.length < 2) errors.storeName = 'Enter the store’s name.';
		if (values.storeName.length > 80) errors.storeName = 'Keep the name under 80 characters.';
		const slugIssue = slugProblem(values.slug);
		if (slugIssue) errors.slug = slugIssue;
		if (values.ownerName.length < 2) errors.ownerName = 'Enter the owner’s name.';
		if (!EMAIL.test(values.ownerEmail)) errors.ownerEmail = 'Enter a valid email address.';

		if (!errors.slug && (await isSlugTaken(values.slug))) {
			errors.slug = 'Another store already uses this address.';
		}

		if (Object.keys(errors).length) return fail(400, { values, errors });

		let result;
		try {
			result = await onboardMerchant(values, user.id, url);
		} catch (err) {
			// A race on the unique slug is the one failure worth explaining.
			if (isUniqueViolation(err, 'stores_slug_key')) {
				return fail(400, {
					values,
					errors: { slug: 'Another store already uses this address.' } as Errors
				});
			}
			throw err;
		}

		redirect(303, `/stores/${result.storeId}?onboarded=${result.delivery}`);
	}
};
