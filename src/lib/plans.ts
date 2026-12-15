/**
 * SymphoKart subscription plans (what merchants pay SymphoKart). The plans
 * themselves live in the database and are edited in Billing → Plans; this
 * file holds the arithmetic every page and email shares. Amounts are in
 * paise. GST is added on top of the price (README product decisions).
 */
export const GST_RATE_PERCENT = 18;

/** Longest plan the form accepts, in months. */
export const MAX_PLAN_MONTHS = 36;

export type Plan = { id: string; name: string; months: number; pricePaise: number };

export type PriceBreakdown = { pricePaise: number; gstPaise: number; totalPaise: number };

export function priceBreakdown(plan: { pricePaise: number }): PriceBreakdown {
	const gstPaise = Math.round((plan.pricePaise * GST_RATE_PERCENT) / 100);
	return { pricePaise: plan.pricePaise, gstPaise, totalPaise: plan.pricePaise + gstPaise };
}

/** "1 month", "3 months", "1 year", "18 months", "2 years". */
export function durationLabel(months: number): string {
	if (months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`;
	return months === 1 ? '1 month' : `${months} months`;
}

/** Price per month, rounded to the rupee. */
export function monthlyPaise(plan: { months: number; pricePaise: number }): number {
	return Math.round(plan.pricePaise / plan.months / 100) * 100;
}

/**
 * What the plan saves against paying month by month, before GST. Compared
 * with the cheapest 1-month plan among `plans`; no saving without one.
 */
export function planSaving(
	plan: { months: number; pricePaise: number },
	plans: readonly { months: number; pricePaise: number }[]
): { paise: number; percent: number } {
	const monthlyPlans = plans.filter((p) => p.months === 1).map((p) => p.pricePaise);
	if (!monthlyPlans.length || plan.months === 1) return { paise: 0, percent: 0 };
	const monthly = Math.min(...monthlyPlans) * plan.months;
	const paise = monthly - plan.pricePaise;
	return paise > 0
		? { paise, percent: Math.round((paise / monthly) * 100) }
		: { paise: 0, percent: 0 };
}

/**
 * Adds calendar months, keeping the time of day. A day that does not exist
 * in the target month moves to its last day: 31 Jan + 1 month = 28/29 Feb.
 */
export function addMonths(start: Date, months: number): Date {
	const d = new Date(start);
	const day = d.getUTCDate();
	d.setUTCDate(1);
	d.setUTCMonth(d.getUTCMonth() + months);
	const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
	d.setUTCDate(Math.min(day, lastDay));
	return d;
}
