import { fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { categoryOptions } from '$lib/server/commerce/categories';
import { saveProduct } from '$lib/server/commerce/products';
import { getProfile } from '$lib/server/tenant/profile';
import { aiWriterStatus } from '$lib/server/ai/writer';
import { emptyDraft, readProductForm, validateProduct } from '$lib/commerce/product-input';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [categories, profile, ai] = await Promise.all([
		categoryOptions(store.id),
		getProfile(store.id),
		aiWriterStatus(store.id)
	]);
	return {
		categories,
		ai: locals.supportViewer ? null : ai,
		pricesIncludeGst: profile?.pricesIncludeGst ?? true,
		draft: emptyDraft()
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const draft = readProductForm(await request.formData());
		const { value, errors } = validateProduct(draft);
		if (!value) return fail(400, { values: draft, errors });

		const result = await saveProduct(store.id, user.id, null, value);
		if (!result.ok) return fail(400, { values: draft, errors: result.errors });
		redirect(303, `/admin/products/${result.id}?saved=new`);
	}
};
