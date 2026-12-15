/**
 * Indian GST rules used by the merchant admin: GSTIN, state codes, HSN/SAC
 * codes and GST rates. Shared by server validation and browser hints.
 */

/** GST state codes (first two digits of a GSTIN), for addresses. */
export const STATES: { code: string; name: string }[] = [
	{ code: '35', name: 'Andaman and Nicobar Islands' },
	{ code: '37', name: 'Andhra Pradesh' },
	{ code: '12', name: 'Arunachal Pradesh' },
	{ code: '18', name: 'Assam' },
	{ code: '10', name: 'Bihar' },
	{ code: '04', name: 'Chandigarh' },
	{ code: '22', name: 'Chhattisgarh' },
	{ code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
	{ code: '07', name: 'Delhi' },
	{ code: '30', name: 'Goa' },
	{ code: '24', name: 'Gujarat' },
	{ code: '06', name: 'Haryana' },
	{ code: '02', name: 'Himachal Pradesh' },
	{ code: '01', name: 'Jammu and Kashmir' },
	{ code: '20', name: 'Jharkhand' },
	{ code: '29', name: 'Karnataka' },
	{ code: '32', name: 'Kerala' },
	{ code: '38', name: 'Ladakh' },
	{ code: '31', name: 'Lakshadweep' },
	{ code: '23', name: 'Madhya Pradesh' },
	{ code: '27', name: 'Maharashtra' },
	{ code: '14', name: 'Manipur' },
	{ code: '17', name: 'Meghalaya' },
	{ code: '15', name: 'Mizoram' },
	{ code: '13', name: 'Nagaland' },
	{ code: '21', name: 'Odisha' },
	{ code: '34', name: 'Puducherry' },
	{ code: '03', name: 'Punjab' },
	{ code: '08', name: 'Rajasthan' },
	{ code: '11', name: 'Sikkim' },
	{ code: '33', name: 'Tamil Nadu' },
	{ code: '36', name: 'Telangana' },
	{ code: '16', name: 'Tripura' },
	{ code: '09', name: 'Uttar Pradesh' },
	{ code: '05', name: 'Uttarakhand' },
	{ code: '19', name: 'West Bengal' }
];

const STATE_CODES = new Set(STATES.map((s) => s.code));
export const isStateCode = (code: string) => STATE_CODES.has(code);
export const stateName = (code: string | null | undefined) =>
	STATES.find((s) => s.code === code)?.name ?? '';

// ---------------------------------------------------------------------------
// GSTIN: 2-digit state code, 10-character PAN, entity number, "Z", checksum
// ---------------------------------------------------------------------------

const GSTIN_SHAPE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const BASE36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The 15th character of a GSTIN, computed from the first 14. */
export function gstinCheckChar(first14: string): string {
	let sum = 0;
	for (let i = 0; i < 14; i++) {
		const product = BASE36.indexOf(first14[i]!) * (i % 2 === 0 ? 1 : 2);
		sum += Math.floor(product / 36) + (product % 36);
	}
	return BASE36[(36 - (sum % 36)) % 36]!;
}

export const normaliseGstin = (v: string) => v.replace(/\s+/g, '').toUpperCase();

/** Why a GSTIN is invalid, or null if it is valid. Pass it normalised. */
export function gstinProblem(gstin: string): string | null {
	if (gstin.length !== 15) return 'A GSTIN has 15 characters.';
	if (!GSTIN_SHAPE.test(gstin))
		return 'This does not look like a GSTIN. Check it against your GST certificate.';
	const state = Number(gstin.slice(0, 2));
	if (!((state >= 1 && state <= 38) || state === 97 || state === 99))
		return 'The first two digits are not a GST state code.';
	if (gstinCheckChar(gstin.slice(0, 14)) !== gstin[14])
		return 'This GSTIN has a typo: its last character does not match. Check it against your GST certificate.';
	return null;
}

/** The PAN inside a GSTIN (characters 3–12). */
export const panFromGstin = (gstin: string) => gstin.slice(2, 12);

// ---------------------------------------------------------------------------
// HSN (goods) and SAC (services) codes
// ---------------------------------------------------------------------------

/** SAC codes are 6 digits starting with 99; everything else is HSN. */
export const taxCodeKind = (code: string): 'SAC' | 'HSN' =>
	/^99\d{4}$/.test(code) ? 'SAC' : 'HSN';

/** Why an HSN/SAC code is invalid, or null. HSN: 4, 6 or 8 digits. SAC: 6 digits. */
export function hsnSacProblem(code: string): string | null {
	if (!code) return 'Enter the HSN code (goods) or SAC code (services).';
	if (!/^\d+$/.test(code)) return 'Use digits only.';
	if (code.startsWith('99') && code.length !== 6) return 'SAC codes for services have 6 digits.';
	if (![4, 6, 8].includes(code.length)) return 'HSN codes have 4, 6 or 8 digits.';
	return null;
}

// ---------------------------------------------------------------------------
// GST rates, stored in basis points (1800 = 18%) so there is no float maths
// ---------------------------------------------------------------------------

export const GST_RATES_BP = [0, 25, 150, 300, 500, 1200, 1800, 2800, 4000] as const;

export const isGstRate = (bp: number) => (GST_RATES_BP as readonly number[]).includes(bp);

export const formatGstRate = (bp: number) => `${bp / 100}%`;

// ---------------------------------------------------------------------------
// Address and contact
// ---------------------------------------------------------------------------

export const isPincode = (v: string) => /^[1-9]\d{5}$/.test(v);

/** Indian mobile number as 10 digits, from "+91 98765 43210", "098765…", etc. */
export function normalisePhone(v: string): string | null {
	const digits = v.replace(/[\s()-]/g, '').replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, '');
	return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}
