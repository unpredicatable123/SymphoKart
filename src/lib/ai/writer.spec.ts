import { describe, expect, it } from 'vitest';
import { clip, readAiDraft, readAiRequest, SEO } from './writer';

describe('readAiRequest', () => {
	it('survives any body', () => {
		for (const b of [null, 'x', 4, [], { options: 'no', name: 7 }])
			expect(readAiRequest(b).error).toBeTruthy();
	});

	it('limits sizes and ignores unknown choices', () => {
		const { value } = readAiRequest({
			kind: 'anything',
			tone: 'rude',
			name: 'Assam tea',
			productId: "x' or 1=1",
			notes: 'n'.repeat(5000),
			options: Array.from({ length: 9 }, () => ({ name: 'Size', values: ['S', 4] }))
		});
		expect(value).toMatchObject({ kind: 'product', tone: 'simple', productId: null });
		expect(value!.notes).toHaveLength(600);
		expect(value!.options).toHaveLength(3);
		expect(value!.options[0]!.values).toEqual(['S', '']);
	});

	it('needs a description to write search text from', () => {
		expect(readAiRequest({ kind: 'search', name: 'Assam tea' }).error).toMatch(/description/);
		expect(
			readAiRequest({ kind: 'search', name: 'Tea', description: 'Black.' }).value
		).toBeTruthy();
	});
});

describe('readAiDraft', () => {
	const good = {
		intro: 'Tea.',
		points: [],
		seoTitle: 'Tea',
		seoDescription: 'Good tea.',
		missing: []
	};

	it('refuses answers that cannot be used', () => {
		expect(readAiDraft('product', 'Sorry')).toBeNull();
		expect(readAiDraft('product', '[]')).toBeNull();
		expect(readAiDraft('product', JSON.stringify({ ...good, intro: ' ' }))).toBeNull();
		expect(readAiDraft('product', JSON.stringify({ ...good, seoTitle: 4 }))).toBeNull();
	});

	it('turns markdown into plain text and keeps limits', () => {
		const d = readAiDraft(
			'product',
			JSON.stringify({
				intro: '## About\n**Strong** tea\n\n\n\nFrom Jorhat',
				points: ['250 g', '• Loose\nleaf', ' ', 7, '- Second flush'],
				seoTitle: 'word '.repeat(40),
				seoDescription: 'word '.repeat(90),
				missing: ['Weight', '', 3, 'a', 'b', 'c', 'd', 'e']
			})
		)!;
		expect(d.description).toBe(
			'About\nStrong tea\n\nFrom Jorhat\n\n- 250 g\n- Loose leaf\n- Second flush'
		);
		expect(d.seoTitle.length).toBeLessThanOrEqual(SEO.titleMax);
		expect(d.seoTitle.endsWith('word')).toBe(true);
		expect(d.seoDescription.length).toBeLessThanOrEqual(SEO.descriptionMax);
		expect(d.missing).toEqual(['Weight', 'a', 'b', 'c', 'd']);
	});

	it('has no description when only search text was asked for', () => {
		expect(readAiDraft('search', JSON.stringify(good))!.description).toBeNull();
	});
});

describe('clip', () => {
	it('cuts between words', () => {
		expect(clip('Organic Assam tea, loose leaf', 18)).toBe('Organic Assam tea');
		expect(clip('short', 18)).toBe('short');
	});
});
