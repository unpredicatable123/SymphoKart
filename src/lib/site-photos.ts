/**
 * The photos on symphokart.com, all public domain (CC0) from rawpixel.com,
 * and screenshots of the storefront themes on a demo store. Each photo has a
 * large and a small (-s) size. To swap one, replace both files in
 * src/lib/assets/site and keep the names.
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
export const themeShot = (theme: string, size: 'phone' | 'desk') => url(`theme-${theme}-${size}`);
