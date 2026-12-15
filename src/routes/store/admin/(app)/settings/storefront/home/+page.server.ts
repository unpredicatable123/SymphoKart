import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	getHome,
	pickableProducts,
	removeHeroImage,
	saveHome,
	setHeroImage
} from '$lib/server/storefront/home';
import { imageFileProblem, sniffImage } from '$lib/commerce/images';
import { readHomeForm } from '$lib/storefront/home';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [home, products] = await Promise.all([getHome(store.id), pickableProducts(store.id)]);
	return { home, products };
};

export const actions: Actions = {
	save: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const { value, errors } = readHomeForm(await request.formData());
		if (errors.length) return fail(400, { errors });
		// Featured products must be this store's own.
		const own = new Set((await pickableProducts(store.id)).map((p) => p.id));
		for (const s of value.sections)
			if (s.productIds) s.productIds = s.productIds.filter((id) => own.has(id));
		await saveHome(store.id, user.id, value);
		return { saved: true };
	},

	heroUpload: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const file = (await request.formData()).get('image');
		if (!(file instanceof File) || file.size === 0)
			return fail(400, { heroError: 'Choose a photo to upload.' });
		const bytes = new Uint8Array(await file.arrayBuffer());
		const kind = sniffImage(bytes);
		const problem = imageFileProblem(file.name, file.size, kind);
		if (problem) return fail(400, { heroError: problem });
		const result = await setHeroImage(store.id, user.id, { bytes, kind: kind! });
		if (!result.ok) return fail(500, { heroError: result.error });
		return { heroSaved: true };
	},

	heroRemove: async ({ locals }) => {
		const { store, user } = requireMerchant(locals);
		await removeHeroImage(store.id, user.id);
		return { heroSaved: true };
	}
};
