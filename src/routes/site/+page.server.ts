import { dev } from '$app/environment';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	// In development, show shortcuts to the other hosts.
	const port = url.port ? ':' + url.port : '';
	return {
		devLinks: dev
			? {
					admin: `${url.protocol}//admin.${url.hostname}${port}/`,
					storeExample: `${url.protocol}//yourstore.${url.hostname}${port}/admin`
				}
			: null
	};
};
