import { describe, expect, it } from 'vitest';
import { activeFilterCount, browseQuery, readBrowse } from './browse';

const read = (q: string) => readBrowse(new URLSearchParams(q));

describe('readBrowse', () => {
	it('defaults to newest, page 1, no filters', () => {
		expect(read('')).toEqual({
			q: '',
			category: '',
			sort: 'new',
			minPaise: null,
			maxPaise: null,
			inStock: false,
			onSale: false,
			page: 1
		});
	});

	it('reads filters and rupee amounts', () => {
		const b = read('q=chai&category=tea&sort=price-asc&min=1,000&max=2499.5&stock=1&sale=1&page=3');
		expect(b).toMatchObject({
			q: 'chai',
			category: 'tea',
			sort: 'price-asc',
			minPaise: 100000,
			maxPaise: 249950,
			inStock: true,
			onSale: true,
			page: 3
		});
	});

	it('ignores bad values and swaps a reversed range', () => {
		expect(read('sort=random&min=abc&page=-4')).toMatchObject({
			sort: 'new',
			minPaise: null,
			page: 1
		});
		expect(read('min=900&max=100')).toMatchObject({ minPaise: 10000, maxPaise: 90000 });
		expect(read('page=999999').page).toBe(1000);
	});
});

describe('browseQuery', () => {
	it('round-trips and leaves out defaults', () => {
		const b = read('q=chai&sort=popular&min=99&stock=1&page=2');
		expect(browseQuery(b)).toBe('?q=chai&sort=popular&min=99&stock=1&page=2');
		expect(browseQuery(read(''))).toBe('');
		expect(browseQuery({ minPaise: 12345 })).toBe('?min=123.45');
	});

	it('counts active filters, not search or sort', () => {
		expect(activeFilterCount(read('q=x&sort=name'))).toBe(0);
		expect(activeFilterCount(read('category=tea&min=1&max=2&sale=1'))).toBe(3);
	});
});
