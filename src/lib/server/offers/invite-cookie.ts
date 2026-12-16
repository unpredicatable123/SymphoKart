/**
 * A friend who opens an invite link has no cart yet, so the code waits in a
 * cookie and goes onto the first cart they start. The code is not trusted:
 * it is checked against the store's offers every time the cart is priced.
 */
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { CODE_PATTERN } from '$lib/commerce/offers';

const COOKIE = 'sk_invite';

export function saveInvite(cookies: Cookies, code: string) {
	cookies.set(COOKIE, code, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge: 30 * 24 * 60 * 60
	});
}

/** The saved code, once: it lives on the cart from here. */
export function takeInvite(cookies: Cookies): string | null {
	const code = cookies.get(COOKIE);
	if (!code) return null;
	cookies.delete(COOKIE, { path: '/', secure: !dev });
	return CODE_PATTERN.test(code) ? code : null;
}
