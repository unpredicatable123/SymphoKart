import { describe, expect, it } from 'vitest';
import {
	addDays,
	bucketSales,
	changePercent,
	csvCell,
	istDay,
	periodRanges,
	readPeriod,
	SALES_PERIODS
} from './sales-period';

// 16 Dec 2026, 01:00 in India, still the 15th in UTC.
const NOW = Date.parse('2026-12-15T19:30:00Z');

describe('periods', () => {
	it('uses India’s calendar day', () => {
		expect(istDay(NOW)).toBe('2026-12-16');
	});

	it('compares with the same number of days just before', () => {
		expect(periodRanges('7', NOW)).toEqual({
			current: { from: '2026-12-10', to: '2026-12-16' },
			previous: { from: '2026-12-03', to: '2026-12-09' }
		});
	});

	it('falls back to 30 days for anything unknown', () => {
		expect(readPeriod('90')).toBe('90');
		expect(readPeriod('1 or 1=1')).toBe('30');
		expect(readPeriod(null)).toBe('30');
	});
});

describe('bucketSales', () => {
	it.each(SALES_PERIODS)('covers every day of %s days once, oldest first', (period) => {
		const { current, previous } = periodRanges(period, NOW);
		const fill = (from: string) =>
			Array.from({ length: Number(period) }, (_, i) => ({
				day: addDays(from, i),
				orders: 1,
				netPaise: 100
			}));
		const b = bucketSales(period, NOW, fill(current.from), fill(previous.from));
		expect(b[0]!.from).toBe(current.from);
		expect(b.at(-1)!.to).toBe(current.to);
		for (let i = 1; i < b.length; i++) expect(b[i]!.from).toBe(addDays(b[i - 1]!.to, 1));
		expect(b.reduce((s, x) => s + x.orders, 0)).toBe(Number(period));
		expect(b.reduce((s, x) => s + x.netPaise, 0)).toBe(Number(period) * 100);
		expect(b.reduce((s, x) => s + x.previousPaise, 0)).toBe(Number(period) * 100);
	});

	it('puts a sale beside the matching earlier day', () => {
		const b = bucketSales(
			'7',
			NOW,
			[{ day: '2026-12-16', orders: 2, netPaise: 500 }],
			[{ day: '2026-12-09', orders: 1, netPaise: 300 }]
		);
		expect(b.at(-1)).toMatchObject({ orders: 2, netPaise: 500, previousPaise: 300 });
		expect(b[0]).toMatchObject({ orders: 0, netPaise: 0, previousPaise: 0 });
	});
});

describe('changePercent', () => {
	it('has no answer when there was nothing before', () => {
		expect(changePercent(500, 0)).toBeNull();
		expect(changePercent(150, 100)).toBe(50);
		expect(changePercent(0, 100)).toBe(-100);
	});
});

describe('csvCell', () => {
	it('quotes commas and quotes, and disarms formulas', () => {
		expect(csvCell('Tea, 1 kg "gold"')).toBe('"Tea, 1 kg ""gold"""');
		expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
		expect(csvCell('+91')).toBe("'+91");
		expect(csvCell(-5)).toBe('-5');
	});
});
