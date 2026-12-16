import { requireStore } from '$lib/server/identity/guards';
import { cartCount } from '$lib/server/commerce/cart';
import {
	settingsFromProfile,
	storefrontCategories,
	storefrontSettings
} from '$lib/server/storefront/catalog';
import { getTheme } from '$lib/storefront/themes';
import { homeAnnouncement } from '$lib/server/storefront/home';
import { referralTerms } from '$lib/server/offers/referral';
import type { LayoutServerLoad } from './$types';

/**
 * Everything the storefront shell needs. Nothing about the store is loaded
 * while it is closed (unpublished and not the merchant's preview).
 */
export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const store = requireStore(locals);
	const { open, preview } = locals.storefront;
	if (!open) {
		return {
			open: false,
			preview: false,
			theme: getTheme(null),
			settings: settingsFromProfile(null),
			categories: [],
			announcement: null,
			referral: null,
			cartCount: 0,
			customer: null
		};
	}

	const [settings, categories, count, announcement, referral] = await Promise.all([
		storefrontSettings(store.id),
		storefrontCategories(store.id),
		cartCount(store.id, cookies),
		homeAnnouncement(store.id),
		referralTerms(store.id)
	]);
	return {
		open: true,
		preview,
		theme: getTheme(settings.theme),
		settings,
		categories,
		announcement,
		referral,
		cartCount: count,
		customer: locals.customerUser ? { name: locals.customerUser.name } : null
	};
};
