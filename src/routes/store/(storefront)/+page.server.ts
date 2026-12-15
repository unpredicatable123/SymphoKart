import { requireStore } from '$lib/server/identity/guards';
import { getHome, renderHome } from '$lib/server/storefront/home';
import { renderSlides } from '$lib/server/storefront/slides';
import { listStorefrontProducts, storefrontSettings } from '$lib/server/storefront/catalog';
import { getTheme } from '$lib/storefront/themes';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const store = requireStore(locals);
	// A closed store shows the "getting ready" page and loads nothing else.
	if (!locals.storefront.open) return { hero: null, sections: [], slides: [], productCount: 0 };
	const [{ content, heroImageUrl }, settings] = await Promise.all([
		getHome(store.id),
		storefrontSettings(store.id)
	]);
	const hero = {
		title: content.heroTitle,
		subtitle: content.heroSubtitle,
		button: content.heroButton,
		image: heroImageUrl
	};
	const [sections, { slides }, { total: productCount }] = await Promise.all([
		renderHome(store.id, content, getTheme(settings.theme).columns),
		renderSlides(store.id, store.name, {
			title: hero.title || store.name,
			subtitle: hero.subtitle,
			button: hero.button || 'Shop now',
			image: hero.image
		}),
		listStorefrontProducts(store.id, { limit: 1 })
	]);
	return { hero, sections, slides, productCount };
};
