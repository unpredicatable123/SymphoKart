/** Shared by the symphokart.com pages. */

export const SUPPORT_EMAIL = 'team@symphozen.com';

export type SiteCta = { href: string; label: string };

/** The main button: the signup form, or an email while signup is closed. */
export function siteCta(open: boolean): SiteCta {
	return open
		? { href: '/signup', label: 'Start your store' }
		: {
				href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('SymphoKart early access')}`,
				label: 'Get early access'
			};
}

/** The chapters of the landing page, in order: the menu, the rail and the counter. */
export const CHAPTERS = [
	{ id: 'why', label: 'Why your own store' },
	{ id: 'features', label: 'What it does' },
	{ id: 'themes', label: 'Themes' },
	{ id: 'how', label: 'How it works' },
	{ id: 'included', label: 'What is included' },
	{ id: 'pricing', label: 'Pricing' },
	{ id: 'faq', label: 'Questions' }
] as const;

/** "03" */
export const chapterNumber = (id: (typeof CHAPTERS)[number]['id']) =>
	String(CHAPTERS.findIndex((c) => c.id === id) + 1).padStart(2, '0');
