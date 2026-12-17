import { error } from '@sveltejs/kit';
import { buildReport } from '$lib/server/platform-ops/reports';
import { isReport, parsePeriod, periodOptions, REPORTS } from '$lib/reports';
import type { PageServerLoad } from './$types';

/** Rows shown on the page; the downloads always have them all. */
const VIEW_LIMIT = 500;

export const load: PageServerLoad = async ({ params, url }) => {
	if (!isReport(params.report)) error(404, 'There is no such report.');
	const info = REPORTS[params.report];
	const periods = periodOptions(Date.now());
	const period = info.period
		? (parsePeriod(url.searchParams.get('period')) ?? parsePeriod(periods[0]!.key)!)
		: null;
	const table = await buildReport(params.report, period, Date.now());

	return {
		report: params.report,
		label: info.label,
		rowPdf: info.rowPdf,
		periods: info.period ? periods : [],
		period: period ? { key: period.key, label: period.label } : null,
		header: table.header,
		rows: table.rows.slice(0, VIEW_LIMIT),
		ids: table.ids.slice(0, VIEW_LIMIT),
		total: table.rows.length
	};
};
