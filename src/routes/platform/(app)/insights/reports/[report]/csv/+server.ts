import { error } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { toCsv } from '$lib/csv';
import { buildReport } from '$lib/server/platform-ops/reports';
import { audit } from '$lib/server/platform-ops/audit';
import { isReport, parsePeriod, REPORTS } from '$lib/reports';
import type { RequestHandler } from './$types';

/** Downloads one report as CSV. Every download is written to the activity log. */
export const GET: RequestHandler = async ({ locals, params, url }) => {
	const user = requirePlatformUser(locals);
	if (!isReport(params.report)) error(404, 'There is no such report.');
	const info = REPORTS[params.report];
	const period = parsePeriod(url.searchParams.get('period'));
	if (info.period && !period) error(400, 'Choose a month or financial year.');

	const report = await buildReport(params.report, info.period ? period : null, Date.now());
	const csv = toCsv(report.header, report.rows);
	await audit({
		actorType: 'platform',
		actorId: user.id,
		action: 'report.downloaded',
		metadata: {
			report: params.report,
			period: info.period ? period!.key : null,
			format: 'csv'
		}
	});

	const name = `symphokart-${info.file}${info.period ? `-${period!.key}` : ''}.csv`;
	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${name}"`,
			'cache-control': 'private, no-store'
		}
	});
};
