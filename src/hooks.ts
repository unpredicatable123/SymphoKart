import type { Reroute } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import { resolveHost, routePrefixFor } from '$lib/tenant/host';

/**
 * Host-based routing. SvelteKit routes by path, so the host decides which
 * route folder serves the request:
 *
 *   symphokart.com/pricing          → src/routes/site/pricing
 *   admin.symphokart.com/stores     → src/routes/platform/(app)/stores
 *   acme.symphokart.com/            → src/routes/store/(storefront)
 *   acme.symphokart.com/admin       → src/routes/store/admin/(app)
 *
 * Every path is prefixed, so no host can reach another host's pages.
 * Runs on the server and in the browser; the URL bar is never changed.
 */
export const reroute: Reroute = ({ url }) => {
	const prefix = routePrefixFor(resolveHost(url.host, env.PUBLIC_ROOT_DOMAIN || 'localhost'));
	return url.pathname === '/' ? prefix : prefix + url.pathname;
};
