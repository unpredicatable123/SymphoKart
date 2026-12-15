/**
 * Date ranges for Sympho Admin → Analytics. Months and financial years are
 * India's (IST, April to March), whatever time zone the server runs in.
 */

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** IST calendar year and month (0-11) of an instant. */
function istParts(at: number) {
	const d = new Date(at + IST_OFFSET_MS);
	return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
}

/** The instant an IST month starts. Month may run past 0-11; Date.UTC normalises it. */
export function istMonthStart(y: number, m: number): Date {
	return new Date(Date.UTC(y, m, 1) - IST_OFFSET_MS);
}

/** "2026-12" for the IST month an instant falls in. */
export function monthKey(at: Date | number): string {
	const { y, m } = istParts(typeof at === 'number' ? at : at.getTime());
	return `${y}-${String(m + 1).padStart(2, '0')}`;
}

/** Keys of the last `count` IST months, oldest first, ending with the current one. */
export function lastMonths(now: number, count: number): string[] {
	const { y, m } = istParts(now);
	return Array.from({ length: count }, (_, i) => monthKey(istMonthStart(y, m - count + 1 + i)));
}

export const ANALYTICS_PERIODS = [
	'this_month',
	'last_month',
	'last_3_months',
	'this_fy',
	'last_fy',
	'all'
] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

export const PERIOD_LABEL: Record<AnalyticsPeriod, string> = {
	this_month: 'This month',
	last_month: 'Last month',
	last_3_months: 'Last 3 months',
	this_fy: 'This financial year',
	last_fy: 'Last financial year',
	all: 'All time'
};

export const isAnalyticsPeriod = (v: unknown): v is AnalyticsPeriod =>
	typeof v === 'string' && (ANALYTICS_PERIODS as readonly string[]).includes(v);

/** [from, to) for a period. `all` starts at the epoch. */
export function periodRange(period: AnalyticsPeriod, now: number): { from: Date; to: Date } {
	const { y, m } = istParts(now);
	const fyStartYear = m >= 3 ? y : y - 1; // April is month 3
	switch (period) {
		case 'this_month':
			return { from: istMonthStart(y, m), to: istMonthStart(y, m + 1) };
		case 'last_month':
			return { from: istMonthStart(y, m - 1), to: istMonthStart(y, m) };
		case 'last_3_months':
			return { from: istMonthStart(y, m - 2), to: istMonthStart(y, m + 1) };
		case 'this_fy':
			return { from: istMonthStart(fyStartYear, 3), to: istMonthStart(fyStartYear + 1, 3) };
		case 'last_fy':
			return { from: istMonthStart(fyStartYear - 1, 3), to: istMonthStart(fyStartYear, 3) };
		case 'all':
			return { from: new Date(0), to: new Date(now + 1) };
	}
}

/** "FY 2026-27" for the financial year an instant falls in. */
export function fyLabel(now: number): string {
	const { y, m } = istParts(now);
	const start = m >= 3 ? y : y - 1;
	return `FY ${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** Renewed share of ended subscriptions, as a whole percent; null when none ended. */
export function renewalRate(ended: number, renewed: number): number | null {
	return ended > 0 ? Math.round((renewed / ended) * 100) : null;
}
