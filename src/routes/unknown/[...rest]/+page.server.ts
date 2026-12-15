import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Reserved subdomains, nested subdomains and foreign hosts land here. */
export const load: PageServerLoad = () => {
	error(404, 'There is no SymphoKart store at this address.');
};
