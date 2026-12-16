import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import { isUniqueViolation } from '$lib/server/db';
import { isSlugTaken, isStoreNameTaken } from '$lib/server/tenant/stores';
import { signupLimit, signupOffer, signUpMerchant } from '$lib/server/tenant/signup';
import { findActivePlan } from '$lib/server/billing/plans';
import { slugProblem } from '$lib/tenant/host';
import { DEFAULT_COUNTRY, findCountry, normalisePhone, phoneHint } from '$lib/phone';
import type { Actions, PageServerLoad } from './$types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Field = 'storeName' | 'slug' | 'ownerName' | 'ownerEmail' | 'ownerPhone' | 'plan';
type Errors = Partial<Record<Field, string>>;

export const load: PageServerLoad = async ({ url }) => {
	const offer = await signupOffer();
	const wanted = url.searchParams.get('plan');
	return {
		...offer,
		rootDomain: env.PUBLIC_ROOT_DOMAIN || 'localhost',
		chosen: offer.plans.find((p) => p.id === wanted)?.id ?? null
	};
};

export const actions: Actions = {
	default: async (event) => {
		const { request, url } = event;
		const form = await request.formData();
		const text = (key: string, max: number) =>
			String(form.get(key) ?? '')
				.trim()
				.slice(0, max);

		const values = {
			storeName: text('storeName', 200).replace(/\s+/g, ' '),
			slug: text('slug', 60).toLowerCase(),
			ownerName: text('ownerName', 120),
			ownerEmail: text('ownerEmail', 254).toLowerCase(),
			ownerCountry: text('ownerCountry', 2) || DEFAULT_COUNTRY,
			ownerPhone: text('ownerPhone', 30),
			plan: text('plan', 40)
		};

		// A field people never see: only bots fill it in.
		if (text('website', 200)) {
			return fail(400, {
				values,
				errors: {} as Errors,
				message: 'This could not be sent. Please write to us instead.'
			});
		}

		const errors: Errors = {};
		if (values.storeName.length < 2) errors.storeName = 'Enter your store’s name.';
		else if (values.storeName.length > 80) errors.storeName = 'Keep the name under 80 characters.';
		const slugIssue = slugProblem(values.slug);
		if (slugIssue) errors.slug = slugIssue;
		if (values.ownerName.length < 2) errors.ownerName = 'Enter your name.';
		if (!EMAIL.test(values.ownerEmail)) errors.ownerEmail = 'Enter a valid email address.';
		const country = findCountry(values.ownerCountry);
		const phone = country ? normalisePhone(country, values.ownerPhone) : null;
		if (!country) errors.ownerPhone = 'Choose the country of this number.';
		else if (!phone) errors.ownerPhone = phoneHint(country);

		const [plan, nameTaken, slugTaken] = await Promise.all([
			findActivePlan(values.plan),
			errors.storeName ? false : isStoreNameTaken(values.storeName),
			errors.slug ? false : isSlugTaken(values.slug)
		]);
		if (!plan) errors.plan = 'Choose a plan.';
		if (nameTaken) errors.storeName = 'Another store already has this name. Choose another.';
		if (slugTaken) errors.slug = 'This address is taken. Choose another.';
		if (Object.keys(errors).length || !plan || !phone) return fail(400, { values, errors });

		const { open } = await signupOffer();
		let ip: string | null = null;
		try {
			ip = event.getClientAddress();
		} catch {
			// Not known on every host; the other limits still apply.
		}
		const message = open
			? await signupLimit(values.ownerEmail, ip)
			: 'Signup is closed for now. Please write to us.';
		if (message) return fail(429, { values, errors: {} as Errors, message });

		let result;
		try {
			result = await signUpMerchant({ ...values, ownerPhone: phone, plan }, ip, url);
		} catch (err) {
			// Two people chose the same address at the same moment.
			if (isUniqueViolation(err, 'stores_slug_key')) {
				return fail(400, {
					values,
					errors: { slug: 'This address is taken. Choose another.' } as Errors
				});
			}
			throw err;
		}
		redirect(303, `/pay/${result.paymentReference}?new=${result.delivery}`);
	}
};
