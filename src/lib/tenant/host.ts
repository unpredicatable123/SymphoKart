import { isReservedSubdomain } from './reserved';

/**
 * What a request's host points at. This is the only place that decides it,
 * and it uses nothing but the host: never a value the client sends in the
 * body, a query string or a header of its choosing (README core rule 2).
 *
 * - marketing: the root domain (symphokart.com)
 * - platform:  admin.symphokart.com (Sympho Admin)
 * - store:     {slug}.symphokart.com (storefront, and /admin for the merchant)
 * - redirect:  www.symphokart.com → the root domain
 * - unknown:   a reserved subdomain, a nested subdomain, or a foreign host.
 *              Custom merchant domains (Phase 4) will resolve from here.
 */
export type HostTarget =
	| { kind: 'marketing' }
	| { kind: 'platform' }
	| { kind: 'store'; slug: string }
	| { kind: 'redirect'; to: string }
	| { kind: 'unknown' };

export const PLATFORM_SUBDOMAIN = 'admin';

/** Lowercase, drop the port and any trailing dot. */
export function normaliseHost(host: string): string {
	let h = host.trim().toLowerCase();
	// IPv6 literals are never a tenant host; keep the brackets so they fail to match.
	if (!h.startsWith('[')) h = h.replace(/:\d+$/, '');
	return h.replace(/\.$/, '');
}

export function resolveHost(rawHost: string, rootDomain: string): HostTarget {
	const host = normaliseHost(rawHost);
	const root = normaliseHost(rootDomain);

	if (!root) return { kind: 'unknown' };
	if (host === root) return { kind: 'marketing' };
	if (!host.endsWith('.' + root)) return { kind: 'unknown' };

	const sub = host.slice(0, -(root.length + 1));
	// Only one label: acme.symphokart.com, never a.b.symphokart.com.
	if (!sub || sub.includes('.')) return { kind: 'unknown' };

	if (sub === PLATFORM_SUBDOMAIN) return { kind: 'platform' };
	if (sub === 'www') return { kind: 'redirect', to: root };
	if (isReservedSubdomain(sub)) return { kind: 'unknown' };
	if (!isValidSlugShape(sub)) return { kind: 'unknown' };

	return { kind: 'store', slug: sub };
}

/**
 * The internal route folder each host is served from. `reroute` prefixes the
 * path with it, so a store host can never reach a platform page: the URL
 * `acme.symphokart.com/stores` becomes `/store/stores`, which does not exist.
 */
export const ROUTE_PREFIX = {
	marketing: '/site',
	platform: '/platform',
	store: '/store',
	unknown: '/unknown'
} as const;

export function routePrefixFor(target: HostTarget): string {
	switch (target.kind) {
		case 'marketing':
			return ROUTE_PREFIX.marketing;
		case 'platform':
			return ROUTE_PREFIX.platform;
		case 'store':
			return ROUTE_PREFIX.store;
		default:
			return ROUTE_PREFIX.unknown;
	}
}

// ---------------------------------------------------------------------------
// Store names (subdomain slugs)
// ---------------------------------------------------------------------------

export const SLUG_MIN = 3;
export const SLUG_MAX = 30;

const SLUG_SHAPE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

function isValidSlugShape(s: string): boolean {
	// No double hyphens: this also rules out punycode look-alikes (xn--).
	const lengthOk = s.length >= SLUG_MIN && s.length <= SLUG_MAX;
	return lengthOk && SLUG_SHAPE.test(s) && !s.includes('--');
}

/** Returns a plain-language problem with a proposed store name, or null if it is fine. */
export function slugProblem(slug: string): string | null {
	if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters.`;
	if (slug.length > SLUG_MAX) return `Use at most ${SLUG_MAX} characters.`;
	if (!SLUG_SHAPE.test(slug))
		return 'Use lowercase letters, numbers and hyphens, starting and ending with a letter or number.';
	if (slug.includes('--')) return 'Hyphens cannot sit next to each other.';
	if (isReservedSubdomain(slug)) return 'This name is reserved for SymphoKart.';
	return null;
}

/** "Priya's Kitchen & Co." → "priyas-kitchen-co" */
export function slugify(name: string): string {
	return name
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, SLUG_MAX)
		.replace(/-+$/g, '');
}
