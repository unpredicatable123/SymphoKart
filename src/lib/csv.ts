/**
 * CSV for spreadsheets (Excel, Google Sheets). Quotes every field that needs
 * it, and stops a cell that starts with = + - @ from running as a formula
 * when the file is opened (CSV injection), unless it is a plain number.
 */
export type CsvValue = string | number | null | undefined;

const NUMBER = /^-?\d+(\.\d+)?$/;

function field(v: CsvValue): string {
	if (v == null) return '';
	let s = String(v);
	if (/^[=+\-@\t\r]/.test(s) && !NUMBER.test(s)) s = `'${s}`;
	return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Header row, then data rows, CRLF line ends, with a BOM so Excel reads UTF-8 (₹, names). */
export function toCsv(header: string[], rows: CsvValue[][]): string {
	return '\uFEFF' + [header, ...rows].map((r) => r.map(field).join(',')).join('\r\n') + '\r\n';
}

/** Paise as plain rupees with two decimals ("17700.00"), so spreadsheets can add them up. */
export const rupees = (paise: number | null | undefined) =>
	paise == null ? '' : (paise / 100).toFixed(2);
