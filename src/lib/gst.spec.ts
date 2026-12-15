import { describe, expect, it } from 'vitest';
import { GST_STATES, gstinProblem, SAC, stateName } from './gst';

describe('gstinProblem', () => {
	it('accepts valid GSTINs', () => {
		// Published sample GSTINs with correct check characters.
		expect(gstinProblem('27AAPFU0939F1ZV')).toBeNull();
		expect(gstinProblem('29AAGCB7383J1Z4')).toBeNull();
		expect(gstinProblem('29AAGCB7383J1Z4', '29')).toBeNull();
	});

	it('rejects the wrong shape, state or check character', () => {
		expect(gstinProblem('29AAGCB7383J1Z')).toMatch(/15 characters/);
		expect(gstinProblem('99AAGCB7383J1Z4')).toMatch(/state code/);
		expect(gstinProblem('29AAGCB7383J1Z5')).toMatch(/typo/);
		expect(gstinProblem('29AAGCB7383J1Z4', '33')).toMatch(/Karnataka/);
	});
});

it('knows the states and SAC shape', () => {
	expect(stateName('33')).toBe('Tamil Nadu');
	expect(new Set(GST_STATES.map((s) => s.code)).size).toBe(GST_STATES.length);
	expect(SAC.test('998315')).toBe(true);
	expect(SAC.test('9983')).toBe(false);
});
