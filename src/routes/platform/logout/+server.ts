import { error, redirect } from '@sveltejs/kit';
import { invalidatePlatformSession } from '$lib/server/auth/platform';
import { clearSessionCookie, readSessionCookie } from '$lib/server/auth/cookies';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (locals.host.kind !== 'platform') error(404, 'Not found');
	const token = readSessionCookie(cookies, 'platform');
	if (token) await invalidatePlatformSession(token);
	clearSessionCookie(cookies, 'platform');
	redirect(303, '/login');
};
