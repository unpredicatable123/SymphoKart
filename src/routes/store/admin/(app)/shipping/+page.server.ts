import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Shipping became the stages of Orders; old links and bookmarks lead there. */
export const load: PageServerLoad = ({ url }) => {
	const tab = url.searchParams.get('tab');
	redirect(303, `/admin/orders?stage=${tab === 'ship' || tab === 'transit' ? tab : 'pack'}`);
};
