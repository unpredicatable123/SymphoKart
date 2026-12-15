/**
 * Storefront themes. All are light (design.md §8) and built from the same
 * semantic tokens; a theme re-points the brand tokens to its accent, sets the
 * corner radius and picks a layout feel (header, hero, cards, density).
 * Each accent keeps white text at WCAG AA (≥ 4.5:1).
 */

export type ThemeId = 'lotus' | 'studio' | 'bazaar';

export type Theme = {
	id: ThemeId;
	name: string;
	description: string;
	/** CSS custom properties applied to the storefront root. */
	vars: Record<string, string>;
	/** Header: logo on the left with search, or centred. */
	header: 'split' | 'centered';
	/** Product cards: bordered card, or bare photo with text below. */
	card: 'bordered' | 'bare';
	/** Products per row on wide screens. */
	columns: 3 | 4 | 5;
	/** A thin bar above the header with the delivery offer. */
	announcement: boolean;
	/** Home page hero: quiet panel, large type, or a solid accent banner. */
	hero: 'panel' | 'type' | 'banner';
	/** Photo shape in product cards. */
	imageRatio: 'square' | 'portrait';
	/** Section headings: plain, or a small uppercase label above the title. */
	headings: 'plain' | 'eyebrow';
	/** The offer bar: a fixed line, or a slowly scrolling ticker (busy themes). */
	ticker: boolean;
};

export const THEMES: Theme[] = [
	{
		id: 'lotus',
		name: 'Lotus',
		description: 'Calm and familiar: lotus green, soft rounded cards, search in the header.',
		vars: { '--sf-radius': '1.25rem', '--sf-radius-sm': '0.75rem' },
		header: 'split',
		card: 'bordered',
		columns: 4,
		announcement: false,
		hero: 'panel',
		imageRatio: 'square',
		headings: 'plain',
		ticker: false
	},
	{
		id: 'studio',
		name: 'Studio',
		description: 'Minimal and photo-led: charcoal accent, sharp corners, large editorial pictures.',
		vars: {
			'--sf-radius': '0.25rem',
			'--sf-radius-sm': '0.125rem',
			'--color-brand': '#1f2621',
			'--color-brand-mid': '#353d38',
			'--color-brand-strong': '#1f2621',
			'--color-brand-ink': '#121614',
			'--color-brand-soft': '#eef0ee',
			'--color-brand-deep': '#121614'
		},
		header: 'centered',
		card: 'bare',
		columns: 3,
		announcement: false,
		hero: 'type',
		imageRatio: 'portrait',
		headings: 'eyebrow',
		ticker: false
	},
	{
		id: 'bazaar',
		name: 'Bazaar',
		description:
			'Warm and lively: terracotta accent, a scrolling offer bar, more products per row.',
		vars: {
			'--sf-radius': '0.875rem',
			'--sf-radius-sm': '0.5rem',
			'--color-brand': '#a8462a',
			'--color-brand-mid': '#923b22',
			'--color-brand-strong': '#9a3f25',
			'--color-brand-ink': '#5a2010',
			'--color-brand-soft': '#fbece6',
			'--color-brand-deep': '#7f331d'
		},
		header: 'split',
		card: 'bordered',
		columns: 5,
		announcement: true,
		hero: 'banner',
		imageRatio: 'square',
		headings: 'eyebrow',
		ticker: true
	}
];

export const DEFAULT_THEME: ThemeId = 'lotus';

export const isThemeId = (v: string): v is ThemeId => THEMES.some((t) => t.id === v);

export function getTheme(id: string | null | undefined): Theme {
	return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}

/** The inline style for the storefront root. */
export function themeStyle(theme: Theme): string {
	return Object.entries(theme.vars)
		.map(([k, v]) => `${k}: ${v}`)
		.join('; ');
}

/**
 * The light palette, for drawing a storefront inside a page that may be in
 * dark mode (the theme picker in the merchant admin). Values from layout.css.
 */
const LIGHT: Record<string, string> = {
	'--color-canvas': '#f6f7f5',
	'--color-surface': '#ffffff',
	'--color-surface-2': '#f3f4f2',
	'--color-surface-3': '#e9ebe8',
	'--color-ink': '#121614',
	'--color-line': '#e6e8e5',
	'--color-line-2': '#d6dad6',
	'--color-brand': '#2f7b45',
	'--color-brand-soft': '#e7f2e9'
};

export function lightThemeStyle(theme: Theme): string {
	return Object.entries({ ...LIGHT, ...theme.vars })
		.map(([k, v]) => `${k}: ${v}`)
		.join('; ');
}
