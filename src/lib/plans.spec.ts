import { describe, expect, it } from 'vitest';
import {
	addMonths,
	durationLabel,
	durationParts,
	monthlyPaise,
	percentText,
	planSaving,
	priceBreakdown
} from './plans';

const PLANS = [
	{ months: 1, pricePaise: 5_000_00 },
	{ months: 3, pricePaise: 13_500_00 },
	{ months: 6, pricePaise: 25_000_00 },
	{ months: 12, pricePaise: 50_000_00 }
];

describe('plans', () => {
	it('adds 18% GST on top', () => {
		const totals = PLANS.map((p) => priceBreakdown(p));
		expect(totals.map((t) => t.totalPaise)).toEqual([5_900_00, 15_930_00, 29_500_00, 59_000_00]);
		expect(priceBreakdown(PLANS[1]!).gstPaise).toBe(2_430_00);
	});

	it('takes the discount off before GST, at the plan rate', () => {
		// ₹50,000 less 10% = ₹45,000; 18% GST on that = ₹8,100.
		expect(priceBreakdown({ pricePaise: 50_000_00, discountBp: 1000 })).toEqual({
			listPaise: 50_000_00,
			discountPaise: 5_000_00,
			pricePaise: 45_000_00,
			gstRateBp: 1800,
			gstPaise: 8_100_00,
			totalPaise: 53_100_00
		});
		expect(priceBreakdown({ pricePaise: 10_000_00, gstRateBp: 500 }).totalPaise).toBe(10_500_00);
		expect(priceBreakdown({ pricePaise: 10_000_00, gstRateBp: 0 }).gstPaise).toBe(0);
	});

	it('shows lengths in years when whole, and rates as percentages', () => {
		expect(durationParts(24)).toEqual({ count: 2, unit: 'years' });
		expect(durationParts(18)).toEqual({ count: 18, unit: 'months' });
		expect([1800, 1250, 0].map(percentText)).toEqual(['18', '12.5', '0']);
	});

	it('works out the saving against the monthly plan', () => {
		expect(planSaving(PLANS[0]!, PLANS)).toEqual({ paise: 0, percent: 0 });
		expect(planSaving(PLANS[1]!, PLANS)).toEqual({ paise: 1_500_00, percent: 10 });
		expect(planSaving(PLANS[3]!, PLANS).percent).toBe(17);
	});

	it('shows no saving without a monthly plan, or when dearer', () => {
		expect(planSaving(PLANS[1]!, PLANS.slice(1))).toEqual({ paise: 0, percent: 0 });
		expect(planSaving({ months: 3, pricePaise: 20_000_00 }, PLANS).percent).toBe(0);
	});

	it('names durations and monthly prices', () => {
		expect([1, 3, 12, 18, 24].map(durationLabel)).toEqual([
			'1 month',
			'3 months',
			'1 year',
			'18 months',
			'2 years'
		]);
		expect(monthlyPaise(PLANS[3]!)).toBe(4_167_00);
	});
});

describe('addMonths', () => {
	it('adds calendar months', () => {
		expect(addMonths(new Date('2026-12-05T06:00:00Z'), 3).toISOString()).toBe(
			'2027-03-05T06:00:00.000Z'
		);
		expect(addMonths(new Date('2026-12-05T06:00:00Z'), 12).toISOString()).toBe(
			'2027-12-05T06:00:00.000Z'
		);
	});
	it('clamps to the end of a shorter month', () => {
		expect(addMonths(new Date('2027-01-31T06:00:00Z'), 1).toISOString()).toBe(
			'2027-02-28T06:00:00.000Z'
		);
		expect(addMonths(new Date('2027-08-31T06:00:00Z'), 6).toISOString()).toBe(
			'2028-02-29T06:00:00.000Z'
		);
	});
});
