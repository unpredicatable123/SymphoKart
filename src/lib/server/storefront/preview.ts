/**
 * Merchant preview of an unpublished storefront.
 *
 * The merchant session cookie is scoped to /admin, so it never reaches the
 * storefront. Instead, a signed-in merchant opens /admin/preview, which sets
 * this short-lived cookie for the storefront paths. It holds no session
 * token: only the store id, an expiry and an HMAC, so it proves "a merchant
 * of this store asked to preview" and nothing more. A copy taken to another
 * store's host does not validate (the store id is signed).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { derivedKey } from '$lib/server/identity/derived-keys';

const NAME = 'sk_preview';
const TTL_MS = 12 * 60 * 60 * 1000;

const signingKey = () => derivedKey('storefront-preview');

const sign = (key: Buffer, payload: string) =>
	createHmac('sha256', key).update(payload).digest('base64url');

export function startPreview(cookies: Cookies, storeId: string): boolean {
	const key = signingKey();
	if (!key) return false;
	const expires = Date.now() + TTL_MS;
	const payload = `${storeId}.${expires}`;
	cookies.set(NAME, `${payload}.${sign(key, payload)}`, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: new Date(expires)
	});
	return true;
}

export function endPreview(cookies: Cookies) {
	cookies.delete(NAME, { path: '/', secure: !dev });
}

export function isPreviewing(cookies: Cookies, storeId: string): boolean {
	const value = cookies.get(NAME);
	const key = value ? signingKey() : null;
	if (!value || !key) return false;
	const [id, expires, mac] = value.split('.');
	if (id !== storeId || !expires || !mac || Number(expires) < Date.now()) return false;
	const expected = Buffer.from(sign(key, `${id}.${expires}`));
	const given = Buffer.from(mac);
	return expected.length === given.length && timingSafeEqual(expected, given);
}
