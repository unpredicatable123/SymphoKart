/**
 * Sympho Admin → Reports: which reports exist and the periods they cover.
 * Months and financial years are India's (IST, April to March).
 */
import { istMonthStart, lastMonths } from './analytics';

export const REPORTS = {
	gst: {
		label: 'GST sales report',
		about: 'Every invoice, for GST returns',
		icon: 'receipt_long',
		file: 'gst-sales',
		period: true,
		/** Each row on its own as PDF: here, the tax invoice itself. */
		rowPdf: true
	},
	payments: {
		label: 'Payments received',
		about: 'Confirmed UPI payments',
		icon: 'payments',
		file: 'payments',
		period: true,
		rowPdf: false
	},
	stores: {
		label: 'Stores',
		about: 'Every store, owner and plan',
		icon: 'storefront',
		file: 'stores',
		period: false,
		rowPdf: false
	},
	renewals: {
		label: 'Renewals',
		about: 'Plans ending, renewed or not',
		icon: 'autorenew',
		file: 'renewals',
		period: true,
		rowPdf: false
	}
} as const;
export type ReportKey = keyof typeof REPORTS;

export const isReport = (v: unknown): v is ReportKey => typeof v === 'string' && v in REPORTS;

export type ReportPeriod = { key: string; label: string; from: Date; to: Date };

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const FY = /^fy-(\d{4})$/;

export const fyName = (start: number) =>
	`FY ${start}-${String((start + 1) % 100).padStart(2, '0')}`;

/** "2026-12" (an IST month) or "fy-2026" (April 2026 to March 2027); null otherwise. */
export function parsePeriod(key: string | null): ReportPeriod | null {
	if (!key) return null;
	const m = MONTH.exec(key);
	if (m) {
		const y = Number(m[1]);
		const mo = Number(m[2]) - 1;
		const label = new Intl.DateTimeFormat('en-IN', {
			month: 'short',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(y, mo, 15)));
		return { key, label, from: istMonthStart(y, mo), to: istMonthStart(y, mo + 1) };
	}
	const f = FY.exec(key);
	if (f) {
		const y = Number(f[1]);
		return { key, label: fyName(y), from: istMonthStart(y, 3), to: istMonthStart(y + 1, 3) };
	}
	return null;
}

/** The choices in the period menus: the last 12 months, newest first, then 3 financial years. */
export function periodOptions(now: number): { key: string; label: string }[] {
	const months = lastMonths(now, 12).reverse();
	const [y, m] = months[0]!.split('-').map(Number);
	const fy = m! >= 4 ? y! : y! - 1;
	return [
		...months.map((k) => ({ key: k, label: parsePeriod(k)!.label })),
		...[fy, fy - 1, fy - 2].map((s) => ({ key: `fy-${s}`, label: fyName(s) }))
	];
}
