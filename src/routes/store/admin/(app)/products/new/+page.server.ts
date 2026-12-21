import { fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { categoryOptions } from '$lib/server/commerce/categories';
import { hsnInUse, saveProduct } from '$lib/server/commerce/products';
import { setFeatured } from '$lib/server/storefront/home';
import { canAccess } from '$lib/identity/merchant-access';
import { getProfile } from '$lib/server/tenant/profile';
import { storageMode } from '$lib/server/storage/objects';
import { MAX_IMAGES_PER_PRODUCT } from '$lib/commerce/images';
import { aiWriterStatus } from '$lib/server/ai/writer';
import { emptyDraft, readProductForm, validateProduct } from '$lib/commerce/product-input';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store, user } = requireMerchant(locals);
	const [categories, profile, ai, hsn] = await Promise.all([
		categoryOptions(store.id),
		getProfile(store.id),
		aiWriterStatus(store.id),
		hsnInUse(store.id)
	]);
	return {
		categories,
		ai: locals.supportViewer ? null : ai,
		pricesIncludeGst: profile?.pricesIncludeGst ?? true,
		draft: emptyDraft(),
		storage: storageMode(),
		maxImages: MAX_IMAGES_PER_PRODUCT,
		hsn,
		// The home page is Online store's; Catalog staff do not arrange it.
		featured: canAccess(user.access, 'storefront') ? false : null
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const draft = readProductForm(form);
		const { value, errors } = validateProduct(draft);
		if (!value) return fail(400, { values: draft, errors });

		const result = await saveProduct(store.id, user.id, null, value);
		if (!result.ok) return fail(400, { values: draft, errors: result.errors });
		// Saved either way; a full Featured list only means the tick did not stick.
		const featured =
			form.get('featured') === 'on' && canAccess(user.access, 'storefront')
				? await setFeatured(store.id, user.id, result.id, true)
				: { ok: true as const };
		redirect(303, `/admin/products/${result.id}?saved=new${featured.ok ? '' : '&featured=full'}`);
	}
};
