import { merchantSubscriptions, revenueByPlan } from '$lib/server/platform-ops/analytics';
import { listPlans } from '$lib/server/billing/plans';
import { durationLabel } from '$lib/plans';
import { parsePeriod, periodOptions } from '$lib/reports';
import type { PageServerLoad } from './$types';

/** The subscription filter: running plans, renewed ones, or plans that ended unrenewed. */
const STATUS_FILTERS = ['active', 'renewed', 'lapsed'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

export const load: PageServerLoad = async ({ url }) => {
	const now = Date.now();

	// Revenue: one month or one financial year at a time.
	const options = periodOptions(now);
	const period = parsePeriod(url.searchParams.get('period')) ?? parsePeriod(options[0]!.key)!;
	const view = period.key.startsWith('fy-') ? 'year' : 'month';

	const [revenue, merchants, offered] = await Promise.all([
		revenueByPlan(period),
		merchantSubscriptions(now),
		listPlans()
	]);

	// Subscriptions: filtered by plan and by where the store stands.
	const plans = [...new Set(merchants.map((m) => m.plan))].sort((a, b) => a.localeCompare(b));
	const askedPlan = url.searchParams.get('plan') ?? '';
	const plan = plans.includes(askedPlan) ? askedPlan : '';
	const askedStatus = url.searchParams.get('status') ?? '';
	const status = (STATUS_FILTERS as readonly string[]).includes(askedStatus)
		? (askedStatus as StatusFilter)
		: '';

	// Plan length: every length on offer, and any a store is still on.
	const lengthMonths = [
		...new Set([...offered.map((p) => p.months), ...merchants.map((m) => m.months)])
	].sort((a, b) => a - b);
	const askedLength = Number(url.searchParams.get('length'));
	const length = lengthMonths.includes(askedLength) ? askedLength : 0;
	const byName = plan ? merchants.filter((m) => m.plan === plan) : merchants;
	const lengths = lengthMonths.map((months) => ({
		months,
		label: durationLabel(months),
		count: byName.filter((m) => m.months === months).length
	}));

	const onPlan = length ? byName.filter((m) => m.months === length) : byName;
	const matches = (m: (typeof merchants)[number], s: StatusFilter) =>
		s === 'active' ? m.status !== 'lapsed' : m.status === s;

	return {
		view,
		period: period.key,
		months: options.filter((o) => !o.key.startsWith('fy-')),
		years: options.filter((o) => o.key.startsWith('fy-')),
		revenue,
		revenueTotal: revenue.reduce((s, r) => s + r.totalPaise, 0),
		plans,
		plan,
		lengths,
		length,
		lengthTotal: byName.length,
		status,
		counts: {
			active: onPlan.filter((m) => matches(m, 'active')).length,
			renewed: onPlan.filter((m) => matches(m, 'renewed')).length,
			lapsed: onPlan.filter((m) => matches(m, 'lapsed')).length
		},
		merchants: status ? onPlan.filter((m) => matches(m, status)) : onPlan
	};
};
