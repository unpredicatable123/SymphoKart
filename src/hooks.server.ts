import { redirect, type Handle, type HandleServerError, type RequestEvent } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/public';
import { resolveHost, routePrefixFor } from '$lib/tenant/host';
import { findStoreBySlug } from '$lib/server/tenant/stores';
import { requestMeta, validatePlatformSession } from '$lib/server/identity/platform';
import { validateMerchantSession } from '$lib/server/identity/merchant';
import {
	clearSessionCookie,
	readSessionCookie,
	setSessionCookie
} from '$lib/server/identity/cookies';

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
	event.locals.platformSessionId = null;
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
			message: `Cannot reach the database (${detail}). Check that DATABASE_URL in .env is your real Neon connection string, not the example placeholder. A DATABASE_URL set in your terminal overrides .env.`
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
