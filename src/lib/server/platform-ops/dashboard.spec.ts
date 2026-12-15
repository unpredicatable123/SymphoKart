import { describe, expect, it } from 'vitest';
import { istBoundaries } from './dashboard';

describe('istBoundaries', () => {
	it('uses Monday midnight IST and the 1st of the month', () => {
		// Wednesday 16 Dec 2026, 10:00 IST = 04:30 UTC
		const b = istBoundaries(Date.parse('2026-12-16T04:30:00Z'));
		expect(b.weekStart.toISOString()).toBe('2026-12-13T18:30:00.000Z'); // Mon 14 Dec 00:00 IST
		expect(b.monthStart.toISOString()).toBe('2026-11-30T18:30:00.000Z'); // 1 Dec 00:00 IST
		expect(b.lastMonthStart.toISOString()).toBe('2026-10-31T18:30:00.000Z'); // 1 Nov 00:00 IST
	});

	it('counts late evening UTC as the next day in India', () => {
		// Sunday 31 Jan 2027, 20:00 UTC = Monday 1 Feb 01:30 IST
		const b = istBoundaries(Date.parse('2027-01-31T20:00:00Z'));
		expect(b.weekStart.toISOString()).toBe('2027-01-31T18:30:00.000Z'); // Mon 1 Feb IST
		expect(b.monthStart.toISOString()).toBe('2027-01-31T18:30:00.000Z');
		expect(b.lastMonthStart.toISOString()).toBe('2026-12-31T18:30:00.000Z'); // 1 Jan 2027 IST
	});
});
