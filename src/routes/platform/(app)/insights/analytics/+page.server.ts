import {
	endingSoon,
	lapsed,
	monthlyRevenue,
	revenueByPlan,
	revenueTotals,
	subscriptionStats
} from '$lib/server/platform-ops/analytics';
import { fyLabel, isAnalyticsPeriod, type AnalyticsPeriod } from '$lib/analytics';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const asked = url.searchParams.get('period');
	const period: AnalyticsPeriod = isAnalyticsPeriod(asked) ? asked : 'this_fy';
	const now = Date.now();
	const [totals, months, plans, stats, ending, ended] = await Promise.all([
		revenueTotals(now),
		monthlyRevenue(now),
		revenueByPlan(period, now),
		subscriptionStats(period, now),
		endingSoon(now),
		lapsed(now)
	]);
	return { period, fy: fyLabel(now), totals, months, plans, stats, ending, ended, now };
};
