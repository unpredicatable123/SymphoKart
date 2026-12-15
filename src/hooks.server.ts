import { redirect, type Handle, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import { resolveHost, routePrefixFor } from '$lib/tenant/host';
import { findStoreBySlug } from '$lib/server/stores';
import { validatePlatformSession } from '$lib/server/auth/platform';
import { validateMerchantSession } from '$lib/server/auth/merchant';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from '$lib/server/auth/cookies';

/** Route groups that need a signed-in user. Checked here, not in layouts,
 *  because form actions run before layout loads. */
const PLATFORM_APP = '/platform/(app)';
const MERCHANT_APP = '/store/admin/(app)';

const isAdminPath = (p: string) => p === '/admin' || p.startsWith('/admin/');

export const handle: Handle = async ({ event, resolve }) => {
	const target = resolveHost(event.url.host, env.PUBLIC_ROOT_DOMAIN || 'localhost');

	if (target.kind === 'redirect') {
		const port = event.url.port ? ':' + event.url.port : '';
		redirect(
			308,
			`${event.url.protocol}//${target.to}${port}${event.url.pathname}${event.url.search}`
		);
	}

	event.locals.host = target;
	event.locals.store = null;
	event.locals.platformUser = null;
	event.locals.merchantUser = null;

	// The route must belong to this host's folder. `reroute` guarantees it;
	// this is the second lock on the same door.
	const routeId = event.route.id;
	const prefix = routePrefixFor(target);
	if (routeId && routeId !== prefix && !routeId.startsWith(prefix + '/')) {
		return new Response('Not found', { status: 404 });
	}

	if (target.kind === 'platform') {
		await loadPlatformUser(event);
		if (routeId?.startsWith(PLATFORM_APP) && !event.locals.platformUser) {
			redirect(303, loginRedirect('/login', event.url));
		}
	}

	if (target.kind === 'store') {
		// The store comes from the host and nothing else (README core rule 2).
		event.locals.store = await findStoreBySlug(target.slug);

		if (event.locals.store && isAdminPath(event.url.pathname)) {
			await loadMerchantUser(event, event.locals.store.id);
			if (routeId?.startsWith(MERCHANT_APP) && !event.locals.merchantUser) {
				redirect(303, loginRedirect('/admin/login', event.url));
			}
		}
	}

	// Storefront and marketing pages are always light (design.md §8);
	// the two admin consoles follow the viewer's theme choice.
	const lockLight =
		target.kind === 'marketing' || (target.kind === 'store' && !isAdminPath(event.url.pathname));

	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%theme.attrs%', lockLight ? 'data-theme="light" data-theme-locked' : '')
	});

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	// Invite links carry a token in the path: never send the path to other sites.
	response.headers.set('Referrer-Policy', 'same-origin');
	if (event.locals.platformUser || event.locals.merchantUser) {
		response.headers.set('Cache-Control', 'private, no-store');
	}
	return response;
};

async function loadPlatformUser(event: RequestEvent) {
	const token = readSessionCookie(event.cookies, 'platform');
	if (!token) return;
	const session = await validatePlatformSession(token);
	if (!session) {
		clearSessionCookie(event.cookies, 'platform');
		return;
	}
	setSessionCookie(event.cookies, 'platform', token, session.expiresAt);
	event.locals.platformUser = session.user;
}

async function loadMerchantUser(event: RequestEvent, storeId: string) {
	const token = readSessionCookie(event.cookies, 'merchant');
	if (!token) return;
	const session = await validateMerchantSession(storeId, token);
	if (!session) {
		clearSessionCookie(event.cookies, 'merchant');
		return;
	}
	setSessionCookie(event.cookies, 'merchant', token, session.expiresAt);
	event.locals.merchantUser = session.user;
}

function loginRedirect(loginPath: string, url: URL): string {
	const next = url.pathname + url.search;
	return next === '/' || next === '/admin'
		? loginPath
		: `${loginPath}?next=${encodeURIComponent(next)}`;
}
