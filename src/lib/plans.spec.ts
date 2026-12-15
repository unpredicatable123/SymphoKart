import { describe, expect, it } from 'vitest';
import { PLANS, addMonths, findPlan, planSaving, priceBreakdown } from './plans';

describe('plans', () => {
	it('adds 18% GST on top', () => {
		const totals = PLANS.map((p) => priceBreakdown(p));
		expect(totals.map((t) => t.totalPaise)).toEqual([5_900_00, 15_930_00, 29_500_00, 59_000_00]);
		expect(priceBreakdown(findPlan(3)!).gstPaise).toBe(2_430_00);
	});

	it('works out the saving against monthly', () => {
		expect(planSaving(findPlan(1)!)).toEqual({ paise: 0, percent: 0 });
		expect(planSaving(findPlan(3)!)).toEqual({ paise: 1_500_00, percent: 10 });
		expect(planSaving(findPlan(12)!).percent).toBe(17);
	});

	it('only knows the four plans', () => {
		expect(findPlan(2)).toBeNull();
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
