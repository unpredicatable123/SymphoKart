import { describe, expect, it } from 'vitest';
import { formatINR, formatNumber, greeting, relativeTime } from './format';

describe('format', () => {
	it('uses Indian digit grouping', () => {
		expect(formatNumber(123456)).toBe('1,23,456');
		expect(formatINR(12345600)).toBe('₹1,23,456.00');
	});

	it('gives short relative times', () => {
		const now = Date.UTC(2026, 11, 15, 12, 0, 0);
		expect(relativeTime(new Date(now - 30_000), now)).toBe('now');
		expect(relativeTime(new Date(now - 4 * 60_000), now)).toBe('4m');
		expect(relativeTime(new Date(now - 2 * 3_600_000), now)).toBe('2h');
		expect(relativeTime(new Date(now - 3 * 86_400_000), now)).toBe('3d');
		expect(relativeTime(null, now)).toBe('—');
	});

	it('greets by the hour in IST', () => {
		// 03:00 UTC is 08:30 IST
		expect(greeting(Date.UTC(2026, 11, 15, 3, 0))).toBe('Good morning');
		// 09:00 UTC is 14:30 IST
		expect(greeting(Date.UTC(2026, 11, 15, 9, 0))).toBe('Good afternoon');
		// 14:00 UTC is 19:30 IST
		expect(greeting(Date.UTC(2026, 11, 15, 14, 0))).toBe('Good evening');
	});
});
