import { describe, expect, it } from 'vitest';
import {
	computeTotals,
	financialYear,
	invoiceNumber,
	shippingFee,
	splitGst,
	splitTax
} from './tax';

const ctx = (over: Partial<Parameters<typeof computeTotals>[1]> = {}) => ({
	gstRegistered: true,
	pricesIncludeGst: true,
	sellerStateCode: '29',
	buyerStateCode: '29',
	...over
});
const noShip = { feePaise: 0, freeOverPaise: null };

describe('splitTax', () => {
	it('backs GST out of an inclusive price', () => {
		expect(splitTax(118000, 1800, true)).toEqual({
			totalPaise: 118000,
			taxablePaise: 100000,
			taxPaise: 18000
		});
	});
	it('adds GST on top of an exclusive price', () => {
		expect(splitTax(100000, 1800, false)).toEqual({
			totalPaise: 118000,
			taxablePaise: 100000,
			taxPaise: 18000
		});
	});
	it('leaves a 0% item alone', () => {
		expect(splitTax(5000, 0, true).taxPaise).toBe(0);
	});
});

describe('computeTotals', () => {
	it('splits same-state tax into CGST and SGST', () => {
		const t = computeTotals(
			[{ unitPricePaise: 59000, quantity: 2, gstRateBp: 1800 }],
			ctx(),
			noShip
		);
		expect(t.totalPaise).toBe(118000);
		expect(t.cgstPaise + t.sgstPaise).toBe(18000);
		expect(t.cgstPaise).toBe(9000);
		expect(t.igstPaise).toBe(0);
	});

	it('charges IGST across states', () => {
		const t = computeTotals(
			[{ unitPricePaise: 59000, quantity: 2, gstRateBp: 1800 }],
			ctx({ buyerStateCode: '27' }),
			noShip
		);
		expect(t.igstPaise).toBe(18000);
		expect(t.cgstPaise + t.sgstPaise).toBe(0);
		expect(t.interState).toBe(true);
	});

	it('splits each line, so invoice rows add up to the totals', () => {
		const t = computeTotals(
			[
				{ unitPricePaise: 101, quantity: 1, gstRateBp: 1800 },
				{ unitPricePaise: 103, quantity: 1, gstRateBp: 1800 }
			],
			ctx(),
			noShip
		);
		const rows = t.lines.map((l) => splitGst(l.taxPaise, false));
		expect(rows.reduce((s, r) => s + r.cgstPaise, 0)).toBe(t.cgstPaise);
		expect(rows.reduce((s, r) => s + r.sgstPaise, 0)).toBe(t.sgstPaise);
	});

	it('keeps odd tax paise whole: CGST + SGST always equals the tax', () => {
		const t = computeTotals([{ unitPricePaise: 101, quantity: 1, gstRateBp: 1800 }], ctx(), noShip);
		expect(t.taxablePaise + t.cgstPaise + t.sgstPaise).toBe(t.totalPaise);
	});

	it('charges no GST for an unregistered seller', () => {
		const t = computeTotals(
			[{ unitPricePaise: 50000, quantity: 1, gstRateBp: 1800 }],
			ctx({ gstRegistered: false, pricesIncludeGst: false }),
			noShip
		);
		expect(t.totalPaise).toBe(50000);
		expect(t.cgstPaise + t.sgstPaise + t.igstPaise).toBe(0);
	});

	it('taxes delivery at the highest item rate', () => {
		const t = computeTotals(
			[
				{ unitPricePaise: 10500, quantity: 1, gstRateBp: 500 },
				{ unitPricePaise: 11800, quantity: 1, gstRateBp: 1800 }
			],
			ctx(),
			{ feePaise: 5900, freeOverPaise: null }
		);
		expect(t.shippingRateBp).toBe(1800);
		expect(t.shippingTaxablePaise).toBe(5000);
		expect(t.totalPaise).toBe(10500 + 11800 + 5900);
		expect(t.taxablePaise + t.cgstPaise + t.sgstPaise).toBe(t.totalPaise);
	});

	it('adds tax on top for exclusive prices', () => {
		const t = computeTotals(
			[{ unitPricePaise: 10000, quantity: 3, gstRateBp: 1200 }],
			ctx({ pricesIncludeGst: false }),
			noShip
		);
		expect(t.subtotalPaise).toBe(33600);
		expect(t.taxablePaise).toBe(30000);
	});
});

describe('shippingFee', () => {
	it('is free over the threshold', () => {
		expect(shippingFee(100000, 5000, 99900)).toBe(0);
		expect(shippingFee(50000, 5000, 99900)).toBe(5000);
		expect(shippingFee(0, 5000, null)).toBe(0);
	});
});

describe('invoice numbering', () => {
	it('uses the Indian financial year in IST', () => {
		expect(financialYear(new Date('2026-12-15T10:00:00Z'))).toBe('2026-27');
		expect(financialYear(new Date('2027-02-10T10:00:00Z'))).toBe('2026-27');
		// 31 Mar 2027 20:00 UTC is already 1 Apr in India.
		expect(financialYear(new Date('2027-03-31T20:00:00Z'))).toBe('2027-28');
	});
	it('fits GST rule 46 (16 characters)', () => {
		const n = invoiceNumber('2026-27', 1);
		expect(n).toBe('INV/26-27/00001');
		expect(invoiceNumber('2026-27', 999999).length).toBeLessThanOrEqual(16);
	});
});
