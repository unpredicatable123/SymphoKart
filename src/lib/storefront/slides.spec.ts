import { describe, expect, it } from 'vitest';
import { formatSlideLink, parseSlideLink, readSlideForm, SLIDE_LIMITS } from './slides';

const A = '11111111-1111-4111-8111-111111111111';

function form(entries: [string, string][]) {
	const f = new FormData();
	for (const [k, v] of entries) f.append(k, v);
	return f;
}

describe('parseSlideLink', () => {
	it('reads every kind of link', () => {
		expect(parseSlideLink('all')).toEqual({ kind: 'all' });
		expect(parseSlideLink('sale')).toEqual({ kind: 'sale' });
		expect(parseSlideLink(`category:${A}`)).toEqual({ kind: 'category', id: A });
		expect(parseSlideLink(`product:${A}`)).toEqual({ kind: 'product', id: A });
	});

	it('treats anything else as all products, so a slide never links off the store', () => {
		for (const raw of [
			'',
			null,
			undefined,
			'https://example.com',
			'category:',
			'product:abc',
			`order:${A}`
		])
			expect(parseSlideLink(raw)).toEqual({ kind: 'all' });
	});

	it('round-trips through formatSlideLink', () => {
		for (const raw of ['all', 'sale', `category:${A}`, `product:${A}`])
			expect(formatSlideLink(parseSlideLink(raw))).toBe(raw);
	});
});

describe('readSlideForm', () => {
	it('trims words, turns empty ones into null and keeps the link', () => {
		const v = readSlideForm(
			form([
				['title', '  Monsoon   tea \n collection '],
				['subtitle', ''],
				['buttonLabel', ' Shop tea '],
				['link', `category:${A}`]
			])
		);
		expect(v).toEqual({
			title: 'Monsoon tea collection',
			subtitle: null,
			buttonLabel: 'Shop tea',
			link: `category:${A}`
		});
	});

	it('cuts long words to their limits and cleans an odd link', () => {
		const v = readSlideForm(
			form([
				['title', 'x'.repeat(500)],
				['link', 'javascript:alert(1)']
			])
		);
		expect(v.title).toHaveLength(SLIDE_LIMITS.title);
		expect(v.link).toBe('all');
	});
});
