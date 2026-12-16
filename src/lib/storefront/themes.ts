/**
 * Storefront themes. All are light (design.md §8) and built from the same
 * semantic tokens. A theme is a whole identity, not a recolour: it re-points
 * the surface, ink and brand tokens, brings its own display typeface for
 * headings, and the storefront renders its own hero, header, footer, cards and
 * section styles for it (switching on `id`). Each accent keeps white text at
 * WCAG AA (≥ 4.5:1).
 */

export type ThemeId = 'lotus' | 'studio' | 'bazaar' | 'volt' | 'mahal';

export type Theme = {
	id: ThemeId;
	name: string;
	description: string;
	/** The display typeface for headings (Google Fonts); body text stays Geist. */
	font: { family: string; href: string };
	/** CSS custom properties applied to the storefront root. */
	vars: Record<string, string>;
	/** Products per row on wide screens. */
	columns: 3 | 4 | 5;
	/** Photo shape in product cards. */
	imageRatio: 'square' | 'portrait';
	/** Show the store's promises in a bar above the header, even without an announcement. */
	announcement: boolean;
	/** The offer bar: a fixed line, or a slowly scrolling ticker (busy themes). */
	ticker: boolean;
};

const google = (family: string) =>
	`https://fonts.googleapis.com/css2?family=${family}&display=swap`;

