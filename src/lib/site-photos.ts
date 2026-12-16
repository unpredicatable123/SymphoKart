/**
 * The photos on symphokart.com. Small ones are public domain (CC0) from
 * rawpixel.com, each in a large and a small (-s) size. The full-screen scenes
 * were made with Higgsfield AI, each in three widths so it stays sharp on any
 * window. Theme pictures are screenshots of a demo store. To swap one, replace
 * its files in src/lib/assets/site and keep the names.
 */
const files = import.meta.glob<string>('./assets/site/*.webp', {
	eager: true,
	query: '?url',
	import: 'default'
});

const url = (name: string) => files[`./assets/site/${name}.webp`]!;

export type SitePhoto =
	| 'bangles'
	| 'dyes'
	| 'harvest'
	| 'masala'
	| 'parcels'
	| 'potter'
	| 'powder'
	| 'sewing'
	| 'soap'
	| 'spices'
	| 'tea'
	| 'textile'
	| 'thread'
	| 'wheel';

export const photo = (name: SitePhoto) => url(name);
export const smallPhoto = (name: SitePhoto) => url(`${name}-s`);
/** Full-screen photos, with the widths the browser can choose from. */
export type SitePhotoScene = 'spices' | 'threads' | 'parcels' | 'yarn';
const SCENE_WIDTHS = [1280, 1920, 2880];
export const scenePhoto = (name: SitePhotoScene) => ({
	src: url(`scene-${name}-1920`),
	srcset: SCENE_WIDTHS.map((w) => `${url(`scene-${name}-${w}`)} ${w}w`).join(', '),
	/* Covers the window at 3:2 and starts 12% larger. Phones get the middle one, to save data. */
	sizes: '(max-width: 767px) 160vw, max(112vw, 168vh)'
});

export const themeShot = (theme: string, size: 'phone' | 'desk') => url(`theme-${theme}-${size}`);
