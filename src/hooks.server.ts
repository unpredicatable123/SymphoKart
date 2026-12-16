import { redirect, type Handle, type HandleServerError, type RequestEvent } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/public';
import { resolveHost, routePrefixFor } from '$lib/tenant/host';
import { findStoreBySlug } from '$lib/server/tenant/stores';
import { findStoreByDomain } from '$lib/server/tenant/domains';
import { requestMeta, validatePlatformSession } from '$lib/server/identity/platform';
import { validateMerchantSession } from '$lib/server/identity/merchant';
import { validateCustomerSession } from '$lib/server/identity/customer';
import { isPreviewing } from '$lib/server/storefront/preview';
import { areaForRoute, canAccess } from '$lib/identity/merchant-access';
import { logSupportView, validateSupportSession } from '$lib/server/platform-ops/support-access';
import {
	clearSessionCookie,
	readSessionCookie,
	setSessionCookie
} from '$lib/server/identity/cookies';

/** Route groups that need a signed-in user. Checked here, not in layouts,
 *  because form actions run before layout loads. */
const PLATFORM_APP = '/platform/(app)';
const MERCHANT_APP = '/store/admin/(app)';
const STOREFRONT = '/store/(storefront)';
const CUSTOMER_APP = '/store/(storefront)/account/(app)';

const isAdminPath = (p: string) => p === '/admin' || p.startsWith('/admin/');
/** The only request a support viewer may make that is not a page view: leaving. */
const SUPPORT_EXIT = '/store/admin/support/exit';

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
	event.locals.platformSessionId = null;
	event.locals.merchantUser = null;
	event.locals.supportViewer = null;
	event.locals.customerUser = null;
	event.locals.storefront = { open: false, preview: false };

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

	if (target.kind === 'store' || target.kind === 'custom') {
		// The store comes from the host and nothing else (README core rule 2):
		// its subdomain, or a custom domain the store has proven it owns.
		if (target.kind === 'store') {
			event.locals.store = await findStoreBySlug(target.slug);
		} else {
			const found = await findStoreByDomain(target.domain);
			if (found.redirectTo) {
				const port = event.url.port ? ':' + event.url.port : '';
				redirect(
					308,
					`${event.url.protocol}//${found.redirectTo}${port}${event.url.pathname}${event.url.search}`
				);
			}
			event.locals.store = found.store;
		}

		if (event.locals.store && isAdminPath(event.url.pathname)) {
			await loadMerchantUser(event, event.locals.store.id);
			// Support access: a merchant's own session always wins over it.
			if (!event.locals.merchantUser) await loadSupportViewer(event, event.locals.store.id);
			const viewer = event.locals.supportViewer as App.Locals['supportViewer'];
			// Read-only means read-only: no form action, upload or API call goes through.
			if (
				viewer &&
				event.request.method !== 'GET' &&
				event.request.method !== 'HEAD' &&
				routeId !== SUPPORT_EXIT
			) {
				return new Response('Support access is read-only.', { status: 403 });
			}
			if (routeId?.startsWith(MERCHANT_APP) && !event.locals.merchantUser) {
				redirect(303, loginRedirect('/admin/login', event.url));
			}
			// Staff roles: checked here so it covers page data and form actions alike.
			// (Read back through the type: TypeScript thinks the assignment above still holds.)
			const merchant = event.locals.merchantUser as App.Locals['merchantUser'];
			if (routeId?.startsWith(MERCHANT_APP) && merchant) {
				const area = areaForRoute(routeId);
				if (!canAccess(merchant.access, area)) {
					redirect(303, `/admin?denied=${area ?? 'page'}`);
				}
				// Every page a support viewer opens is logged before it is shown (core rule 5).
				if (viewer) await logSupportView(event.locals.store.id, viewer, event.url.pathname);
			}
		}

		if (event.locals.store && !isAdminPath(event.url.pathname)) {
			const store = event.locals.store;
			// Live stores are open to everyone. Unpublished ones only to their
			// merchant's preview; a suspended store is closed to all.
			const preview = store.status === 'setup' && isPreviewing(event.cookies, store.id);
			event.locals.storefront = { open: store.status === 'live' || preview, preview };

			if (routeId?.startsWith(STOREFRONT)) {
				// A closed store shows only its "getting ready" home page.
				if (!event.locals.storefront.open && routeId !== STOREFRONT) redirect(303, '/');
				if (event.locals.storefront.open) await loadCustomerUser(event, store.id);
				if (routeId.startsWith(CUSTOMER_APP) && !event.locals.customerUser) {
					redirect(303, loginRedirect('/account/login', event.url));
				}
			}
		}
	}

	// Storefront and marketing pages are always light (design.md §8);
	// the two admin consoles follow the viewer's theme choice.
	// Invoices and credit notes are paper, so they are light in the admin too.
	const lockLight =
		target.kind === 'marketing' ||
		((target.kind === 'store' || target.kind === 'custom') &&
			(!isAdminPath(event.url.pathname) ||
				event.url.pathname.endsWith('/invoice') ||
				event.url.pathname.includes('/credit-notes/')));

	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%theme.attrs%', lockLight ? 'data-theme="light" data-theme-locked' : '')
	});

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	// Invite links carry a token in the path: never send the path to other sites.
	response.headers.set('Referrer-Policy', 'same-origin');
	if (event.locals.platformUser || event.locals.merchantUser || event.locals.customerUser) {
		response.headers.set('Cache-Control', 'private, no-store');
	}
	return response;
};

