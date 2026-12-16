/**
 * SymphoKart subscription plans (what merchants pay SymphoKart). The plans
 * themselves live in the database and are edited in Billing → Plans; this
 * file holds the arithmetic every page and email shares. Amounts are in
 * paise, rates in basis points (1800 = 18%). A plan's discount comes off its
 * price before GST, and GST is charged on what is left.
 */
export const DEFAULT_GST_RATE_BP = 1800;
export const MAX_GST_RATE_BP = 2800;
export const MAX_DISCOUNT_BP = 9000;

/** Longest plan the form accepts, in months (5 years). */
export const MAX_PLAN_MONTHS = 60;

export type Plan = {
	id: string;
	name: string;
	months: number;
	pricePaise: number;
	gstRateBp: number;
	discountBp: number;
};

type Priced = { pricePaise: number; gstRateBp?: number; discountBp?: number };

export type PriceBreakdown = {
	/** The plan's price before the discount. */
	listPaise: number;
	discountPaise: number;
	/** The taxable value: price after the discount, before GST. */
	pricePaise: number;
	gstRateBp: number;
	gstPaise: number;
	totalPaise: number;
};

export function priceBreakdown(plan: Priced): PriceBreakdown {
	const gstRateBp = plan.gstRateBp ?? DEFAULT_GST_RATE_BP;
	const discountPaise = Math.round((plan.pricePaise * (plan.discountBp ?? 0)) / 10_000);
	const pricePaise = plan.pricePaise - discountPaise;
	const gstPaise = Math.round((pricePaise * gstRateBp) / 10_000);
	return {
		listPaise: plan.pricePaise,
		discountPaise,
		pricePaise,
		gstRateBp,
		gstPaise,
		totalPaise: pricePaise + gstPaise
	};
}

/** 1800 → "18", 1250 → "12.5". */
export function percentText(bp: number): string {
	return String(Math.round(bp) / 100);
}

/** Whole years when the length allows, else months: the form's unit. */
export function durationParts(months: number): { count: number; unit: 'months' | 'years' } {
	return months % 12 === 0
		? { count: months / 12, unit: 'years' }
		: { count: months, unit: 'months' };
}

/** "1 month", "3 months", "1 year", "18 months", "2 years". */
export function durationLabel(months: number): string {
	if (months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`;
	return months === 1 ? '1 month' : `${months} months`;
}

/** Price per month after any discount, before GST, rounded to the rupee. */
export function monthlyPaise(plan: Priced & { months: number }): number {
	return Math.round(priceBreakdown(plan).pricePaise / plan.months / 100) * 100;
}

/**
 * What the plan saves against paying month by month, before GST. Compared
 * with the cheapest 1-month plan among `plans`; no saving without one.
 */
export function planSaving(
	plan: Priced & { months: number },
	plans: readonly (Priced & { months: number })[]
): { paise: number; percent: number } {
	const net = (p: Priced) => priceBreakdown(p).pricePaise;
	const monthlyPlans = plans.filter((p) => p.months === 1).map(net);
	if (!monthlyPlans.length || plan.months === 1) return { paise: 0, percent: 0 };
	const monthly = Math.min(...monthlyPlans) * plan.months;
	const paise = monthly - net(plan);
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
