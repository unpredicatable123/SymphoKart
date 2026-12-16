import { describe, expect, it } from 'vitest';
import {
	combinations,
	validateProduct,
	type ProductDraft,
	type VariantDraft
} from './product-input';

const variant = (over: Partial<VariantDraft> = {}): VariantDraft => ({
	id: null,
	sku: 'TEA-250',
	optionValues: [],
	price: '299',
	mrp: '349',
	stock: '12',
	trackInventory: true,
	...over
});

const draft = (over: Partial<ProductDraft> = {}): ProductDraft => ({
	name: 'Assam Black Tea',
	slug: '',
	description: '',
	status: 'active',
	categoryId: '',
	hsnSac: '0902',
	gstRateBp: '500',
	tags: 'tea, Assam, tea',
	moq: '1',
	seoTitle: '',
	seoDescription: '',
	options: [],
	variants: [variant()],
	...over
});

describe('validateProduct', () => {
	it('accepts a simple product and cleans it', () => {
		const { value, errors } = validateProduct(draft());
		expect(errors).toEqual({});
		expect(value).toMatchObject({
			slug: 'assam-black-tea',
			gstRateBp: 500,
			tags: ['tea', 'Assam'],
			categoryId: null,
			variants: [{ sku: 'TEA-250', pricePaise: 29900, mrpPaise: 34900, stock: 12 }]
		});
	});

	it('builds one variant per option combination', () => {
		const options = [
			{ name: 'Size', values: ['250 g', '500 g'] },
			{ name: 'Pack', values: ['Box', 'Tin'] }
		];
		const combos = combinations(options);
		expect(combos).toEqual([
			['250 g', 'Box'],
			['250 g', 'Tin'],
			['500 g', 'Box'],
			['500 g', 'Tin']
		]);
		const { value, errors } = validateProduct(
			draft({
				options,
				variants: combos.map((c, i) => variant({ sku: `TEA-${i}`, optionValues: c }))
			})
		);
		expect(errors).toEqual({});
		expect(value?.variants).toHaveLength(4);
	});

	it('rejects variants that do not match the options', () => {
		const options = [{ name: 'Size', values: ['S', 'M'] }];
		const { errors } = validateProduct(
			draft({ options, variants: [variant({ optionValues: ['S'] })] })
		);
		expect(errors.form).toMatch(/do not match/);
	});

	it('reports problems per variant row', () => {
		const options = [{ name: 'Size', values: ['S', 'M'] }];
		const { errors } = validateProduct(
			draft({
				options,
				variants: [
					variant({ sku: 'A', optionValues: ['S'], price: '0.50' }),
					variant({ sku: 'a', optionValues: ['M'], mrp: '100' })
				]
			})
		);
		expect(errors.variants?.[0]?.price).toMatch(/at least ₹1/);
		expect(errors.variants?.[1]?.sku).toMatch(/own SKU/);
		expect(errors.variants?.[1]?.mrp).toMatch(/below the price/);
	});

	it('checks GST, HSN, MOQ and options', () => {
		const { errors } = validateProduct(
			draft({
				hsnSac: '12',
				gstRateBp: '700',
				moq: '0',
				options: [
					{ name: 'Size', values: ['S'] },
					{ name: 'size', values: ['M'] }
				]
			})
		);
		expect(errors.hsnSac).toBeTruthy();
		expect(errors.gstRateBp).toBeTruthy();
		expect(errors.moq).toBeTruthy();
		expect(errors.options).toMatch(/used twice/);
	});

	it('ignores stock for variants that are not tracked', () => {
		const { value } = validateProduct(
			draft({ variants: [variant({ trackInventory: false, stock: 'x' })] })
		);
		expect(value?.variants[0]?.stock).toBe(0);
	});
});
