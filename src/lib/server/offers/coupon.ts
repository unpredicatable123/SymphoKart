/**
 * The cart and checkout coupon box: apply or remove a code on this
 * browser's cart. Shared by both pages' form actions.
 */
import { fail, type Cookies } from '@sveltejs/kit';
import { setCartCoupon } from '$lib/server/commerce/cart';
import { quote } from '$lib/server/commerce/orders';
import { CODE_PATTERN, normaliseCode } from '$lib/commerce/offers';

export async function applyCoupon(storeId: string, cookies: Cookies, form: FormData) {
	const code = normaliseCode(String(form.get('code') ?? ''));
	if (!CODE_PATTERN.test(code)) return fail(400, { couponError: 'Enter the code as you got it.' });
	if (!(await setCartCoupon(storeId, cookies, code)))
		return fail(400, { couponError: 'Add something to your cart first.' });
	const q = await quote(storeId, cookies, null);
	// An unknown code is not kept. A real one is, so it applies once the cart qualifies.
	if (q.offer?.code !== code && q.codeNote === 'This code is not valid.') {
		await setCartCoupon(storeId, cookies, null);
		return fail(400, { couponError: q.codeNote });
	}
	return { couponApplied: q.offer?.code === code };
}

export async function removeCoupon(storeId: string, cookies: Cookies) {
	await setCartCoupon(storeId, cookies, null);
	return { couponRemoved: true };
}
