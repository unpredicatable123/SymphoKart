/**
 * Periods for the merchant's Analytics page (Phase 6). Every period ends
 * today and is compared with the same number of days just before it. Days are
 * India's calendar days, as "YYYY-MM-DD" strings, whatever zone the server is in.
 */
const DAY_MS = 86_400_000;
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export const SALES_PERIODS = ['7', '30', '90', '365'] as const;
export type SalesPeriod = (typeof SALES_PERIODS)[number];

export const SALES_PERIOD_LABEL: Record<SalesPeriod, string> = {
	'7': '7 days',
	'30': '30 days',
	'90': '90 days',
	'365': '12 months'
};

export const readPeriod = (v: string | null): SalesPeriod =>
	(SALES_PERIODS as readonly string[]).includes(v ?? '') ? (v as SalesPeriod) : '30';

export const istDay = (at: number) => new Date(at + IST_OFFSET_MS).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) =>
	new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export type Range = { from: string; to: string };

/** Both ranges include their first and last day. */
export function periodRanges(
	period: SalesPeriod,
	now: number
): { current: Range; previous: Range } {
	const days = Number(period);
	const to = istDay(now);
	const from = addDays(to, 1 - days);
	return { current: { from, to }, previous: { from: addDays(from, -days), to: addDays(from, -1) } };
}

/** Days per column: a day each up to 30 days, then weeks, then months of 30 days or so. */
const DAYS_PER_BUCKET: Record<SalesPeriod, number> = { '7': 1, '30': 1, '90': 7, '365': 31 };

export type DayTotal = { day: string; orders: number; netPaise: number };
export type Bucket = {
	from: string;
	to: string;
	orders: number;
	netPaise: number;
	previousPaise: number;
};

/**
 * Group days into chart columns, oldest first, each beside the matching days
 * of the previous period. Grouping counts back from today, so only the oldest
 * column can be shorter than the rest.
 */
export function bucketSales(
	period: SalesPeriod,
	now: number,
	current: DayTotal[],
	previous: DayTotal[]
): Bucket[] {
	const size = DAYS_PER_BUCKET[period];
	const ranges = periodRanges(period, now);
	const days = Number(period);
	const cur = new Map(current.map((d) => [d.day, d]));
	const prev = new Map(previous.map((d) => [d.day, d]));
	const out: Bucket[] = [];
	for (let end = days - 1; end >= 0; end -= size) {
		const start = Math.max(0, end - size + 1);
		const b: Bucket = {
			from: addDays(ranges.current.from, start),
			to: addDays(ranges.current.from, end),
			orders: 0,
			netPaise: 0,
			previousPaise: 0
		};
		for (let i = start; i <= end; i++) {
			const c = cur.get(addDays(ranges.current.from, i));
			b.orders += c?.orders ?? 0;
			b.netPaise += c?.netPaise ?? 0;
			b.previousPaise += prev.get(addDays(ranges.previous.from, i))?.netPaise ?? 0;
		}
		out.unshift(b);
	}
	return out;
}

/** Whole-percent change, or null when there is nothing to compare with. */
export function changePercent(current: number, previous: number): number | null {
	return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}

/**
 * One CSV cell. Quotes what needs quoting, and stops a product name such as
 * "=HYPERLINK(…)" from running as a formula when the file opens in Excel.
 */
export function csvCell(v: string | number): string {
	if (typeof v === 'number') return String(v);
	const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
	return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const toCsv = (rows: (string | number)[][]) =>
	// The byte-order mark makes Excel read ₹ and Indian languages correctly.
	'\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
