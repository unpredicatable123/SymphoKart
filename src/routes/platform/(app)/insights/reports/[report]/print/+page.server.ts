import { error } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { buildReport } from '$lib/server/platform-ops/reports';
import { audit } from '$lib/server/platform-ops/audit';
import { isReport, parsePeriod, REPORTS } from '$lib/reports';
import type { PageServerLoad } from './$types';

/**
 * A report, or one row of it (?id=), laid out to print. The page opens the
 * browser's print dialog, where it is saved as PDF. Written to the audit log
 * like a CSV download.
 */
export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requirePlatformUser(locals);
	if (!isReport(params.report)) error(404, 'There is no such report.');
	const info = REPORTS[params.report];
	const period = parsePeriod(url.searchParams.get('period'));
	if (info.period && !period) error(400, 'Choose a month or financial year.');

	const table = await buildReport(params.report, info.period ? period : null, Date.now());
	const id = url.searchParams.get('id');
	const index = id ? table.ids.indexOf(id) : -1;
	if (id && (!info.rowPdf || index < 0)) error(404, 'That row is not in this report.');

	await audit({
		actorType: 'platform',
		actorId: user.id,
		action: 'report.downloaded',
		metadata: {
			report: params.report,
			period: info.period ? period!.key : null,
			format: 'pdf',
			row: id ?? null
		}
	});

	return {
		label: info.label,
		period: info.period ? period!.label : null,
		header: table.header,
		rows: index >= 0 ? [table.rows[index]!] : table.rows,
		single: index >= 0,
		printedAt: new Date()
	};
};
