/**
 * Product listing filters and sort, read from and written to the URL so a
 * filtered list can be shared, bookmarked and paged. Pure: used by the
 * storefront page and its server load.
 */

export const SORTS = [
	{ value: 'new', label: 'Newest' },
	{ value: 'popular', label: 'Best selling' },
	{ value: 'rating', label: 'Top rated' },
	{ value: 'price-asc', label: 'Price: low to high' },
	{ value: 'price-desc', label: 'Price: high to low' },
	{ value: 'name', label: 'Name: A to Z' }
] as const;

export type Sort = (typeof SORTS)[number]['value'];

export type Browse = {
	q: string;
	category: string;
	sort: Sort;
	/** Inclusive price bounds in paise, on a product's lowest price. */
	minPaise: number | null;
	maxPaise: number | null;
	inStock: boolean;
	onSale: boolean;
	page: number;
};

const isSort = (v: string): v is Sort => SORTS.some((s) => s.value === v);

/** "1,299.50" → 129950. Whole rupees and paise; anything else is ignored. */
function rupeesParam(v: string | null): number | null {
	if (!v) return null;
	const clean = v.replace(/[,\s₹]/g, '');
	if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
	return Math.round(Number(clean) * 100);
}

export function readBrowse(params: URLSearchParams): Browse {
	const sort = params.get('sort') ?? '';
	let minPaise = rupeesParam(params.get('min'));
	let maxPaise = rupeesParam(params.get('max'));
	if (minPaise != null && maxPaise != null && minPaise > maxPaise)
		[minPaise, maxPaise] = [maxPaise, minPaise];
	return {
		q: (params.get('q') ?? '').trim().slice(0, 100),
		category: (params.get('category') ?? '').trim().slice(0, 100),
		sort: isSort(sort) ? sort : 'new',
		minPaise,
		maxPaise,
		inStock: params.get('stock') === '1',
		onSale: params.get('sale') === '1',
		page: Math.min(1000, Math.max(1, Math.floor(Number(params.get('page'))) || 1))
	};
}

const rupees = (p: number) => (p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2));

/** The query string for a listing; defaults are left out so URLs stay short. */
export function browseQuery(b: Partial<Browse>): string {
	const p = new URLSearchParams();
	if (b.q) p.set('q', b.q);
	if (b.category) p.set('category', b.category);
	if (b.sort && b.sort !== 'new') p.set('sort', b.sort);
	if (b.minPaise != null) p.set('min', rupees(b.minPaise));
	if (b.maxPaise != null) p.set('max', rupees(b.maxPaise));
	if (b.inStock) p.set('stock', '1');
	if (b.onSale) p.set('sale', '1');
	if (b.page && b.page > 1) p.set('page', String(b.page));
	const s = p.toString();
	return s ? `?${s}` : '';
}

/** How many filters (not search or sort) are on, for the "Filters (2)" button. */
export function activeFilterCount(b: Browse): number {
	return (
		(b.category ? 1 : 0) +
		(b.minPaise != null || b.maxPaise != null ? 1 : 0) +
		(b.inStock ? 1 : 0) +
		(b.onSale ? 1 : 0)
	);
}
