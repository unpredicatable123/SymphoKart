import { env } from '$env/dynamic/public';
import { PLATFORM_SUBDOMAIN } from '$lib/tenant/host';

/**
 * Absolute URLs for emails and cross-host links. The scheme and port are
 * taken from the current request, so they are right in dev
 * (http://acme.localhost:5173) and in production (https://acme.symphokart.com).
 */
function base(current: URL, host: string): string {
	return `${current.protocol}//${host}${current.port ? ':' + current.port : ''}`;
}

function root(): string {
	return (env.PUBLIC_ROOT_DOMAIN || 'localhost').toLowerCase();
}

export function storeUrl(current: URL, slug: string, pathname = '/'): string {
	return base(current, `${slug}.${root()}`) + pathname;
}

export function platformUrl(current: URL, pathname = '/'): string {
	return base(current, `${PLATFORM_SUBDOMAIN}.${root()}`) + pathname;
}

/** The marketing site (symphokart.com). */
export function rootUrl(current: URL, pathname = '/'): string {
	return base(current, root()) + pathname;
}

export function storeDisplayHost(slug: string): string {
	return `${slug}.${root()}`;
}
