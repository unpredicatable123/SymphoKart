import { describe, expect, it } from 'vitest';
import { defaultSections, MAX_FEATURED, normaliseSections, readHomeForm } from './home';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

function form(entries: [string, string][]) {
	const f = new FormData();
	for (const [k, v] of entries) f.append(k, v);
	return f;
}

describe('normaliseSections', () => {
	it('falls back to the defaults', () => {
		expect(normaliseSections(null)).toEqual(defaultSections());
		expect(normaliseSections('junk')).toEqual(defaultSections());
	});

	it('keeps stored order, drops duplicates and unknown types, adds missing ones off', () => {
		const out = normaliseSections([
			{ type: 'new', enabled: true, title: 'Fresh' },
			{ type: 'new', enabled: false, title: 'Dup' },
			{ type: 'banner', enabled: true },
			{ type: 'featured', enabled: true, title: '', productIds: [A, 5, B] }
		]);
		expect(out.map((s) => s.type)).toEqual([
			'new',
			'featured',
			'categories',
			'bestsellers',
			'about'
		]);
		expect(out[0]).toMatchObject({ title: 'Fresh', enabled: true });
		expect(out[1]).toMatchObject({ title: 'Featured', productIds: [A, B] });
		expect(out[2]?.enabled).toBe(false);
	});
});

describe('readHomeForm', () => {
	it('reads order, switches, titles and featured products', () => {
		const { value, errors } = readHomeForm(
			form([
				['announcement', '  Diwali   sale: 10% off  '],
				['heroTitle', 'Fresh tea'],
				['order', 'featured'],
				['order', 'new'],
				['enabled_featured', 'on'],
				['title_featured', 'Our picks'],
				['featured', A],
				['featured', 'not-a-uuid'],
				['featured', A],
				['featured', B],
				['enabled_new', 'on']
			])
		);
		expect(errors).toEqual([]);
		expect(value.announcement).toBe('Diwali sale: 10% off');
		expect(value.heroSubtitle).toBeNull();
		expect(value.sections.map((s) => s.type)).toEqual([
			'featured',
			'new',
			'categories',
			'bestsellers',
			'about'
		]);
		expect(value.sections[0]).toEqual({
			type: 'featured',
			enabled: true,
			title: 'Our picks',
			productIds: [A, B]
		});
		expect(value.sections[2]).toMatchObject({ type: 'categories', enabled: false });
	});

	it('asks for content when a section needs it', () => {
		const { errors } = readHomeForm(
			form([
				['enabled_featured', 'on'],
				['enabled_about', 'on']
			])
		);
		expect(errors).toHaveLength(2);
	});

	it('limits featured products', () => {
		const ids = Array.from(
			{ length: MAX_FEATURED + 1 },
			(_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`
		);
		const { value, errors } = readHomeForm(form(ids.map((id) => ['featured', id])));
		expect(errors[0]).toMatch(/up to 12/);
		expect(value.sections.find((s) => s.type === 'featured')?.productIds).toHaveLength(
			MAX_FEATURED
		);
	});
});
