import { describe, expect, it } from 'vitest';
import {
	gstinCheckChar,
	gstinProblem,
	hsnSacProblem,
	isPincode,
	normaliseGstin,
	normalisePhone,
	panFromGstin,
	taxCodeKind
} from './gst';
import { paiseToInput, parseRupees } from '$lib/money';

describe('GSTIN', () => {
	// Published sample GSTIN (Maharashtra).
	const valid = '27AAPFU0939F1ZV';

	it('accepts a valid GSTIN', () => {
		expect(gstinCheckChar(valid.slice(0, 14))).toBe('V');
		expect(gstinProblem(valid)).toBeNull();
		expect(panFromGstin(valid)).toBe('AAPFU0939F');
	});

	it('catches a typo through the checksum', () => {
		expect(gstinProblem('27AAPFU0939F1ZW')).toMatch(/typo/);
		expect(gstinProblem('27AAPFU0938F1ZV')).toMatch(/typo/);
	});

	it('rejects bad shapes and state codes', () => {
		expect(gstinProblem('27AAPFU0939F1Z')).toMatch(/15 characters/);
		expect(gstinProblem('27AAPFU0939F1AV')).toMatch(/does not look/);
		const bad = '45AAPFU0939F1Z';
		expect(gstinProblem(bad + gstinCheckChar(bad))).toMatch(/state code/);
	});

	it('normalises spaces and case', () => {
		expect(normaliseGstin(' 27aapfu 0939f1zv ')).toBe(valid);
	});
});

describe('HSN / SAC', () => {
	it('accepts 4, 6 and 8 digit HSN and 6 digit SAC', () => {
		for (const code of ['0902', '090230', '09023010', '998314'])
			expect(hsnSacProblem(code)).toBeNull();
		expect(taxCodeKind('998314')).toBe('SAC');
		expect(taxCodeKind('0902')).toBe('HSN');
	});

	it('rejects other lengths and letters', () => {
		expect(hsnSacProblem('')).toBeTruthy();
		expect(hsnSacProblem('09A2')).toMatch(/digits only/);
		expect(hsnSacProblem('09023')).toMatch(/4, 6 or 8/);
		expect(hsnSacProblem('9983')).toMatch(/SAC/);
	});
});

describe('address and phone', () => {
	it('checks pincodes', () => {
		expect(isPincode('560001')).toBe(true);
		expect(isPincode('060001')).toBe(false);
		expect(isPincode('56001')).toBe(false);
	});

	it('normalises Indian mobile numbers', () => {
		expect(normalisePhone('+91 98765 43210')).toBe('9876543210');
		expect(normalisePhone('09876543210')).toBe('9876543210');
		expect(normalisePhone('919876543210')).toBe('9876543210');
		expect(normalisePhone('9876543210')).toBe('9876543210');
		expect(normalisePhone('5876543210')).toBeNull();
		expect(normalisePhone('98765')).toBeNull();
	});
});

describe('money', () => {
	it('parses rupees to paise without float errors', () => {
		expect(parseRupees('1299')).toBe(129900);
		expect(parseRupees('1,299.5')).toBe(129950);
		expect(parseRupees('₹ 0.07')).toBe(7);
		expect(parseRupees('19.99')).toBe(1999);
		expect(parseRupees('1.234')).toBeNull();
		expect(parseRupees('-5')).toBeNull();
		expect(parseRupees('')).toBeNull();
	});

	it('formats paise back for inputs', () => {
		expect(paiseToInput(129900)).toBe('1299');
		expect(paiseToInput(129950)).toBe('1299.50');
		expect(paiseToInput(7)).toBe('0.07');
		expect(paiseToInput(null)).toBe('');
	});
});
