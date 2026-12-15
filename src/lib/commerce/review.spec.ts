import { describe, expect, it } from 'vitest';
import { readReviewForm, reviewerName, summarise } from './review';

const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};

describe('readReviewForm', () => {
	it('needs a whole rating from 1 to 5', () => {
		expect(readReviewForm(form({ rating: '5' })).ok).toBe(true);
		for (const r of ['0', '6', '4.5', '', 'x'])
			expect(readReviewForm(form({ rating: r })).ok).toBe(false);
	});

	it('tidies text and caps its length', () => {
		const { value } = readReviewForm(
			form({ rating: '4', title: '  Great   tea \n', body: 'One\r\n\r\n\r\n\r\nTwo  ' })
		);
		expect(value.title).toBe('Great tea');
		expect(value.body).toBe('One\n\nTwo');
		expect(readReviewForm(form({ rating: '4', body: 'x'.repeat(5000) })).value.body).toHaveLength(
			2000
		);
	});
});

describe('reviewerName', () => {
	it('shows a first name and an initial', () => {
		expect(reviewerName('asha rao')).toBe('Asha R.');
		expect(reviewerName('  Ravi  ')).toBe('Ravi');
		expect(reviewerName('A B Kumar')).toBe('A K.');
		expect(reviewerName('')).toBe('Verified buyer');
	});
});

describe('summarise', () => {
	it('averages to one decimal and counts each star', () => {
		const s = summarise([
			{ rating: 5, n: 3 },
			{ rating: 4, n: 1 },
			{ rating: 1, n: 1 }
		]);
		expect(s).toEqual({ average: 4, count: 5, stars: [1, 0, 0, 1, 3] });
		expect(summarise([])).toEqual({ average: 0, count: 0, stars: [0, 0, 0, 0, 0] });
	});
});
