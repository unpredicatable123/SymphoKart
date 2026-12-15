import { fail, redirect } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { clearCart } from '$lib/server/commerce/cart';
import { confirmCheckoutPayment, orderPath, placeOrder, quote } from '$lib/server/commerce/orders';
import { checkoutKey } from '$lib/server/payment/razorpay';
import { readCheckoutForm } from '$lib/commerce/checkout-input';
import { STATES } from '$lib/tenant/gst';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const [{ lines, totals, profile }, gateway] = await Promise.all([
		quote(store.id, cookies, null),
		checkoutKey(store.id)
	]);
	if (!lines.length) redirect(303, '/cart');
	if (lines.some((l) => l.problem)) redirect(303, '/cart');

	const c = locals.customerUser;
	return {
		lines: lines.map((l) => ({
			variantId: l.variantId,
			name: l.name,
			variantLabel: l.variantLabel,
			image: l.image,
			quantity: l.quantity,
			unitPricePaise: l.unitPricePaise,
			gstRateBp: l.gstRateBp
		})),
		totals,
		sellerStateCode: profile?.stateCode ?? '',
		canPay: !!gateway && !!profile?.completedAt,
		testMode: gateway?.mode === 'test',
		prefill: { email: c?.email ?? '', name: c?.name ?? '', phone: c?.phone ?? '' },
		states: STATES.filter((s) => Number(s.code) <= 38).map((s) => ({
			value: s.code,
			label: s.name
		}))
	};
};

export const actions: Actions = {
	place: async ({ locals, request, cookies }) => {
		const store = requireStore(locals);
		const { values, errors, ok } = readCheckoutForm(await request.formData());
		if (!ok) return fail(400, { values, errors, error: null as string | null });

		const result = await placeOrder(store.id, store.name, cookies, {
			email: values.email,
			customerGstin: values.gstin || null,
			customerUserId: locals.customerUser?.id ?? null,
			address: {
				name: values.name,
				phone: values.phone,
				line1: values.line1,
				line2: values.line2,
				city: values.city,
				stateCode: values.stateCode,
				pincode: values.pincode
			}
		});
		if (!result.ok) return fail(400, { values, errors: {}, error: result.error });

		// Only public details go to the browser: the key id, never the secret.
		return {
			values,
			payment: {
				orderId: result.orderId,
				number: result.number,
				keyId: result.keyId,
				razorpayOrderId: result.razorpayOrderId,
				amountPaise: result.amountPaise
			}
		};
	},

	/** Razorpay Checkout's success handler posts here. */
	confirm: async ({ locals, request, cookies, url }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const orderId = String(form.get('orderId') ?? '');
		const p = {
			razorpayOrderId: String(form.get('razorpay_order_id') ?? ''),
			razorpayPaymentId: String(form.get('razorpay_payment_id') ?? ''),
			signature: String(form.get('razorpay_signature') ?? '')
		};
		if (!/^[0-9a-f-]{36}$/i.test(orderId) || !p.razorpayPaymentId || !p.signature) {
			return fail(400, {
				confirmError:
					'We could not confirm the payment. If money left your account, contact the store.'
			});
		}
		const state = await confirmCheckoutPayment(
			store,
			orderId,
			p,
			url,
			locals.customerUser?.id ?? null
		);
		if (state === 'invalid') {
			return fail(400, {
				confirmError:
					'We could not confirm the payment. If money left your account, contact the store.'
			});
		}
		// Paid, or still being confirmed (the webhook will finish it): the cart is done either way.
		await clearCart(store.id, cookies);
		redirect(303, orderPath(store.id, orderId));
	}
};
