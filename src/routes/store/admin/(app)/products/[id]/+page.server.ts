import { error, fail, redirect } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { categoryOptions } from '$lib/server/commerce/categories';
import {
	deleteProduct,
	getProduct,
	hsnRatesInUse,
	saveProduct,
	setProductStatus
} from '$lib/server/commerce/products';
import { isFeatured, setFeatured } from '$lib/server/storefront/home';
import { canAccess } from '$lib/identity/merchant-access';
import { getProfile } from '$lib/server/tenant/profile';
import { aiWriterStatus } from '$lib/server/ai/writer';
import {
	addImages,
	deleteImage,
	listImages,
	makeMainImage,
	setImageAlt,
	type UploadFile
} from '$lib/server/commerce/images';
import { productLinks } from '$lib/server/flow/catalog';
import { storageMode } from '$lib/server/storage/objects';
import { imageFileProblem, MAX_IMAGES_PER_PRODUCT, sniffImage } from '$lib/commerce/images';
import {
	PRODUCT_STATUSES,
	readProductForm,
	toDraft,
	validateProduct,
	type ProductStatus
} from '$lib/commerce/product-input';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	const { store, user } = requireMerchant(locals);
	// Always looked up together with this store's id: another store's product is a 404.
	const found = UUID.test(params.id) ? await getProduct(store.id, params.id) : null;
	if (!found) error(404, 'This product does not exist.');
	const canFeature = canAccess(user.access, 'storefront');
	const [categories, profile, images, ai, hsnRates, featured] = await Promise.all([
		categoryOptions(store.id),
		getProfile(store.id),
		listImages(store.id, params.id),
		aiWriterStatus(store.id),
		hsnRatesInUse(store.id),
		canFeature ? isFeatured(store.id, params.id) : null
	]);
	return {
		// The writer drafts text; a read-only support viewer cannot use it.
		ai: locals.supportViewer ? null : ai,
		images,
		storage: storageMode(),
		maxImages: MAX_IMAGES_PER_PRODUCT,
		product: {
			id: found.product.id,
			name: found.product.name,
			status: found.product.status,
			updatedAt: found.product.updatedAt
		},
		links: productLinks(found.product, store.status === 'live', user.access),
		draft: toDraft(found.product, found.variants),
		categories,
		pricesIncludeGst: profile?.pricesIncludeGst ?? true,
		hsnRates,
		// null: this person does not arrange the home page (Catalog staff).
		featured
	};
};

export const actions: Actions = {
	save: async ({ request, locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (!UUID.test(params.id)) error(404, 'This product does not exist.');
		const form = await request.formData();
		const draft = readProductForm(form);
		const { value, errors } = validateProduct(draft);
		if (!value) return fail(400, { values: draft, errors });

		const result = await saveProduct(store.id, user.id, params.id, value);
		if (!result.ok) return fail(400, { values: draft, errors: result.errors });
		if (canAccess(user.access, 'storefront') && form.has('featuredShown')) {
			const featured = await setFeatured(
				store.id,
				user.id,
				params.id,
				form.get('featured') === 'on'
			);
			if (!featured.ok) return { saved: true, featuredError: featured.error };
		}
		return { saved: true };
	},

	status: async ({ request, locals, params }) => {
		const { store, user } = requireMerchant(locals);
		const status = String((await request.formData()).get('status') ?? '');
		if (!UUID.test(params.id) || !(PRODUCT_STATUSES as readonly string[]).includes(status))
			return fail(400, { message: 'Choose a valid status.' });
		await setProductStatus(store.id, user.id, params.id, status as ProductStatus);
		return {
			done: {
				active: 'Active. Shoppers can buy it once your store is open.',
				draft: 'Saved as a draft. Shoppers cannot see it.',
				archived: 'Archived. Shoppers no longer see it.'
			}[status as ProductStatus]
		};
	},

	uploadImages: async ({ request, locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (!UUID.test(params.id)) error(404, 'This product does not exist.');
		if (storageMode() === 'off')
			return fail(503, {
				imageError: 'Photo uploads are not available yet. Please contact SymphoKart support.'
			});

		const files = (await request.formData())
			.getAll('images')
			.filter((f): f is File => f instanceof File && f.size > 0);
		if (!files.length) return fail(400, { imageError: 'Choose one or more photos to upload.' });
		if (files.length > MAX_IMAGES_PER_PRODUCT)
			return fail(400, { imageError: `Upload up to ${MAX_IMAGES_PER_PRODUCT} photos at a time.` });

		const uploads: UploadFile[] = [];
		for (const f of files) {
			const bytes = new Uint8Array(await f.arrayBuffer());
			const kind = sniffImage(bytes);
			const problem = imageFileProblem(f.name, f.size, kind);
			if (problem) return fail(400, { imageError: problem });
			uploads.push({ bytes, kind: kind! });
		}
		const result = await addImages(store.id, user.id, params.id, uploads);
		if (!result.ok) return fail(400, { imageError: result.error });
		return { imagesAdded: result.added };
	},

	mainImage: async ({ request, locals }) => {
		const { store } = requireMerchant(locals);
		const imageId = String((await request.formData()).get('imageId') ?? '');
		if (UUID.test(imageId)) await makeMainImage(store.id, imageId);
		return { imageUpdated: true };
	},

	imageAlt: async ({ request, locals }) => {
		const { store } = requireMerchant(locals);
		const form = await request.formData();
		const imageId = String(form.get('imageId') ?? '');
		const alt = String(form.get('alt') ?? '')
			.trim()
			.slice(0, 200);
		if (UUID.test(imageId)) await setImageAlt(store.id, imageId, alt);
		return { imageUpdated: true };
	},

	deleteImage: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const imageId = String((await request.formData()).get('imageId') ?? '');
		if (UUID.test(imageId)) await deleteImage(store.id, user.id, imageId);
		return { imageUpdated: true };
	},

	delete: async ({ locals, params }) => {
		const { store, user } = requireMerchant(locals);
		if (UUID.test(params.id)) await deleteProduct(store.id, user.id, params.id);
		redirect(303, '/admin/products?deleted=1');
	}
};
