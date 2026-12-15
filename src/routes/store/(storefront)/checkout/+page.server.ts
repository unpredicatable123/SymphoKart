import { fail, redirect } from '@sveltejs/kit';
import { requireStore } from '$lib/server/identity/guards';
import { clearCart } from '$lib/server/commerce/cart';
import {
	confirmCheckoutPayment,
	orderPath,
	placeOrder,
	publicOffer,
	quote
} from '$lib/server/commerce/orders';
import { applyCoupon, removeCoupon } from '$lib/server/offers/coupon';
import { checkoutKey } from '$lib/server/payment/razorpay';
import { listAddresses, rememberAddress } from '$lib/server/commerce/addresses';
import { readCheckoutForm } from '$lib/commerce/checkout-input';
import { STATES } from '$lib/tenant/gst';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	const store = requireStore(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const c = locals.customerUser;
	const [{ lines, totals, profile, ...priced }, gateway, addresses] = await Promise.all([
		quote(store.id, cookies, null, c?.email ?? null),
		checkoutKey(store.id),
		c ? listAddresses(store.id, c.id) : []
	]);
	if (!lines.length) redirect(303, '/cart');
	if (lines.some((l) => l.problem)) redirect(303, '/cart');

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
		offer: publicOffer(priced.offer),
		discount: priced.discount,
		savingPaise: priced.savingPaise,
		codeNote: priced.codeNote,
		couponCode: priced.couponCode,
		sellerStateCode: profile?.stateCode ?? '',
		canPay: !!gateway && !!profile?.completedAt,
		testMode: gateway?.mode === 'test',
		prefill: { email: c?.email ?? '', name: c?.name ?? '', phone: c?.phone ?? '' },
		addresses,
		states: STATES.filter((s) => Number(s.code) <= 38).map((s) => ({
			value: s.code,
			label: s.name
		}))
	};
};

export const actions: Actions = {
	place: async ({ locals, request, cookies }) => {
		const store = requireStore(locals);
		const form = await request.formData();
		const { values, errors, ok } = readCheckoutForm(form);
		if (!ok) return fail(400, { values, errors, error: null as string | null });

		const expectedOfferId = String(form.get('offerId') ?? '') || null;
		const result = await placeOrder(
			store.id,
			store.name,
			cookies,
			{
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
			},
			expectedOfferId
		);
		if (!result.ok)
			return fail(400, {
				values,
				errors: {},
				error: result.error,
				repriced: result.repriced ?? null
			});

		// A signed-in customer's address book learns the address, unless they said not to.
		if (locals.customerUser && form.get('saveAddress') === 'on') {
			await rememberAddress(store.id, locals.customerUser.id, {
				name: values.name,
				phone: values.phone,
				line1: values.line1,
				line2: values.line2,
				city: values.city,
				stateCode: values.stateCode,
				pincode: values.pincode
			});
		}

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

	coupon: async ({ locals, request, cookies }) =>
		applyCoupon(requireStore(locals).id, cookies, await request.formData()),
	removeCoupon: async ({ locals, cookies }) => removeCoupon(requireStore(locals).id, cookies),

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
