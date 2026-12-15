import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	getHome,
	pickableProducts,
	removeHeroImage,
	saveHome,
	setHeroImage
} from '$lib/server/storefront/home';
import {
	addSlide,
	deleteSlide,
	listSlides,
	moveSlide,
	slideTargets,
	updateSlide
} from '$lib/server/storefront/slides';
import { imageFileProblem, sniffImage } from '$lib/commerce/images';
import { readHomeForm } from '$lib/storefront/home';
import { readSlideForm } from '$lib/storefront/slides';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const [home, products, slides, targets] = await Promise.all([
		getHome(store.id),
		pickableProducts(store.id),
		listSlides(store.id),
		slideTargets(store.id)
	]);
	return { home, products, slides, targets };
};

const UUID = /^[0-9a-f-]{36}$/i;

/** A slide photo from the form: checked from its bytes; null when none was chosen. */
async function slidePhoto(form: FormData) {
	const file = form.get('image');
	if (!(file instanceof File) || file.size === 0) return { photo: null };
	const bytes = new Uint8Array(await file.arrayBuffer());
	const kind = sniffImage(bytes);
	const problem = imageFileProblem(file.name, file.size, kind);
	return problem ? { problem } : { photo: { bytes, kind: kind! } };
}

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
	},

	slideAdd: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const { photo, problem } = await slidePhoto(form);
		if (problem) return fail(400, { slideError: problem, slideId: 'new' });
		if (!photo) return fail(400, { slideError: 'Choose a photo for the slide.', slideId: 'new' });
		const result = await addSlide(store.id, user.id, readSlideForm(form), photo);
		if (!result.ok) return fail(400, { slideError: result.error, slideId: 'new' });
		return { slideSaved: true };
	},

	slideUpdate: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		if (!UUID.test(id))
			return fail(400, { slideError: 'That slide no longer exists.', slideId: id });
		const { photo, problem } = await slidePhoto(form);
		if (problem) return fail(400, { slideError: problem, slideId: id });
		const result = await updateSlide(store.id, user.id, id, readSlideForm(form), photo ?? null);
		if (!result.ok) return fail(400, { slideError: result.error, slideId: id });
		return { slideSaved: true };
	},

	slideDelete: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const id = String((await request.formData()).get('id') ?? '');
		if (UUID.test(id)) await deleteSlide(store.id, user.id, id);
		return { slideSaved: true };
	},

	slideMove: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const dir = form.get('dir') === 'up' ? -1 : 1;
		if (UUID.test(id)) await moveSlide(store.id, user.id, id, dir);
		return { slideMoved: true };
	}
};
