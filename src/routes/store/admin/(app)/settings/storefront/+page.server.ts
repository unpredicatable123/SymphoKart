import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { getProfile } from '$lib/server/tenant/profile';
import { settingsFromProfile } from '$lib/server/storefront/catalog';
import { removeLogo, setLogo, setLogoWithName } from '$lib/server/storefront/logo';
import { imageFileProblem, sniffImage } from '$lib/commerce/images';
import {
	publishChecklist,
	publishStore,
	saveStorefrontSettings,
	unpublishStore
} from '$lib/server/tenant/publish';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import { storeLinks } from '$lib/server/flow/setup';
import { isThemeId } from '$lib/storefront/themes';
import { paiseToInput, parseRupees } from '$lib/money';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store, user } = requireMerchant(locals);
	const [checklist, profile] = await Promise.all([
		publishChecklist(store.id),
		getProfile(store.id)
	]);
	const { logoUrl, logoWithName } = settingsFromProfile(profile);
	return {
		checklist,
		logo: { url: logoUrl, withName: logoWithName },
		host: storeDisplayHost(store.slug),
		links: storeLinks({ status: store.status, ready: checklist.ready }, user.access),
		hasProfile: !!profile,
		settings: {
			theme: profile?.theme ?? 'lotus',
			shippingFee: paiseToInput(profile?.shippingFeePaise ?? 0),
			freeOver: paiseToInput(profile?.freeShippingOverPaise),
			returnDays: String(profile?.returnWindowDays ?? 7)
		}
	};
};

export const actions: Actions = {
	publish: async ({ locals }) => {
		const { store, user } = requireMerchant(locals);
		if (user.role !== 'owner')
			return fail(403, { message: 'Only the store owner can publish the store.' });
		const checklist = await publishChecklist(store.id);
		if (!checklist.ready)
			return fail(400, { message: 'Finish the steps above before you publish.' });
		if (!(await publishStore(store.id, user.id)))
			return fail(400, {
				message: 'This store cannot be published right now. Contact SymphoKart support.'
			});
		return {
			done: `Your store is live at ${storeDisplayHost(store.slug)}. Customers can order now.`
		};
	},

	unpublish: async ({ locals }) => {
		const { store, user } = requireMerchant(locals);
		if (user.role !== 'owner')
			return fail(403, { message: 'Only the store owner can unpublish the store.' });
		await unpublishStore(store.id, user.id);
		return { done: 'Your store is offline. Visitors see a “getting ready” page.' };
	},

	logoUpload: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const file = (await request.formData()).get('logo');
		if (!(file instanceof File) || file.size === 0)
			return fail(400, { logoError: 'Choose a logo to upload.' });
		const bytes = new Uint8Array(await file.arrayBuffer());
		const kind = sniffImage(bytes);
		const problem = imageFileProblem(file.name, file.size, kind);
		if (problem) return fail(400, { logoError: problem });
		const result = await setLogo(store.id, user.id, { bytes, kind: kind! });
		if (!result.ok) return fail(400, { logoError: result.error });
		return { logoSaved: true };
	},

	logoRemove: async ({ locals }) => {
		const { store, user } = requireMerchant(locals);
		await removeLogo(store.id, user.id);
		return { logoSaved: true };
	},

	logoName: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const withName = (await request.formData()).get('withName') === 'on';
		await setLogoWithName(store.id, user.id, withName);
		return { logoSaved: true };
	},

	settings: async ({ locals, request }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const theme = String(form.get('theme') ?? '');
		const feeRaw = String(form.get('shippingFee') ?? '').trim();
		const overRaw = String(form.get('freeOver') ?? '').trim();
		const daysRaw = String(form.get('returnDays') ?? '').trim();
		const errors: { shippingFee?: string; freeOver?: string; theme?: string; returnDays?: string } =
			{};

		const themeId = isThemeId(theme) ? theme : null;
		if (!themeId) errors.theme = 'Choose a theme.';
		const fee = feeRaw === '' ? 0 : parseRupees(feeRaw);
		if (fee == null || fee > 1_000_000)
			errors.shippingFee = 'Enter an amount in rupees, such as 49 or 0.';
		const over = overRaw === '' ? null : parseRupees(overRaw);
		if (overRaw !== '' && over == null)
			errors.freeOver = 'Enter an amount in rupees, or leave it empty.';
		const days = daysRaw === '' ? 0 : Number(daysRaw);
		if (!Number.isInteger(days) || days < 0 || days > 30) errors.returnDays = 'Enter 0 to 30 days.';
		if (!themeId || fee == null || Object.keys(errors).length)
			return fail(400, {
				errors,
				values: { theme, shippingFee: feeRaw, freeOver: overRaw, returnDays: daysRaw }
			});

		const saved = await saveStorefrontSettings(store.id, user.id, {
			theme: themeId,
			shippingFeePaise: fee,
			freeShippingOverPaise: fee === 0 ? null : over,
			returnWindowDays: days
		});
		if (!saved) return fail(400, { message: 'Add your business details first.' });
		return { saved: true };
	}
};
