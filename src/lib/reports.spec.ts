import { describe, expect, it } from 'vitest';
import { rupees, toCsv } from './csv';
import { parsePeriod, periodOptions } from './reports';

describe('toCsv', () => {
	it('quotes, escapes and adds a BOM', () => {
		const csv = toCsv(
			['Name', 'Note'],
			[
				['Kaveri, Silks', 'say "hi"'],
				['Plain', null]
			]
		);
		expect(csv).toBe('\uFEFFName,Note\r\n"Kaveri, Silks","say ""hi"""\r\nPlain,\r\n');
	});

	it('stops formulas but keeps numbers', () => {
		const csv = toCsv(['A'], [['=HYPERLINK("x")'], ['-12.50'], ['@cmd'], [-3]]);
		expect(csv.split('\r\n').slice(1, 5)).toEqual([
			`"'=HYPERLINK(""x"")"`,
			'-12.50',
			"'@cmd",
			'-3'
		]);
	});

	it('writes rupees with two decimals', () => {
		expect(rupees(1770000)).toBe('17700.00');
		expect(rupees(null)).toBe('');
	});
});

describe('parsePeriod', () => {
	it('reads IST months and financial years', () => {
		const dec = parsePeriod('2026-12')!;
		expect(dec.from.toISOString()).toBe('2026-11-30T18:30:00.000Z');
		expect(dec.to.toISOString()).toBe('2026-12-31T18:30:00.000Z');
		const fy = parsePeriod('fy-2026')!;
		expect(fy.label).toBe('FY 2026-27');
		expect(fy.from.toISOString()).toBe('2026-03-31T18:30:00.000Z');
		expect(fy.to.toISOString()).toBe('2027-03-31T18:30:00.000Z');
	});

	it('refuses anything else', () => {
		for (const k of [null, '', '2026-13', 'fy-26', '2026-1', 'all'])
			expect(parsePeriod(k)).toBeNull();
	});

	it('offers 12 months then 3 financial years', () => {
		const opts = periodOptions(Date.parse('2026-12-16T06:00:00Z'));
		expect(opts[0]).toEqual({ key: '2026-12', label: 'Dec 2026' });
		expect(opts.slice(12).map((o) => o.key)).toEqual(['fy-2026', 'fy-2025', 'fy-2024']);
	});
});
