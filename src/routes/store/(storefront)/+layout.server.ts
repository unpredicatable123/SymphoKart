import { requireStore } from '$lib/server/identity/guards';
import { cartCount } from '$lib/server/commerce/cart';
import {
	settingsFromProfile,
	storefrontCategories,
	storefrontSettings
} from '$lib/server/storefront/catalog';
import { getTheme } from '$lib/storefront/themes';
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
			cartCount: 0,
			customer: null
		};
	}

	const [settings, categories, count] = await Promise.all([
		storefrontSettings(store.id),
		storefrontCategories(store.id),
		cartCount(store.id, cookies)
	]);
	return {
		open: true,
		preview,
		theme: getTheme(settings.theme),
		settings,
		categories,
		cartCount: count,
		customer: locals.customerUser ? { name: locals.customerUser.name } : null
	};
};
