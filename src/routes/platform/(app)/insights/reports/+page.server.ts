import { error } from '@sveltejs/kit';
import { buildReport } from '$lib/server/platform-ops/reports';
import { isReport, parsePeriod, periodOptions, REPORTS } from '$lib/reports';
import type { PageServerLoad } from './$types';

/** Rows shown on the page; the download always has them all. */
const VIEW_LIMIT = 500;

export const load: PageServerLoad = async ({ url }) => {
	const periods = periodOptions(Date.now());
	const asked = url.searchParams.get('report');
	if (!asked) return { periods, view: null };
	if (!isReport(asked)) error(404, 'There is no such report.');

	const info = REPORTS[asked];
	const period = info.period
		? (parsePeriod(url.searchParams.get('period')) ?? parsePeriod(periods[0]!.key)!)
		: null;
	const table = await buildReport(asked, period, Date.now());

	return {
		periods,
		view: {
			report: asked,
			label: info.label,
			period: period ? { key: period.key, label: period.label } : null,
			header: table.header,
			rows: table.rows.slice(0, VIEW_LIMIT),
			total: table.rows.length,
			download: `/insights/reports/${asked}${period ? `?period=${period.key}` : ''}`
		}
	};
};
