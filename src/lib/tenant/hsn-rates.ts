/**
 * A suggested GST rate for an HSN code, so the product form can fill the rate
 * in. Only a suggestion: the merchant can always choose another rate, and the
 * store's own products with the same code come first.
 *
 * Rates as revised from 22 September 2025 (5% and 18%, 40% for demerit
 * goods). Only headings with one clear rate are listed; where a rate depends
 * on the item, it is left out or the note says so. Check against CBIC's rate
 * notifications when the Council changes rates.
 */

type Suggestion = { rateBp: number; note?: string };

const UP_TO_2500 = 'Pieces selling above ₹2,500 are 18%.';

/** Longest matching prefix wins: a chapter (2 digits), a heading (4) or more. */
const TABLE: Record<string, Suggestion> = {
	// Food
	'0401': { rateBp: 0 },
	'0402': { rateBp: 500 },
	'0405': { rateBp: 500 },
	'0409': { rateBp: 500 },
	'0801': { rateBp: 500 },
	'0802': { rateBp: 500 },
	'0901': { rateBp: 500 },
	'0902': { rateBp: 500 },
	'0904': { rateBp: 500 },
	'0906': { rateBp: 500 },
	'0908': { rateBp: 500 },
	'0909': { rateBp: 500 },
	'0910': { rateBp: 500 },
	'1701': { rateBp: 500 },
	'1704': { rateBp: 500 },
	'1806': { rateBp: 500 },
	'1901': { rateBp: 500 },
	'1902': { rateBp: 500 },
	'1904': { rateBp: 500 },
	'1905': { rateBp: 500, note: 'Plain bread, roti and khakhra are 0%.' },
	'2007': { rateBp: 500 },
	'2008': { rateBp: 500 },
	'2009': { rateBp: 500 },
	'2101': { rateBp: 500 },
	'2103': { rateBp: 500 },
	'2104': { rateBp: 500 },
	'2105': { rateBp: 500 },
	'2106': { rateBp: 500 },
	// Personal care, home
	'3004': { rateBp: 500, note: 'Some life-saving medicines are 0%.' },
	'3208': { rateBp: 1800 },
	'3209': { rateBp: 1800 },
	'3210': { rateBp: 1800 },
	'3303': { rateBp: 1800 },
	'3305': { rateBp: 500 },
	'3306': { rateBp: 500 },
	'330741': { rateBp: 500 },
	'3401': { rateBp: 500 },
	'3402': { rateBp: 1800 },
	'2523': { rateBp: 1800 },
	// Paper and books
	'4901': { rateBp: 0 },
	'482020': { rateBp: 0 },
	// Textiles, clothing, footwear
	'50': { rateBp: 500 },
	'51': { rateBp: 500 },
	'52': { rateBp: 500 },
	'53': { rateBp: 500 },
	'54': { rateBp: 500 },
	'55': { rateBp: 500 },
	'61': { rateBp: 500, note: UP_TO_2500 },
	'62': { rateBp: 500, note: UP_TO_2500 },
	'63': { rateBp: 500, note: UP_TO_2500 },
	'64': { rateBp: 500, note: UP_TO_2500 },
	// Kitchen, jewellery
	'6911': { rateBp: 500 },
	'6912': { rateBp: 500 },
	'7323': { rateBp: 500 },
	'7106': { rateBp: 300 },
	'7108': { rateBp: 300 },
	'7113': { rateBp: 300 },
	'7117': { rateBp: 300 },
	// Electronics and appliances
	'8415': { rateBp: 1800 },
	'8418': { rateBp: 1800 },
	'8450': { rateBp: 1800 },
	'8471': { rateBp: 1800 },
	'8509': { rateBp: 1800 },
	'8516': { rateBp: 1800 },
	'8517': { rateBp: 1800 },
	'8528': { rateBp: 1800 },
	// Others
	'8712': { rateBp: 500 },
	'9004': { rateBp: 500 },
	'9101': { rateBp: 1800 },
	'9102': { rateBp: 1800 },
	'9403': { rateBp: 1800 },
	'9404': { rateBp: 1800 },
	'9503': { rateBp: 500 },
	'9506': { rateBp: 500 },
	'9609': { rateBp: 0 },
	'9619': { rateBp: 0 }
};

/** The usual rate for an HSN code, or null when it is not clear from the code. */
export function suggestGstRate(code: string): Suggestion | null {
	if (!/^\d{4,8}$/.test(code) || /^99/.test(code)) return null;
	for (let n = Math.min(code.length, 8); n >= 2; n--) {
		const hit = TABLE[code.slice(0, n)];
		if (hit) return hit;
	}
	return null;
}
