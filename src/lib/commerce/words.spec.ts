import { describe, expect, it } from 'vitest';
import { rupeesInWords } from './words';

describe('rupeesInWords', () => {
	it('uses lakh and crore', () => {
		expect(rupeesInWords(123456789)).toBe(
			'Rupees twelve lakh thirty-four thousand five hundred sixty-seven and eighty-nine paise only'
		);
		expect(rupeesInWords(1_00_00_000_00)).toBe('Rupees one crore only');
		expect(rupeesInWords(118000)).toBe('Rupees one thousand one hundred eighty only');
	});
});
