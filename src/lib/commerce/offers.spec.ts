import { describe, expect, it } from 'vitest';
import { allocate, applyOffer, priceWithOffers, readOfferForm, type OfferRule } from './offers';
import { computeTotals } from './tax';

const P1 = '00000000-0000-4000-8000-000000000001';
const P2 = '00000000-0000-4000-8000-000000000002';
const CAT = '00000000-0000-4000-8000-0000000000c1';

const rule = (o: Partial<OfferRule>): OfferRule => ({
	id: 'r',
	name: 'Sale',
	code: null,
	kind: 'percent',
	percentBp: 1000,
	amountPaise: null,
	maxDiscountPaise: null,
	minSubtotalPaise: 0,
	appliesTo: 'all',
	productIds: [],
	categoryIds: [],
	...o
});
const tea = { productId: P1, categoryId: CAT, unitPricePaise: 24900, quantity: 2, gstRateBp: 500 };
const kettle = {
	productId: P2,
	categoryId: null,
	unitPricePaise: 129900,
	quantity: 1,
	gstRateBp: 1800
};
const ctx = {
	gstRegistered: true,
	pricesIncludeGst: true,
	sellerStateCode: '29',
	buyerStateCode: '29'
};
const ship = { feePaise: 4900, freeOverPaise: 99900 };

describe('allocate', () => {
	it('splits exactly, in proportion', () => {
		expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
		expect(allocate(1000, [3000, 0, 1000])).toEqual([750, 0, 250]);
		expect(allocate(0, [5, 5])).toEqual([0, 0]);
	});
});

describe('applyOffer', () => {
	it('takes a percentage off covered items only, with a cap', () => {
		const a = applyOffer(rule({ appliesTo: 'categories', categoryIds: [CAT] }), [tea, kettle]);
		expect(a).toEqual({ ok: true, lines: [4980, 0], freeShipping: false });
		const capped = applyOffer(rule({ maxDiscountPaise: 5000 }), [tea, kettle]);
		expect(capped.ok && capped.lines.reduce((s, x) => s + x, 0)).toBe(5000);
	});

	it('never takes off more than the items cost', () => {
		const a = applyOffer(rule({ kind: 'amount', amountPaise: 999999, percentBp: null }), [tea]);
		expect(a.ok && a.lines).toEqual([49800]);
	});

	it('explains a minimum spend or no covered items', () => {
		const short = applyOffer(rule({ minSubtotalPaise: 100000 }), [tea]);
		expect(!short.ok && short.reason).toBe('Add ₹502.00 more to use this offer.');
		const none = applyOffer(rule({ appliesTo: 'products', productIds: [P2] }), [tea]);
		expect(!none.ok && none.reason).toMatch(/None of the items/);
	});
});

describe('computeTotals with a discount', () => {
	it('charges GST on the discounted value and adds up', () => {
		const t = computeTotals([tea, kettle], ctx, ship, { lines: [4980, 0] });
		expect(t.subtotalPaise).toBe(179700);
		expect(t.discountPaise).toBe(4980);
		expect(t.lines[0]).toMatchObject({ totalPaise: 44820, discountPaise: 4980 });
		// 44820 at 5% inclusive: taxable 42686, tax 2134.
		expect(t.lines[0]).toMatchObject({ taxablePaise: 42686, taxPaise: 2134 });
		expect(t.totalPaise).toBe(179700 - 4980 + t.shippingPaise);
		expect(t.cgstPaise + t.sgstPaise + t.taxablePaise).toBe(t.totalPaise);
	});

	it('takes the discount off the price before GST when prices exclude it', () => {
		const t = computeTotals([tea], { ...ctx, pricesIncludeGst: false }, ship, { lines: [9800] });
		// 40000 + 5% = 42000 instead of 49800 + 5% = 52290.
		expect(t.lines[0]).toMatchObject({ taxablePaise: 40000, taxPaise: 2000, totalPaise: 42000 });
		expect(t.discountPaise).toBe(52290 - 42000);
	});

	it('compares the free-delivery threshold with the discounted items', () => {
		const big = { ...tea, quantity: 5 }; // 124500
		expect(computeTotals([big], ctx, ship).shippingPaise).toBe(0);
		expect(computeTotals([big], ctx, ship, { lines: [30000] }).shippingPaise).toBe(4900);
		const free = computeTotals([tea], ctx, ship, { freeShipping: true });
		expect(free).toMatchObject({ shippingPaise: 0, shippingWaivedPaise: 4900 });
	});
});

describe('priceWithOffers', () => {
	const ten = rule({ id: 'a', name: '10% off' });
	const flat = rule({
		id: 'b',
		name: 'Flat',
		kind: 'amount',
		amountPaise: 30000,
		percentBp: null,
		code: 'FLAT300'
	});

	it('applies the best automatic offer', () => {
		const p = priceWithOffers(
			[tea, kettle],
			ctx,
			ship,
			[ten, rule({ id: 'c', kind: 'free_shipping', percentBp: null })],
			null
		);
		expect(p.offer?.id).toBe('a');
		expect(p.savingPaise).toBe(17970);
	});

	it('uses a code only when it saves at least as much', () => {
		const better = priceWithOffers([tea, kettle], ctx, ship, [ten], { rule: flat, problem: null });
		expect(better.offer?.code).toBe('FLAT300');
		const worse = priceWithOffers(
			[tea, kettle],
			ctx,
			ship,
			[rule({ id: 'a', name: 'Big sale', percentBp: 5000 })],
			{ rule: flat, problem: null }
		);
		expect(worse.offer?.id).toBe('a');
		expect(worse.codeNote).toBe('Big sale already saves you more, so we kept it.');
	});

	it('reports why a code is not used', () => {
		const p = priceWithOffers([tea], ctx, ship, [], {
			rule: null,
			problem: 'This code has expired.'
		});
		expect(p).toMatchObject({ offer: null, savingPaise: 0, codeNote: 'This code has expired.' });
	});
});

describe('readOfferForm', () => {
	const form = (o: Record<string, string | string[]>) => {
		const f = new FormData();
		for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x);
		return f;
	};

	it('reads a percentage code offer', () => {
		const { value, ok } = readOfferForm(
			form({
				name: 'Diwali',
				trigger: 'code',
				code: 'diwali 10',
				kind: 'percent',
				percent: '10',
				maxDiscount: '200',
				minSubtotal: '999',
				appliesTo: 'all',
				startsAt: '2026-10-20T00:00',
				active: 'on'
			})
		);
		expect(ok).toBe(true);
		expect(value).toMatchObject({
			code: 'DIWALI10',
			percentBp: 1000,
			maxDiscountPaise: 20000,
			minSubtotalPaise: 99900,
			active: true
		});
		expect(value.startsAt?.toISOString()).toBe('2026-10-19T18:30:00.000Z');
	});

	it('rejects bad values', () => {
		const { errors } = readOfferForm(
			form({
				name: 'x',
				trigger: 'code',
				code: '!',
				kind: 'percent',
				percent: '95',
				appliesTo: 'products',
				startsAt: '2026-10-20T00:00',
				endsAt: '2026-10-19T00:00'
			})
		);
		expect(Object.keys(errors).sort()).toEqual(['appliesTo', 'code', 'endsAt', 'name', 'percent']);
	});
});