async function loadPlatformUser(event: RequestEvent) {
	const token = readSessionCookie(event.cookies, 'platform');
	if (!token) return;
	const session = await validatePlatformSession(token, requestMeta(event));
	if (!session) {
		clearSessionCookie(event.cookies, 'platform');
		return;
	}
	setSessionCookie(event.cookies, 'platform', token, session.expiresAt);
	event.locals.platformUser = session.user;
	event.locals.platformSessionId = session.sessionId;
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

async function loadSupportViewer(event: RequestEvent, storeId: string) {
	const token = readSessionCookie(event.cookies, 'support');
	if (!token) return;
	const viewer = await validateSupportSession(storeId, token);
	if (!viewer) {
		clearSessionCookie(event.cookies, 'support');
		return;
	}
	event.locals.supportViewer = viewer;
	event.locals.merchantUser = {
		id: viewer.platformUserId,
		email: viewer.email,
		name: `${viewer.name} (SymphoKart support)`,
		role: 'staff',
		access: 'support'
	};
}

async function loadCustomerUser(event: RequestEvent, storeId: string) {
	const token = readSessionCookie(event.cookies, 'customer');
	if (!token) return;
	const session = await validateCustomerSession(storeId, token);
	if (!session) {
		clearSessionCookie(event.cookies, 'customer');
		return;
	}
	setSessionCookie(event.cookies, 'customer', token, session.expiresAt);
	event.locals.customerUser = session.user;
}

function loginRedirect(loginPath: string, url: URL): string {
	const next = url.pathname + url.search;
	return next === '/' || next === '/admin'
		? loginPath
		: `${loginPath}?next=${encodeURIComponent(next)}`;
}

/**
 * Unexpected errors. In production people see a plain sentence and the
 * details stay in the server log. In development the page shows the real
 * cause, with a setup hint for the most common one.
 */
export const handleError: HandleServerError = ({ error, status, message }) => {
	if (status === 404) return { message };
	// Drizzle wraps driver errors ("Failed query: …"); the cause says what went wrong.
	const cause = error instanceof Error && error.cause instanceof Error ? error.cause : null;
	const detail = cause?.message ?? (error instanceof Error ? error.message : String(error));
	console.error(error);

	if (!dev) return { message: 'Something went wrong. Please try again in a moment.' };

	if (detail.includes('DATABASE_URL')) {
		return {
			message:
				'The database is not set up: DATABASE_URL is missing. Copy .env.example to .env, add your Neon connection string, run npm run db:migrate, then restart npm run dev.'
		};
	}
	if (/Error connecting to database|fetch failed|ENOTFOUND|getaddrinfo/.test(detail)) {
		return {
			message: `Cannot reach the database (${detail}). This is usually a weak or dropped internet connection: check it, then refresh. If it happens on a good connection too, check that DATABASE_URL in .env is your real Neon connection string. A DATABASE_URL set in your terminal overrides .env.`
		};
	}
	if (/password authentication failed/.test(detail)) {
		return {
			message:
				'The database rejected the username or password in DATABASE_URL. Copy a fresh connection string from the Neon console.'
		};
	}
	if (/relation "[^"]+" does not exist/.test(detail)) {
		return {
			message: `The database tables are missing (${detail}). Run npm run db:migrate, then try again.`
		};
	}
	return { message: detail };
};
