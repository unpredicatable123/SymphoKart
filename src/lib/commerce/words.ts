/**
 * Amounts in words, Indian style (lakh, crore), as printed on invoices:
 * 123456789 paise → "Rupees twelve lakh thirty-four thousand five hundred
 * sixty-seven and eighty-nine paise only".
 */
const ONES = [
	'',
	'one',
	'two',
	'three',
	'four',
	'five',
	'six',
	'seven',
	'eight',
	'nine',
	'ten',
	'eleven',
	'twelve',
	'thirteen',
	'fourteen',
	'fifteen',
	'sixteen',
	'seventeen',
	'eighteen',
	'nineteen'
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function belowHundred(n: number): string {
	if (n < 20) return ONES[n]!;
	const t = TENS[Math.floor(n / 10)]!;
	return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

function belowThousand(n: number): string {
	const h = Math.floor(n / 100);
	const rest = n % 100;
	return [h ? `${ONES[h]} hundred` : '', rest ? belowHundred(rest) : ''].filter(Boolean).join(' ');
}

export function numberInWords(n: number): string {
	if (n === 0) return 'zero';
	const parts: string[] = [];
	const crore = Math.floor(n / 1_00_00_000);
	const lakh = Math.floor((n % 1_00_00_000) / 1_00_000);
	const thousand = Math.floor((n % 1_00_000) / 1000);
	const rest = n % 1000;
	if (crore) parts.push(`${numberInWords(crore)} crore`);
	if (lakh) parts.push(`${belowHundred(lakh)} lakh`);
	if (thousand) parts.push(`${belowHundred(thousand)} thousand`);
	if (rest) parts.push(belowThousand(rest));
	return parts.join(' ');
}

export function rupeesInWords(paise: number): string {
	const rupees = Math.floor(paise / 100);
	const p = paise % 100;
	const words = `Rupees ${numberInWords(rupees)}${p ? ` and ${belowHundred(p)} paise` : ''} only`;
	return words;
}
