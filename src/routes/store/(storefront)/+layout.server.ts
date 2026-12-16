import { requireStore } from '$lib/server/identity/guards';
import { cartCount } from '$lib/server/commerce/cart';
import { settingsFromProfile, storefrontSettings } from '$lib/server/storefront/catalog';
import { getTheme } from '$lib/storefront/themes';
import { categoryTiles, homeAnnouncement } from '$lib/server/storefront/home';
import { referralTerms } from '$lib/server/offers/referral';
import { siteBase } from '$lib/server/storefront/seo';
import type { LayoutServerLoad } from './$types';

/**
 * Everything the storefront shell needs. Nothing about the store is loaded
 * while it is closed (unpublished and not the merchant's preview).
 */
export const load: LayoutServerLoad = async ({ locals, cookies, url }) => {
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
			siteBase: '',
			cartCount: 0,
			customer: null
		};
	}

	const [settings, categories, count, announcement, referral, base] = await Promise.all([
		storefrontSettings(store.id),
		categoryTiles(store.id, 60),
		cartCount(store.id, cookies),
		homeAnnouncement(store.id),
		referralTerms(store.id),
		siteBase(store, url)
	]);
	return {
		open: true,
		preview,
		theme: getTheme(settings.theme),
		settings,
		categories,
		announcement,
		referral,
		/** The store's main address, for search engines. */
		siteBase: base,
		cartCount: count,
		customer: locals.customerUser ? { name: locals.customerUser.name } : null
	};
};