export const THEMES: Theme[] = [
	{
		id: 'lotus',
		name: 'Lotus',
		description:
			'Calm and natural: warm paper, sage green and a classic serif. Your headline sits either side of a petal-shaped photo.',
		font: {
			family: 'Fraunces',
			href: google('Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..600')
		},
		vars: {
			'--sf-display': "'Fraunces', Georgia, 'Times New Roman', serif",
			'--sf-radius': '1.5rem',
			'--sf-radius-sm': '0.875rem',
			'--sf-button': '999px',
			'--color-canvas': '#f3f1ea',
			'--color-surface': '#fffdf8',
			'--color-surface-2': '#ebe7dc',
			'--color-surface-3': '#e2ddd0',
			'--color-line': '#e3dfd3',
			'--color-line-2': '#d3cdbd',
			'--color-brand': '#44704f',
			'--color-brand-mid': '#3a6144',
			'--color-brand-strong': '#3d6747',
			'--color-brand-ink': '#1f3a27',
			'--color-brand-soft': '#e5ece2',
			'--color-brand-deep': '#2b4a33'
		},
		columns: 4,
		imageRatio: 'portrait',
		announcement: false,
		ticker: false
	},
	{
		id: 'studio',
		name: 'Studio',
		description:
			'Bold and editorial: black and white, wide capital letters, sharp corners and photos that develop into colour.',
		font: { family: 'Archivo', href: google('Archivo:wdth,wght@62..125,400..800') },
		vars: {
			'--sf-display': "'Archivo', 'Arial Narrow', Arial, sans-serif",
			'--sf-radius': '0',
			'--sf-radius-sm': '0',
			'--sf-button': '0',
			'--color-canvas': '#ebebe8',
			'--color-surface': '#ffffff',
			'--color-surface-2': '#f4f4f2',
			'--color-surface-3': '#dededb',
			'--color-line': '#d4d4d0',
			'--color-line-2': '#bdbdb8',
			'--color-brand': '#111111',
			'--color-brand-mid': '#2a2a2a',
			'--color-brand-strong': '#111111',
			'--color-brand-ink': '#000000',
			'--color-brand-soft': '#e2e2df',
			'--color-brand-deep': '#0a0a0a'
		},
		columns: 3,
		imageRatio: 'portrait',
		announcement: false,
		ticker: false
	},
	{
		id: 'bazaar',
		name: 'Bazaar',
		description:
			'Festive and playful: a colour-flooded slider, rounded type, chunky cards and a scrolling offer bar.',
		font: { family: 'Baloo 2', href: google('Baloo+2:wght@500..800') },
		vars: {
			'--sf-display': "'Baloo 2', 'Trebuchet MS', sans-serif",
			'--sf-radius': '1.25rem',
			'--sf-radius-sm': '0.75rem',
			'--sf-button': '999px',
			'--sf-marigold': '#f2b233',
			'--color-canvas': '#fff8ee',
			'--color-surface': '#ffffff',
			'--color-surface-2': '#fbefe0',
			'--color-surface-3': '#f5e3cc',
			'--color-line': '#f0dcc4',
			'--color-line-2': '#e3c6a3',
			'--color-ink': '#2b1a10',
			'--color-ink-soft': '#5a4235',
			'--color-ink-mute': '#7d6455',
			'--color-brand': '#a8462a',
			'--color-brand-mid': '#923b22',
			'--color-brand-strong': '#9a3f25',
			'--color-brand-ink': '#5a2010',
			'--color-brand-soft': '#fbe6dc',
			'--color-brand-deep': '#7f331d'
		},
		columns: 5,
		imageRatio: 'square',
		announcement: true,
		ticker: true
	},
	{
		id: 'volt',
		name: 'Volt',
		description:
			'Sharp and technical: cool grey, electric blue, cut corners and a dark control bar. Your slides sit on a board of tiles.',
		font: { family: 'Chakra Petch', href: google('Chakra+Petch:wght@500;600;700') },
		vars: {
			'--sf-display': "'Chakra Petch', 'Trebuchet MS', sans-serif",
			'--sf-radius': '0.375rem',
			'--sf-radius-sm': '0.25rem',
			'--sf-button': '0.25rem',
			'--sf-spark': '#d4ff3a',
			'--color-canvas': '#e8ecf2',
			'--color-surface': '#ffffff',
			'--color-surface-2': '#dfe5ed',
			'--color-surface-3': '#d1d9e5',
			'--color-line': '#ced6e2',
			'--color-line-2': '#b3bfd0',
			'--color-ink': '#0b1220',
			'--color-ink-soft': '#37445a',
			'--color-ink-mute': '#546177',
			'--color-brand': '#1f4dff',
			'--color-brand-mid': '#173ed6',
			'--color-brand-strong': '#1a43e0',
			'--color-brand-ink': '#0d2280',
			'--color-brand-soft': '#dbe4ff',
			'--color-brand-deep': '#0a1a5c'
		},
		columns: 4,
		imageRatio: 'square',
		announcement: false,
		ticker: false
	},
	{
		id: 'mahal',
		name: 'Mahal',
		description:
			'Rich and ceremonial: blush walls, deep wine and a line of gold. Your photos stand in a row of palace arches.',
		font: { family: 'Marcellus', href: google('Marcellus') },
		vars: {
			'--sf-display': "'Marcellus', Georgia, 'Times New Roman', serif",
			'--sf-radius': '0.25rem',
			'--sf-radius-sm': '0.125rem',
			'--sf-button': '0.125rem',
			'--sf-gold': '#b98a3e',
			'--sf-gilt': '#e8cc92',
			'--color-canvas': '#faefea',
			'--color-surface': '#fffaf7',
			'--color-surface-2': '#f5e1da',
			'--color-surface-3': '#ecd1c8',
			'--color-line': '#ecd5cc',
			'--color-line-2': '#d9b7ab',
			'--color-ink': '#3a0f1d',
			'--color-ink-soft': '#673845',
			'--color-ink-mute': '#835562',
			'--color-brand': '#8a1538',
			'--color-brand-mid': '#741030',
			'--color-brand-strong': '#8a1538',
			'--color-brand-ink': '#4d0a1f',
			'--color-brand-soft': '#f7dce1',
			'--color-brand-deep': '#4d0a1f'
		},
		columns: 4,
		imageRatio: 'portrait',
		announcement: false,
		ticker: false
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
	'--color-ink-soft': '#3b433e',
	'--color-ink-mute': '#69716c',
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
