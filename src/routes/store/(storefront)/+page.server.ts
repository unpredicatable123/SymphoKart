import { requireStore } from '$lib/server/identity/guards';
import { getHome, renderHome } from '$lib/server/storefront/home';
import { storefrontSettings } from '$lib/server/storefront/catalog';
import { getTheme } from '$lib/storefront/themes';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const store = requireStore(locals);
	// A closed store shows the "getting ready" page and loads nothing else.
	if (!locals.storefront.open) return { hero: null, sections: [] };
	const [{ content, heroImageUrl }, settings] = await Promise.all([
		getHome(store.id),
		storefrontSettings(store.id)
	]);
	const sections = await renderHome(store.id, content, getTheme(settings.theme).columns);
	return {
		hero: {
			title: content.heroTitle,
			subtitle: content.heroSubtitle,
			button: content.heroButton,
			image: heroImageUrl
		},
		sections
	};
};
