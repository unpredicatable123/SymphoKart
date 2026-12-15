import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';

/**
 * One cookie per login type. All are host-only (no Domain attribute), so a
 * cookie set on admin.symphokart.com never reaches a store, and one store's
 * cookie never reaches another store.
 *
 * Merchant and customer share a host ({store}.symphokart.com), so they use
 * different names, and the merchant cookie is scoped to /admin. Support
 * access has its own cookie too: it is never a merchant session.
 */
export const COOKIE = {
	platform: { name: 'sk_platform', path: '/' },
	merchant: { name: 'sk_merchant', path: '/admin' },
	customer: { name: 'sk_customer', path: '/' },
	/** A SymphoKart team member viewing a store read-only (support access, core rule 5). */
	support: { name: 'sk_support', path: '/admin' }
} as const;

type Kind = keyof typeof COOKIE;

export function setSessionCookie(cookies: Cookies, kind: Kind, token: string, expiresAt: Date) {
	cookies.set(COOKIE[kind].name, token, {
		path: COOKIE[kind].path,
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies, kind: Kind) {
	cookies.delete(COOKIE[kind].name, { path: COOKIE[kind].path, secure: !dev });
}

export function readSessionCookie(cookies: Cookies, kind: Kind): string | undefined {
	return cookies.get(COOKIE[kind].name);
}
