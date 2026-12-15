import { error, redirect } from '@sveltejs/kit';
import { invalidatePlatformSession } from '$lib/server/identity/platform';
import { clearSessionCookie, readSessionCookie } from '$lib/server/identity/cookies';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (locals.host.kind !== 'platform') error(404, 'Not found');
	const token = readSessionCookie(cookies, 'platform');
	if (token) await invalidatePlatformSession(token);
	clearSessionCookie(cookies, 'platform');
	redirect(303, '/login');
};
