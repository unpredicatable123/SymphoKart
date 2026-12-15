/**
 * The storefront home page the merchant arranges (Phase 5): a hero, an
 * optional announcement bar and five sections they can switch on, rename and
 * reorder. Pure: shared by the editor, its server action and the storefront.
 */

export const SECTION_TYPES = ['featured', 'categories', 'new', 'bestsellers', 'about'] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export type HomeSection = {
	type: SectionType;
	enabled: boolean;
	title: string;
	/** featured: the products to show, in order. */
	productIds?: string[];
	/** about: a few paragraphs about the store. */
	body?: string;
};

export type HomeContent = {
	announcement: string | null;
	heroTitle: string | null;
	heroSubtitle: string | null;
	heroButton: string | null;
	sections: HomeSection[];
};

export const MAX_FEATURED = 12;
export const LIMITS = {
	announcement: 120,
	heroTitle: 80,
	heroSubtitle: 200,
	heroButton: 30,
	title: 60,
	body: 1500
} as const;

export const SECTION_INFO: Record<SectionType, { label: string; hint: string; title: string }> = {
	featured: {
		label: 'Featured products',
		hint: 'Products you pick, in your order',
		title: 'Featured'
	},
	categories: {
		label: 'Shop by category',
		hint: 'A tile for each category with products',
		title: 'Shop by category'
	},
	new: { label: 'New arrivals', hint: 'Your latest products', title: 'New arrivals' },
	bestsellers: {
		label: 'Best sellers',
		hint: 'Most sold in the last 90 days; hidden until something sells',
		title: 'Best sellers'
	},
	about: { label: 'About us', hint: 'A few lines about your store', title: 'About us' }
};

/** What a store shows before the merchant changes anything: categories, then new arrivals. */
export function defaultSections(): HomeSection[] {
	return [
		{ type: 'featured', enabled: false, title: SECTION_INFO.featured.title, productIds: [] },
		{ type: 'categories', enabled: true, title: SECTION_INFO.categories.title },
		{ type: 'new', enabled: true, title: SECTION_INFO.new.title },
		{ type: 'bestsellers', enabled: false, title: SECTION_INFO.bestsellers.title },
		{ type: 'about', enabled: false, title: SECTION_INFO.about.title, body: '' }
	];
}

export function defaultHome(): HomeContent {
	return {
		announcement: null,
		heroTitle: null,
		heroSubtitle: null,
		heroButton: null,
		sections: defaultSections()
	};
}

const isType = (v: unknown): v is SectionType =>
	typeof v === 'string' && (SECTION_TYPES as readonly string[]).includes(v);

/**
 * Stored sections → exactly one of each type, in the stored order, with any
 * missing type added at the end (switched off). Survives old or odd data.
 */
export function normaliseSections(stored: unknown): HomeSection[] {
	const defaults = defaultSections();
	const out: HomeSection[] = [];
	if (Array.isArray(stored)) {
		for (const raw of stored) {
			if (!raw || typeof raw !== 'object') continue;
			const r = raw as Record<string, unknown>;
			if (!isType(r.type) || out.some((s) => s.type === r.type)) continue;
			const base = defaults.find((d) => d.type === r.type)!;
			out.push({
				...base,
				enabled: r.enabled === true,
				title: typeof r.title === 'string' && r.title.trim() ? r.title : base.title,
				...(r.type === 'featured'
					? {
							productIds: Array.isArray(r.productIds)
								? r.productIds
										.filter((x): x is string => typeof x === 'string')
										.slice(0, MAX_FEATURED)
								: []
						}
					: {}),
				...(r.type === 'about' ? { body: typeof r.body === 'string' ? r.body : '' } : {})
			});
		}
	}
	if (!Array.isArray(stored)) return defaults;
	for (const d of defaults)
		if (!out.some((s) => s.type === d.type)) out.push({ ...d, enabled: false });
	return out;
}

const clip = (v: FormDataEntryValue | null, max: number) =>
	String(v ?? '')
		.replace(/\r\n/g, '\n')
		.trim()
		.slice(0, max);
const oneLine = (v: FormDataEntryValue | null, max: number) =>
	clip(v, max).replace(/\s+/g, ' ') || null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The editor's form → home content. Section order comes from repeated
 * `order` fields; featured products from repeated `featured` fields.
 */
export function readHomeForm(form: FormData): { value: HomeContent; errors: string[] } {
	const errors: string[] = [];
	const order = form.getAll('order').filter(isType);
	const types = [...new Set([...order, ...SECTION_TYPES])];

	const featured = [
		...new Set(
			form
				.getAll('featured')
				.map(String)
				.filter((id) => UUID.test(id))
		)
	];
	if (featured.length > MAX_FEATURED) errors.push(`Pick up to ${MAX_FEATURED} featured products.`);

	const sections = types.map((type): HomeSection => {
		const title = oneLine(form.get(`title_${type}`), LIMITS.title) ?? SECTION_INFO[type].title;
		const enabled = form.get(`enabled_${type}`) === 'on';
		if (type === 'featured')
			return { type, enabled, title, productIds: featured.slice(0, MAX_FEATURED) };
		if (type === 'about')
			return { type, enabled, title, body: clip(form.get('about_body'), LIMITS.body) };
		return { type, enabled, title };
	});

	const featuredOn = sections.find((s) => s.type === 'featured');
	if (featuredOn?.enabled && !featuredOn.productIds?.length)
		errors.push('Pick at least one product for Featured products, or switch that section off.');
	const about = sections.find((s) => s.type === 'about');
	if (about?.enabled && !about.body)
		errors.push('Write something for About us, or switch that section off.');

	return {
		value: {
			announcement: oneLine(form.get('announcement'), LIMITS.announcement),
			heroTitle: oneLine(form.get('heroTitle'), LIMITS.heroTitle),
			heroSubtitle: oneLine(form.get('heroSubtitle'), LIMITS.heroSubtitle),
			heroButton: oneLine(form.get('heroButton'), LIMITS.heroButton),
			sections
		},
		errors
	};
}
