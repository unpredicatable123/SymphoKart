import { requireMerchant } from '$lib/server/identity/guards';
import { listReturns, type ReturnTab } from '$lib/server/commerce/returns';
import { returnLinks } from '$lib/server/flow/order';
import type { PageServerLoad } from './$types';

const TABS: ReturnTab[] = ['open', 'closed', 'all'];

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	const t = url.searchParams.get('tab') as ReturnTab | null;
	const tab = t && TABS.includes(t) ? t : 'open';
	const rows = await listReturns(store.id, tab);
	return { tab, rows: rows.map((r) => ({ ...r, links: returnLinks(r, user.access) })) };
};
