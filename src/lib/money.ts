/**
 * Money is stored as integer paise (₹1 = 100 paise) so there is never any
 * floating-point rounding. Forms take rupees; these convert both ways.
 */

/** "1,299.50" or "1299" → 129950 paise. Null if it is not a valid amount. */
export function parseRupees(input: string): number | null {
	const v = input.replace(/[,\s₹]/g, '');
	if (!/^\d{1,9}(\.\d{1,2})?$/.test(v)) return null;
	const [whole, frac = ''] = v.split('.');
	return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** 129950 → "1299.50", 129900 → "1299": the value to put back in an input. */
export function paiseToInput(paise: number | null | undefined): string {
	if (paise == null) return '';
	const whole = Math.floor(paise / 100);
	const frac = paise % 100;
	return frac ? `${whole}.${String(frac).padStart(2, '0')}` : String(whole);
}
