import { describe, expect, it } from 'vitest';
import { fyLabel, lastMonths, monthKey, periodRange, renewalRate } from './analytics';

// Tuesday 15 Dec 2026, 20:00 IST
const now = Date.parse('2026-12-15T14:30:00Z');

describe('IST months', () => {
	it('counts late evening UTC as the next IST month', () => {
		// 31 Dec 2026 19:00 UTC = 1 Jan 2027 00:30 IST
		expect(monthKey(Date.parse('2026-12-31T19:00:00Z'))).toBe('2027-01');
		expect(monthKey(Date.parse('2026-12-31T18:00:00Z'))).toBe('2026-12');
	});

	it('lists the last 12 months, oldest first', () => {
		const months = lastMonths(now, 12);
		expect(months).toHaveLength(12);
		expect(months[0]).toBe('2026-01');
		expect(months[11]).toBe('2026-12');
	});
});

describe('periodRange', () => {
	it('starts months and years at IST midnight', () => {
		const m = periodRange('this_month', now);
		expect(m.from.toISOString()).toBe('2026-11-30T18:30:00.000Z');
		expect(m.to.toISOString()).toBe('2026-12-31T18:30:00.000Z');
		expect(periodRange('last_month', now).from.toISOString()).toBe('2026-10-31T18:30:00.000Z');
		expect(periodRange('last_3_months', now).from.toISOString()).toBe('2026-09-30T18:30:00.000Z');
	});

	it('runs financial years April to March', () => {
		const fy = periodRange('this_fy', now);
		expect(fy.from.toISOString()).toBe('2026-03-31T18:30:00.000Z');
		expect(fy.to.toISOString()).toBe('2027-03-31T18:30:00.000Z');
		// In February the year started last April.
		const feb = Date.parse('2027-02-10T06:00:00Z');
		expect(periodRange('this_fy', feb).from.toISOString()).toBe('2026-03-31T18:30:00.000Z');
		expect(periodRange('last_fy', feb).from.toISOString()).toBe('2025-03-31T18:30:00.000Z');
		expect(fyLabel(feb)).toBe('FY 2026-27');
		expect(fyLabel(Date.parse('2027-04-01T06:00:00Z'))).toBe('FY 2027-28');
	});
});

describe('renewalRate', () => {
	it('is a whole percent, or nothing when none ended', () => {
		expect(renewalRate(0, 0)).toBeNull();
		expect(renewalRate(3, 2)).toBe(67);
	});
});
