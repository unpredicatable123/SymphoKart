import { describe, expect, it } from 'vitest';
import {
	jsonLdScript,
	metaText,
	productJsonLd,
	robotsTxt,
	sitemapXml,
	type ProductSeo
} from './seo';

const base = 'https://tea.symphokart.com';
const product: ProductSeo = {
	base,
	storeName: 'Tea House',
	name: 'Assam tea',
	description: 'Strong.',
	slug: 'assam-tea',
	images: ['/uploads/a.jpg', 'https://img.example/b.jpg'],
	category: { name: 'Tea & more', slug: 'tea' },
	variants: [{ pricePaise: 29900, available: true }],
	taxIncluded: true,
	rating: null
};
type Node = Record<string, unknown>;
const first = (p: ProductSeo) => productJsonLd(p)['@graph'][0] as Node;

describe('productJsonLd', () => {
	it('gives one price, stock and full addresses', () => {
		const d = first(product);
		expect(d.image).toEqual([`${base}/uploads/a.jpg`, 'https://img.example/b.jpg']);
		expect(d.offers).toMatchObject({
			'@type': 'Offer',
			price: '299.00',
			priceCurrency: 'INR',
			availability: 'https://schema.org/InStock'
		});
		// A rating nobody gave would be a false claim.
		expect(d).not.toHaveProperty('aggregateRating');
	});

	it('gives a price range for variants, and the real rating', () => {
		const d = first({
			...product,
			variants: [
				{ pricePaise: 29900, available: false },
				{ pricePaise: 54950, available: false }
			],
			rating: { average: 4.5, count: 2 }
		});
		expect(d.offers).toMatchObject({
			lowPrice: '299.00',
			highPrice: '549.50',
			offerCount: 2,
			availability: 'https://schema.org/OutOfStock'
		});
		expect(d.aggregateRating).toMatchObject({ ratingValue: 4.5, reviewCount: 2 });
	});
});

describe('jsonLdScript', () => {
	it('cannot be closed by a product name', () => {
		const html = jsonLdScript({ name: '</script><script>alert(1)</script>' });
		expect(html.match(/<\/script>/g)).toHaveLength(1);
		expect(JSON.parse(html.slice(html.indexOf('>') + 1, html.lastIndexOf('<'))).name).toContain(
			'alert(1)'
		);
	});
});

describe('sitemap and robots', () => {
	it('escapes addresses and dates pages', () => {
		const out = sitemapXml(base, [
			{ path: '/products?category=a&b', changed: new Date('2026-12-16T00:00:00Z') }
		]);
		expect(out).toContain(`<loc>${base}/products?category=a&amp;b</loc>`);
		expect(out).toContain('<lastmod>2026-12-16T00:00:00.000Z</lastmod>');
	});

	it('keeps unpublished stores out of search', () => {
		expect(robotsTxt(base, false)).toBe('User-agent: *\nDisallow: /\n');
		expect(robotsTxt(base, true)).toContain(`Sitemap: ${base}/sitemap.xml`);
		expect(robotsTxt(base, true)).toContain('Disallow: /admin');
	});
});

describe('metaText', () => {
	it('cuts long text between words', () => {
		expect(metaText('a\n\nb')).toBe('a b');
		const t = metaText('word '.repeat(80));
		expect(t.length).toBeLessThanOrEqual(161);
		expect(t.endsWith('word…')).toBe(true);
	});
});
