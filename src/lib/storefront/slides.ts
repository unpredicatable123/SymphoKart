/**
 * Banner slides at the top of the storefront home page (Phase 5). Pure:
 * shared by the merchant's editor, its server actions and the storefront.
 *
 * A slide is a photo with optional words on it and a button. The button only
 * ever links inside the store: all products, products on sale, one category
 * or one product, so a slide can never send shoppers to another site.
 */

export const MAX_SLIDES = 5;
export const SLIDE_LIMITS = { title: 80, subtitle: 160, buttonLabel: 30 } as const;

export type SlideLink =
	| { kind: 'all' }
	| { kind: 'sale' }
	| { kind: 'category'; id: string }
	| { kind: 'product'; id: string };

export type SlideFields = {
	title: string | null;
	subtitle: string | null;
	buttonLabel: string | null;
	link: string;
};

/** A slide as the storefront shows it. */
export type StorefrontSlide = {
	id: string;
	image: string;
	title: string | null;
	subtitle: string | null;
	button: string;
	href: string;
	/** Small label above the headline, for slides SymphoKart builds itself. */
	eyebrow?: string | null;
	/**
	 * cover: the photo fills the slide (a banner). product: a product photo
	 * shown as a card over a blurred copy of itself, so it is never cropped.
	 */
	layout?: 'cover' | 'product';
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 'category:{id}' → { kind, id }. Anything unknown reads as all products. */
export function parseSlideLink(raw: string | null | undefined): SlideLink {
	if (raw === 'sale') return { kind: 'sale' };
	const [kind, id] = (raw ?? '').split(':');
	if ((kind === 'category' || kind === 'product') && id && UUID.test(id)) return { kind, id };
	return { kind: 'all' };
}

export function formatSlideLink(link: SlideLink): string {
	return link.kind === 'category' || link.kind === 'product'
		? `${link.kind}:${link.id}`
		: link.kind;
}

const oneLine = (v: FormDataEntryValue | null, max: number) =>
	String(v ?? '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, max) || null;

/** The slide form → fields. The link is checked against the store's rows by the caller. */
export function readSlideForm(form: FormData): SlideFields {
	return {
		title: oneLine(form.get('title'), SLIDE_LIMITS.title),
		subtitle: oneLine(form.get('subtitle'), SLIDE_LIMITS.subtitle),
		buttonLabel: oneLine(form.get('buttonLabel'), SLIDE_LIMITS.buttonLabel),
		link: formatSlideLink(parseSlideLink(String(form.get('link') ?? '')))
	};
}
