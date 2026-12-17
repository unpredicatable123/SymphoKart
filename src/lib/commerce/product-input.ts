/**
 * Reading and validating the product form. Pure (no database), so it runs
 * in tests and both the server and the editor agree on the rules. The server
 * checks the store-specific parts (category ownership, SKU clashes).
 */
import { paiseToInput, parseRupees } from '$lib/money';
import { hsnSacProblem, isGstRate } from '$lib/tenant/gst';
import { slugify } from '$lib/tenant/host';
import { SEO } from '$lib/ai/writer';

export const PRODUCT_STATUSES = ['draft', 'active', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export type ProductOption = { name: string; values: string[] };

export const LIMITS = {
	options: 3,
	valuesPerOption: 50,
	variants: 100,
	tags: 20
} as const;

/** One variant row as the editor sends it: amounts still as typed. */
export type VariantDraft = {
	id: string | null;
	sku: string;
	optionValues: string[];
	price: string;
	mrp: string;
	stock: string;
	trackInventory: boolean;
};

export type VariantClean = {
	id: string | null;
	sku: string;
	optionValues: string[];
	pricePaise: number;
	mrpPaise: number | null;
	stock: number;
	trackInventory: boolean;
	position: number;
};

export type ProductClean = {
	name: string;
	slug: string;
	description: string;
	status: ProductStatus;
	categoryId: string | null;
	hsnSac: string;
	gstRateBp: number;
	tags: string[];
	moq: number;
	seoTitle: string;
	seoDescription: string;
	options: ProductOption[];
	variants: VariantClean[];
};

export type ProductDraft = {
	name: string;
	slug: string;
	description: string;
	status: string;
	categoryId: string;
	hsnSac: string;
	gstRateBp: string;
	tags: string;
	moq: string;
	seoTitle: string;
	seoDescription: string;
	options: ProductOption[];
	variants: VariantDraft[];
};

type Field = Exclude<keyof ProductDraft, 'variants'>;
export type VariantErrors = Partial<Record<'sku' | 'price' | 'mrp' | 'stock' | 'row', string>>;
export type ProductErrors = Partial<Record<Field | 'form', string>> & {
	variants?: Record<number, VariantErrors>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SKU = /^[A-Za-z0-9][A-Za-z0-9._\-/]{0,63}$/;
const lower = (s: string) => s.toLocaleLowerCase('en-IN');

/** Every combination of option values, in order: [["S","Red"],["S","Blue"],…]. */
export function combinations(options: ProductOption[]): string[][] {
	return options.reduce<string[][]>(
		(acc, o) => acc.flatMap((combo) => o.values.map((v) => [...combo, v])),
		[[]]
	);
}

export const comboKey = (values: string[]) => values.map(lower).join('\u0000');

function asString(v: unknown) {
	return typeof v === 'string' ? v : v == null ? '' : String(v);
}

/** Read the form, tolerating anything the browser might send. */
export function readProductForm(form: FormData): ProductDraft {
	const str = (n: string) => asString(form.get(n)).trim();
	const json = <T>(n: string, fallback: T): T => {
		try {
			return JSON.parse(asString(form.get(n)) || 'null') ?? fallback;
		} catch {
			return fallback;
		}
	};
	const rawOptions = json<unknown[]>('options', []);
	const rawVariants = json<unknown[]>('variants', []);
	return {
		name: str('name'),
		slug: str('slug'),
		description: asString(form.get('description')).trim(),
		status: str('status'),
		categoryId: str('categoryId'),
		hsnSac: str('hsnSac').replace(/\s/g, ''),
		gstRateBp: str('gstRateBp'),
		tags: str('tags'),
		moq: str('moq'),
		seoTitle: str('seoTitle').replace(/\s+/g, ' '),
		seoDescription: str('seoDescription').replace(/\s+/g, ' '),
		options: (Array.isArray(rawOptions) ? rawOptions : []).map((o) => {
			const r = (o ?? {}) as Record<string, unknown>;
			return {
				name: asString(r.name).trim(),
				values: (Array.isArray(r.values) ? r.values : []).map((v) => asString(v).trim())
			};
		}),
		variants: (Array.isArray(rawVariants) ? rawVariants : []).map((v) => {
			const r = (v ?? {}) as Record<string, unknown>;
			return {
				id: typeof r.id === 'string' && r.id ? r.id : null,
				sku: asString(r.sku).trim(),
				optionValues: (Array.isArray(r.optionValues) ? r.optionValues : []).map((x) =>
					asString(x).trim()
				),
				price: asString(r.price).trim(),
				mrp: asString(r.mrp).trim(),
				stock: asString(r.stock).trim(),
				trackInventory: r.trackInventory !== false
			};
		})
	};
}

export function validateProduct(d: ProductDraft): { value?: ProductClean; errors: ProductErrors } {
	const errors: ProductErrors = {};

	if (d.name.length < 2) errors.name = 'Enter the product name.';
	else if (d.name.length > 120) errors.name = 'Keep the name under 120 characters.';

	const slug = slugify(d.slug || d.name)
		.slice(0, 80)
		.replace(/-+$/, '');
	if (!slug && !errors.name) errors.slug = 'Use letters or numbers in the URL name.';

	if (d.description.length > 5000)
		errors.description = 'Keep the description under 5,000 characters.';

	const status = (PRODUCT_STATUSES as readonly string[]).includes(d.status)
		? (d.status as ProductStatus)
		: null;
	if (!status) errors.status = 'Choose a status.';

	const categoryId = d.categoryId || null;
	if (categoryId && !UUID.test(categoryId)) errors.categoryId = 'Choose a category from the list.';

	const hsn = hsnSacProblem(d.hsnSac);
	if (hsn) errors.hsnSac = hsn;

	const gstRateBp = Number(d.gstRateBp);
	if (d.gstRateBp === '' || !Number.isInteger(gstRateBp) || !isGstRate(gstRateBp))
		errors.gstRateBp = 'Choose the GST rate.';

	const tags: string[] = [];
	for (const t of d.tags.split(',')) {
		const tag = t.trim().replace(/\s+/g, ' ');
		if (tag && !tags.some((x) => lower(x) === lower(tag))) tags.push(tag);
	}
	if (tags.length > LIMITS.tags) errors.tags = `Use up to ${LIMITS.tags} tags.`;
	else if (tags.some((t) => t.length > 30)) errors.tags = 'Keep each tag under 30 characters.';

	const moq = Number(d.moq || '1');
	if (!Number.isInteger(moq) || moq < 1 || moq > 100_000)
		errors.moq = 'Enter a whole number of 1 or more.';

	if (d.seoTitle.length > SEO.titleMax)
		errors.seoTitle = `Keep the search title under ${SEO.titleMax} characters.`;
	if (d.seoDescription.length > SEO.descriptionMax)
		errors.seoDescription = `Keep the search description under ${SEO.descriptionMax} characters.`;

	// Options
	const options = d.options.filter((o) => o.name || o.values.some(Boolean));
	if (options.length > LIMITS.options) errors.options = `Use up to ${LIMITS.options} options.`;
	const seenNames = new Set<string>();
	for (const o of options) {
		o.values = o.values.filter(Boolean);
		if (!o.name) errors.options = 'Give every option a name, such as Size or Colour.';
		else if (o.name.length > 30) errors.options = 'Keep option names under 30 characters.';
		else if (seenNames.has(lower(o.name))) errors.options = `“${o.name}” is used twice.`;
		seenNames.add(lower(o.name));
		if (!errors.options) {
			if (!o.values.length) errors.options = `Add at least one value for ${o.name}.`;
			else if (o.values.length > LIMITS.valuesPerOption)
				errors.options = `Use up to ${LIMITS.valuesPerOption} values for ${o.name}.`;
			else if (o.values.some((v) => v.length > 30))
				errors.options = 'Keep option values under 30 characters.';
			else if (new Set(o.values.map(lower)).size !== o.values.length)
				errors.options = `${o.name} has the same value twice.`;
		}
	}

	// Variants: exactly one per combination of option values
	const expected = errors.options ? [] : combinations(options);
	const variantErrors: Record<number, VariantErrors> = {};
	const variants: VariantClean[] = [];
	if (!errors.options) {
		if (expected.length > LIMITS.variants) {
			errors.options = `These options make ${expected.length} variants. The limit is ${LIMITS.variants}.`;
		} else if (d.variants.length !== expected.length) {
			errors.form = 'The variants do not match the options. Reload the page and try again.';
		} else {
			const wanted = new Set(expected.map(comboKey));
			const seenCombos = new Set<string>();
			const seenSkus = new Map<string, number>();
			d.variants.forEach((v, i) => {
				const e: VariantErrors = {};
				const key = comboKey(v.optionValues);
				if (v.optionValues.length !== options.length || !wanted.has(key) || seenCombos.has(key))
					e.row = 'This variant does not match the options.';
				seenCombos.add(key);

				if (v.id && !UUID.test(v.id)) e.row = 'This variant is not valid.';

				if (!v.sku) e.sku = 'Enter a SKU.';
				else if (!SKU.test(v.sku)) e.sku = 'Letters, numbers and . _ - / only, up to 64.';
				else if (seenSkus.has(lower(v.sku))) e.sku = 'Each variant needs its own SKU.';
				seenSkus.set(lower(v.sku), i);

				const price = parseRupees(v.price);
				if (price === null) e.price = 'Enter a price in rupees.';
				else if (price < 100) e.price = 'The price must be at least ₹1.';

				let mrp: number | null = null;
				if (v.mrp) {
					mrp = parseRupees(v.mrp);
					if (mrp === null) e.mrp = 'Enter the MRP in rupees, or leave it empty.';
					else if (price !== null && mrp < price) e.mrp = 'MRP cannot be below the price.';
				}

				const stock = v.trackInventory ? Number(v.stock || '0') : 0;
				if (!Number.isInteger(stock) || stock < 0 || stock > 10_000_000)
					e.stock = 'Enter a whole number.';

				if (Object.keys(e).length) variantErrors[i] = e;
				else
					variants.push({
						id: v.id,
						sku: v.sku,
						// Use the option's own spelling of each value.
						optionValues: v.optionValues.map(
							(val, j) => options[j]!.values.find((x) => lower(x) === lower(val)) ?? val
						),
						pricePaise: price!,
						mrpPaise: mrp,
						stock,
						trackInventory: v.trackInventory,
						position: i
					});
			});
			if (Object.keys(variantErrors).length) errors.variants = variantErrors;
		}
	}

	if (Object.keys(errors).length) return { errors };
	return {
		errors,
		value: {
			name: d.name,
			slug,
			description: d.description,
			status: status!,
			categoryId,
			hsnSac: d.hsnSac,
			gstRateBp,
			tags,
			moq,
			seoTitle: d.seoTitle,
			seoDescription: d.seoDescription,
			options,
			variants
		}
	};
}

// ---------------------------------------------------------------------------
// Starting values for the editor
// ---------------------------------------------------------------------------

export function emptyDraft(): ProductDraft {
	return {
		name: '',
		slug: '',
		description: '',
		status: 'draft',
		categoryId: '',
		hsnSac: '',
		gstRateBp: '',
		tags: '',
		moq: '1',
		seoTitle: '',
		seoDescription: '',
		options: [],
		variants: [
			{ id: null, sku: '', optionValues: [], price: '', mrp: '', stock: '0', trackInventory: true }
		]
	};
}

type SavedProduct = {
	name: string;
	slug: string;
	description: string;
	status: string;
	categoryId: string | null;
	hsnSac: string;
	gstRateBp: number;
	tags: string[];
	moq: number;
	seoTitle: string;
	seoDescription: string;
	options: ProductOption[];
};
type SavedVariant = {
	id: string;
	sku: string;
	optionValues: string[];
	pricePaise: number;
	mrpPaise: number | null;
	stock: number;
	trackInventory: boolean;
};

export function toDraft(p: SavedProduct, variants: SavedVariant[]): ProductDraft {
	return {
		name: p.name,
		slug: p.slug,
		description: p.description,
		status: p.status,
		categoryId: p.categoryId ?? '',
		hsnSac: p.hsnSac,
		gstRateBp: String(p.gstRateBp),
		tags: p.tags.join(', '),
		moq: String(p.moq),
		seoTitle: p.seoTitle,
		seoDescription: p.seoDescription,
		options: p.options,
		variants: variants.map((v) => ({
			id: v.id,
			sku: v.sku,
			optionValues: v.optionValues,
			price: paiseToInput(v.pricePaise),
			mrp: paiseToInput(v.mrpPaise),
			stock: String(v.stock),
			trackInventory: v.trackInventory
		}))
	};
}
