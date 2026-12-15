/**
 * Phone numbers with a country picker. Numbers are stored in E.164
 * ("+919876543210"): the country's dialling code, then the national number
 * without its leading 0.
 */

export type Country = {
	/** ISO 3166-1 alpha-2, the value the form sends. */
	code: string;
	name: string;
	/** Dialling code without "+". */
	dial: string;
	/** Allowed lengths of the national number (after dropping a leading 0). */
	lengths: number[];
	/** Extra check on the national number, e.g. Indian mobiles start 6–9. */
	pattern?: RegExp;
};

export const DEFAULT_COUNTRY = 'IN';

/** India first (the main market), then alphabetical. */
export const COUNTRIES: Country[] = [
	{ code: 'IN', name: 'India', dial: '91', lengths: [10], pattern: /^[6-9]/ },
	{ code: 'AF', name: 'Afghanistan', dial: '93', lengths: [9] },
	{ code: 'AU', name: 'Australia', dial: '61', lengths: [9] },
	{ code: 'AT', name: 'Austria', dial: '43', lengths: [10, 11, 12, 13] },
	{ code: 'BH', name: 'Bahrain', dial: '973', lengths: [8] },
	{ code: 'BD', name: 'Bangladesh', dial: '880', lengths: [10] },
	{ code: 'BE', name: 'Belgium', dial: '32', lengths: [9] },
	{ code: 'BT', name: 'Bhutan', dial: '975', lengths: [8] },
	{ code: 'BR', name: 'Brazil', dial: '55', lengths: [10, 11] },
	{ code: 'CA', name: 'Canada', dial: '1', lengths: [10] },
	{ code: 'CN', name: 'China', dial: '86', lengths: [11] },
	{ code: 'DK', name: 'Denmark', dial: '45', lengths: [8] },
	{ code: 'EG', name: 'Egypt', dial: '20', lengths: [10] },
	{ code: 'FI', name: 'Finland', dial: '358', lengths: [9, 10] },
	{ code: 'FR', name: 'France', dial: '33', lengths: [9] },
	{ code: 'DE', name: 'Germany', dial: '49', lengths: [10, 11] },
	{ code: 'HK', name: 'Hong Kong', dial: '852', lengths: [8] },
	{ code: 'ID', name: 'Indonesia', dial: '62', lengths: [9, 10, 11, 12] },
	{ code: 'IE', name: 'Ireland', dial: '353', lengths: [9] },
	{ code: 'IL', name: 'Israel', dial: '972', lengths: [9] },
	{ code: 'IT', name: 'Italy', dial: '39', lengths: [9, 10] },
	{ code: 'JP', name: 'Japan', dial: '81', lengths: [10] },
	{ code: 'KE', name: 'Kenya', dial: '254', lengths: [9] },
	{ code: 'KW', name: 'Kuwait', dial: '965', lengths: [8] },
	{ code: 'MY', name: 'Malaysia', dial: '60', lengths: [9, 10] },
	{ code: 'MV', name: 'Maldives', dial: '960', lengths: [7] },
	{ code: 'MU', name: 'Mauritius', dial: '230', lengths: [8] },
	{ code: 'MX', name: 'Mexico', dial: '52', lengths: [10] },
	{ code: 'NP', name: 'Nepal', dial: '977', lengths: [10] },
	{ code: 'NL', name: 'Netherlands', dial: '31', lengths: [9] },
	{ code: 'NZ', name: 'New Zealand', dial: '64', lengths: [8, 9, 10] },
	{ code: 'NG', name: 'Nigeria', dial: '234', lengths: [10] },
	{ code: 'NO', name: 'Norway', dial: '47', lengths: [8] },
	{ code: 'OM', name: 'Oman', dial: '968', lengths: [8] },
	{ code: 'PK', name: 'Pakistan', dial: '92', lengths: [10] },
	{ code: 'PH', name: 'Philippines', dial: '63', lengths: [10] },
	{ code: 'PL', name: 'Poland', dial: '48', lengths: [9] },
	{ code: 'PT', name: 'Portugal', dial: '351', lengths: [9] },
	{ code: 'QA', name: 'Qatar', dial: '974', lengths: [8] },
	{ code: 'RU', name: 'Russia', dial: '7', lengths: [10] },
	{ code: 'SA', name: 'Saudi Arabia', dial: '966', lengths: [9] },
	{ code: 'SG', name: 'Singapore', dial: '65', lengths: [8] },
	{ code: 'ZA', name: 'South Africa', dial: '27', lengths: [9] },
	{ code: 'KR', name: 'South Korea', dial: '82', lengths: [9, 10] },
	{ code: 'ES', name: 'Spain', dial: '34', lengths: [9] },
	{ code: 'LK', name: 'Sri Lanka', dial: '94', lengths: [9] },
	{ code: 'SE', name: 'Sweden', dial: '46', lengths: [7, 8, 9] },
	{ code: 'CH', name: 'Switzerland', dial: '41', lengths: [9] },
	{ code: 'TW', name: 'Taiwan', dial: '886', lengths: [9] },
	{ code: 'TZ', name: 'Tanzania', dial: '255', lengths: [9] },
	{ code: 'TH', name: 'Thailand', dial: '66', lengths: [9] },
	{ code: 'TR', name: 'Türkiye', dial: '90', lengths: [10] },
	{ code: 'UG', name: 'Uganda', dial: '256', lengths: [9] },
	{ code: 'AE', name: 'United Arab Emirates', dial: '971', lengths: [9] },
	{ code: 'GB', name: 'United Kingdom', dial: '44', lengths: [10] },
	{ code: 'US', name: 'United States', dial: '1', lengths: [10] },
	{ code: 'VN', name: 'Vietnam', dial: '84', lengths: [9, 10] }
];

export function findCountry(code: string): Country | undefined {
	return COUNTRIES.find((c) => c.code === code.toUpperCase());
}

/**
 * The number as E.164, or null if it does not fit the country. Accepts spaces,
 * dashes, brackets, a leading 0, and the country's own code typed in front.
 */
export function normalisePhone(country: Country, raw: string): string | null {
	let digits = raw.replace(/[\s().-]/g, '');
	if (digits.startsWith('+')) {
		if (!digits.startsWith('+' + country.dial)) return null;
		digits = digits.slice(1 + country.dial.length);
	} else if (
		digits.startsWith(country.dial) &&
		country.lengths.includes(digits.length - country.dial.length)
	) {
		digits = digits.slice(country.dial.length);
	}
	if (!country.lengths.includes(digits.length)) digits = digits.replace(/^0/, '');
	if (!/^\d+$/.test(digits) || !country.lengths.includes(digits.length)) return null;
	if (country.pattern && !country.pattern.test(digits)) return null;
	return `+${country.dial}${digits}`;
}

/** What to tell the user when normalisePhone returns null. */
export function phoneHint(country: Country): string {
	const n = country.lengths;
	const len = n.length === 1 ? `${n[0]}` : `${n[0]}–${n[n.length - 1]}`;
	return country.code === 'IN'
		? 'Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.'
		: `Enter a ${len}-digit ${country.name} number, without +${country.dial}.`;
}

/**
 * "+919876543210" → "+91 9876543210". Older rows saved before the country
 * picker hold 10 bare digits and are Indian.
 */
export function formatPhone(stored: string): string {
	if (!stored.startsWith('+')) return `+91 ${stored}`;
	const digits = stored.slice(1);
	const dial = COUNTRIES.map((c) => c.dial)
		.filter((d) => digits.startsWith(d))
		.sort((a, b) => b.length - a.length)[0];
	return dial ? `+${dial} ${digits.slice(dial.length)}` : stored;
}
