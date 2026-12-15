/**
 * SymphoKart subscription plans (what merchants pay SymphoKart).
 * Amounts are in paise. GST is added on top of the price (README product
 * decisions). Change prices here; every page and email reads from this list.
 */
export const GST_RATE_PERCENT = 18;

export type PlanMonths = 1 | 3 | 6 | 12;

export type Plan = { months: PlanMonths; label: string; pricePaise: number };

export const PLANS: readonly Plan[] = [
	{ months: 1, label: '1 month', pricePaise: 5_000_00 },
	{ months: 3, label: '3 months', pricePaise: 13_500_00 },
	{ months: 6, label: '6 months', pricePaise: 25_000_00 },
	{ months: 12, label: '1 year', pricePaise: 50_000_00 }
];

export function findPlan(months: number): Plan | null {
	return PLANS.find((p) => p.months === months) ?? null;
}

export type PriceBreakdown = { pricePaise: number; gstPaise: number; totalPaise: number };

export function priceBreakdown(plan: Plan): PriceBreakdown {
	const gstPaise = Math.round((plan.pricePaise * GST_RATE_PERCENT) / 100);
	return { pricePaise: plan.pricePaise, gstPaise, totalPaise: plan.pricePaise + gstPaise };
}

/** What the plan saves against paying month by month, before GST. */
export function planSaving(plan: Plan): { paise: number; percent: number } {
	const monthly = PLANS[0]!.pricePaise * plan.months;
	const paise = monthly - plan.pricePaise;
	return { paise, percent: paise > 0 ? Math.round((paise / monthly) * 100) : 0 };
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
