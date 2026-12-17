/**
 * What search engines read from a storefront (Phase 6): page text,
 * structured data, the sitemap and robots.txt. Pure, so it is tested.
 */
import { SEO } from '$lib/ai/writer';

/** One line of text, cut at a word when it is too long. */
export function metaText(s: string, max: number = SEO.description): string {
	const t = s.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	const cut = t.slice(0, max);
	return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).trimEnd() + '…';
}

export const absolute = (base: string, pathOrUrl: string) => new URL(pathOrUrl, base).href;

/**
 * JSON for a <script type="application/ld+json">. Merchants and shoppers write
 * some of this text, so "<" is escaped: it can never close the script tag.
 */
export function jsonLdScript(data: object): string {
	const json = JSON.stringify(data).replace(/</g, '\\u003c');
	return `<script type="application/ld+json">${json}</` + 'script>';
}

const rupees = (paise: number) => (paise / 100).toFixed(2);

export type ProductSeo = {
	base: string;
	storeName: string;
	name: string;
	description: string;
	slug: string;
	images: string[];
	category: { name: string; slug: string } | null;
	variants: { pricePaise: number; available: boolean }[];
	/** Whether the price shown includes GST. */
	taxIncluded: boolean;
	rating: { average: number; count: number } | null;
};

/** Product with price, stock and rating, plus the breadcrumb, as Google documents them. */
export function productJsonLd(p: ProductSeo) {
	const url = absolute(p.base, `/products/${p.slug}`);
	const prices = p.variants.map((v) => v.pricePaise);
	const low = Math.min(...prices);
	const high = Math.max(...prices);
	const availability = `https://schema.org/${p.variants.some((v) => v.available) ? 'InStock' : 'OutOfStock'}`;
	const crumbs = [
		{ name: 'Home', path: '/' },
		p.category
			? { name: p.category.name, path: `/products?category=${encodeURIComponent(p.category.slug)}` }
			: { name: 'Products', path: '/products' },
		{ name: p.name, path: `/products/${p.slug}` }
	];
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Product',
				name: p.name,
				...(p.description ? { description: metaText(p.description, 5000) } : {}),
				...(p.images.length ? { image: p.images.map((i) => absolute(p.base, i)) } : {}),
				url,
				...(prices.length
					? {
							offers: {
								...(low === high
									? { '@type': 'Offer', price: rupees(low) }
									: {
											'@type': 'AggregateOffer',
											lowPrice: rupees(low),
											highPrice: rupees(high),
											offerCount: prices.length
										}),
								priceCurrency: 'INR',
								availability,
								url,
								seller: { '@type': 'Organization', name: p.storeName },
								...(low === high
									? {
											priceSpecification: {
												'@type': 'UnitPriceSpecification',
												price: rupees(low),
												priceCurrency: 'INR',
												valueAddedTaxIncluded: p.taxIncluded
											}
										}
									: {})
							}
						}
					: {}),
				...(p.rating && p.rating.count > 0
					? {
							aggregateRating: {
								'@type': 'AggregateRating',
								ratingValue: p.rating.average,
								reviewCount: p.rating.count
							}
						}
					: {})
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: crumbs.map((c, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					name: c.name,
					item: absolute(p.base, c.path)
				}))
			}
		]
	};
}

const xml = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!
	);

export function sitemapXml(base: string, pages: { path: string; changed?: Date | null }[]): string {
	const urls = pages.map(
		(p) =>
			`<url><loc>${xml(absolute(base, p.path))}</loc>${
				p.changed ? `<lastmod>${p.changed.toISOString()}</lastmod>` : ''
			}</url>`
	);
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** A store that is not open yet asks search engines to stay away. */
export function robotsTxt(base: string, open: boolean): string {
	if (!open) return 'User-agent: *\nDisallow: /\n';
	const closed = ['/admin', '/cart', '/checkout', '/account', '/orders/', '/r/'];
	return `User-agent: *\n${closed.map((p) => `Disallow: ${p}`).join('\n')}\n\nSitemap: ${absolute(base, '/sitemap.xml')}\n`;
}
