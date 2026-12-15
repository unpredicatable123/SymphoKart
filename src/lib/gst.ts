/**
 * Indian GST helpers: state codes and GSTIN checks. Used by Billing settings
 * now, and by invoices (CGST + SGST within a state, IGST across states).
 */

/** GST state and union territory codes (the first two digits of a GSTIN). */
export const GST_STATES: readonly { code: string; name: string }[] = [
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

export function stateName(code: string): string | null {
	return GST_STATES.find((s) => s.code === code)?.name ?? null;
}

const GSTIN_SHAPE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The 15th character of a GSTIN, from the first 14 (the official mod-36 check). */
function gstinCheckChar(first14: string): string {
	let sum = 0;
	for (let i = 0; i < 14; i++) {
		const product = CHARS.indexOf(first14[i]!) * (i % 2 === 0 ? 1 : 2);
		sum += Math.floor(product / 36) + (product % 36);
	}
	return CHARS[(36 - (sum % 36)) % 36]!;
}

/**
 * Why a GSTIN is not valid, or null if it is. `stateCode` is the state it
 * must belong to, when known.
 */
export function gstinProblem(gstin: string, stateCode?: string): string | null {
	if (!GSTIN_SHAPE.test(gstin)) return 'A GSTIN is 15 characters, like 29ABCDE1234F1Z5.';
	if (!stateName(gstin.slice(0, 2))) return 'The first two digits are not a GST state code.';
	if (gstinCheckChar(gstin.slice(0, 14)) !== gstin[14])
		return 'This GSTIN has a typo: its last character does not match.';
	if (stateCode && gstin.slice(0, 2) !== stateCode)
		return `This GSTIN is registered in ${stateName(gstin.slice(0, 2))}, not the state chosen below.`;
	return null;
}

/** SAC codes are 6 digits starting 99 (services). */
export const SAC = /^99\d{4}$/;
