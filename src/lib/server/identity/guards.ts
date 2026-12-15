import { error, redirect } from '@sveltejs/kit';

/**
 * hooks.server.ts already redirects signed-out visitors away from the (app)
 * route groups. These helpers repeat the check where a value is needed, so
 * TypeScript knows the user and store are present.
 */
export function requirePlatformUser(locals: App.Locals) {
	if (locals.host.kind !== 'platform') error(404, 'Not found');
	if (!locals.platformUser) redirect(303, '/login');
	return locals.platformUser;
}

export function requireStore(locals: App.Locals) {
	if ((locals.host.kind !== 'store' && locals.host.kind !== 'custom') || !locals.store)
		error(404, 'There is no store at this address.');
	return locals.store;
}

export function requireMerchant(locals: App.Locals) {
	const store = requireStore(locals);
	if (!locals.merchantUser) redirect(303, '/admin/login');
	return { store, user: locals.merchantUser };
}

/** Only allow same-site relative paths as a post-login destination. */
export function safeNext(next: string | null, fallback: string, mustStartWith = '/'): string {
	if (!next || !next.startsWith(mustStartWith) || next.startsWith('//') || next.includes('\\')) {
		return fallback;
	}
	return next;
}

export function requireCustomer(locals: App.Locals) {
	const store = requireStore(locals);
	if (!locals.customerUser) redirect(303, '/account/login');
	return { store, user: locals.customerUser };
}
