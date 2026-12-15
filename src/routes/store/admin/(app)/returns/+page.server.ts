import { requireMerchant } from '$lib/server/identity/guards';
import { listReturns, openReturnCount, type ReturnTab } from '$lib/server/commerce/returns';
import type { PageServerLoad } from './$types';

const TABS: ReturnTab[] = ['open', 'closed', 'all'];

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const t = url.searchParams.get('tab') as ReturnTab | null;
	const tab = t && TABS.includes(t) ? t : 'open';
	const [rows, open] = await Promise.all([listReturns(store.id, tab), openReturnCount(store.id)]);
	return { tab, rows, open };
};
