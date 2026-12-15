import { describe, expect, it } from 'vitest';
import { COUNTRIES, findCountry, formatPhone, normalisePhone } from './phone';

const IN = findCountry('IN')!;
const AE = findCountry('ae')!;
const GB = findCountry('GB')!;

describe('normalisePhone', () => {
	it('accepts Indian mobiles typed in the usual ways', () => {
		for (const raw of ['98765 43210', '+91 98765-43210', '919876543210', '09876543210']) {
			expect(normalisePhone(IN, raw)).toBe('+919876543210');
		}
	});

	it('rejects Indian numbers that are not mobiles or the wrong length', () => {
		expect(normalisePhone(IN, '5876543210')).toBeNull();
		expect(normalisePhone(IN, '987654321')).toBeNull();
		expect(normalisePhone(IN, '+971501234567')).toBeNull();
	});

	it('handles other countries, including a leading 0', () => {
		expect(normalisePhone(AE, '050 123 4567')).toBe('+971501234567');
		expect(normalisePhone(GB, '07700 900123')).toBe('+447700900123');
		expect(normalisePhone(GB, '+44 7700 900123')).toBe('+447700900123');
		expect(normalisePhone(GB, 'abc')).toBeNull();
	});
});

describe('formatPhone', () => {
	it('splits the dialling code off, longest match first', () => {
		expect(formatPhone('+919876543210')).toBe('+91 9876543210');
		expect(formatPhone('+971501234567')).toBe('+971 501234567');
	});

	it('treats old bare 10-digit rows as Indian', () => {
		expect(formatPhone('9876543210')).toBe('+91 9876543210');
	});
});

it('has unique country codes', () => {
	expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
});
