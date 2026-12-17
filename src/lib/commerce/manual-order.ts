/**
 * An order the merchant enters by hand: a sale on the phone, on WhatsApp or
 * at the counter, already paid outside SymphoKart. Checked the same way in
 * the browser and on the server; prices and GST still come from the catalog.
 */
import { isPincode, isStateCode, normalisePhone } from '$lib/tenant/gst';
import { parseRupees } from '$lib/money';

/** How the customer paid. The money goes straight to the merchant, never through SymphoKart. */
export const PAYMENT_METHODS = {
	cash: 'Cash',
	upi: 'UPI',
	card: 'Card machine',
	bank: 'Bank transfer',
	other: 'Other'
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;
export const isPaymentMethod = (v: string): v is PaymentMethod => v in PAYMENT_METHODS;

/** ship: goes through To pack and To ship. store: handed over now, so it is delivered. */
export type Handover = 'ship' | 'store';

export const MAX_MANUAL_LINES = 50;
export const MAX_MANUAL_QUANTITY = 9999;

export type ManualOrderValues = {
	name: string;
	phone: string;
	email: string;
	handover: Handover;
	line1: string;
	line2: string;
	city: string;
	stateCode: string;
	pincode: string;
	shipping: string;
	discount: string;
	method: string;
	reference: string;
	notify: boolean;
	lines: { variantId: string; quantity: string }[];
};

export type ManualOrderErrors = Partial<Record<keyof ManualOrderValues, string>>;

export type ManualOrderClean = {
	name: string;
	phone: string;
	email: string;
	handover: Handover;
	address: {
		line1: string;
		line2: string;
		city: string;
		stateCode: string;
		pincode: string;
	} | null;
	shippingPaise: number;
	discountPaise: number;
	method: PaymentMethod;
	reference: string;
	notify: boolean;
	lines: { variantId: string; quantity: number }[];
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f-]{36}$/i;

export function emptyManualOrder(): ManualOrderValues {
	return {
		name: '',
		phone: '',
		email: '',
		handover: 'ship',
		line1: '',
		line2: '',
		city: '',
		stateCode: '',
		pincode: '',
		shipping: '',
		discount: '',
		method: 'upi',
		reference: '',
		notify: true,
		lines: []
	};
}

export function readManualOrderForm(form: FormData): ManualOrderValues {
	const get = (k: string, max = 200) =>
		String(form.get(k) ?? '')
			.trim()
			.slice(0, max);
	const ids = form.getAll('variantId').map(String);
	const qty = form.getAll('quantity').map(String);
	return {
		name: get('name', 100),
		phone: get('phone', 20),
		email: get('email', 254),
		handover: get('handover') === 'store' ? 'store' : 'ship',
		line1: get('line1'),
		line2: get('line2'),
		city: get('city', 100),
		stateCode: get('stateCode', 2),
		pincode: get('pincode', 6),
		shipping: get('shipping', 20),
		discount: get('discount', 20),
		method: get('method', 20),
		reference: get('reference', 100),
		notify: form.get('notify') === 'on',
		lines: ids.slice(0, MAX_MANUAL_LINES).map((variantId, i) => ({
			variantId,
			quantity: (qty[i] ?? '').trim()
		}))
	};
}

export function validateManualOrder(v: ManualOrderValues): {
	value: ManualOrderClean | null;
	errors: ManualOrderErrors;
} {
	const errors: ManualOrderErrors = {};
	if (v.name.length < 2) errors.name = 'Enter the customer’s name.';
	const phone = normalisePhone(v.phone);
	if (!phone) errors.phone = 'Enter a 10-digit Indian mobile number.';
	if (v.email && !EMAIL.test(v.email))
		errors.email = 'Enter a valid email address, or leave it empty.';

	if (v.handover === 'ship') {
		if (v.line1.length < 3) errors.line1 = 'Enter the house number and street.';
		if (v.city.length < 2) errors.city = 'Enter the city or town.';
		if (!isStateCode(v.stateCode)) errors.stateCode = 'Choose a state.';
		if (!isPincode(v.pincode)) errors.pincode = 'A PIN code has 6 digits.';
	}

	const shippingPaise = v.handover === 'ship' && v.shipping ? parseRupees(v.shipping) : 0;
	if (shippingPaise == null)
		errors.shipping = 'Enter the delivery charge in rupees, or leave it empty.';
	const discountPaise = v.discount ? parseRupees(v.discount) : 0;
	if (discountPaise == null) errors.discount = 'Enter the discount in rupees, or leave it empty.';

	if (!isPaymentMethod(v.method)) errors.method = 'Choose how the customer paid.';

	const seen = new Set<string>();
	const lines: { variantId: string; quantity: number }[] = [];
	for (const l of v.lines) {
		const quantity = Number(l.quantity);
		if (!UUID.test(l.variantId) || seen.has(l.variantId)) continue;
		if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_MANUAL_QUANTITY) {
			errors.lines = `Each quantity must be a whole number from 1 to ${MAX_MANUAL_QUANTITY}.`;
			continue;
		}
		seen.add(l.variantId);
		lines.push({ variantId: l.variantId, quantity });
	}
	if (!lines.length && !errors.lines) errors.lines = 'Add at least one item.';

	if (Object.keys(errors).length) return { value: null, errors };
	return {
		value: {
			name: v.name,
			phone: phone!,
			email: v.email.toLowerCase(),
			handover: v.handover,
			address:
				v.handover === 'ship'
					? {
							line1: v.line1,
							line2: v.line2,
							city: v.city,
							stateCode: v.stateCode,
							pincode: v.pincode
						}
					: null,
			shippingPaise: shippingPaise!,
			discountPaise: discountPaise!,
			method: v.method as PaymentMethod,
			reference: v.reference,
			notify: v.notify && !!v.email,
			lines
		},
		errors
	};
}

/**
 * Spreads an amount off over the lines in proportion to their value, the
 * last line taking the rounding, so the parts add up exactly (as offers do).
 */
export function spreadDiscount(linePaise: number[], offPaise: number): number[] {
	const total = linePaise.reduce((s, p) => s + p, 0);
	const off = Math.min(Math.max(0, offPaise), total);
	if (!off || !total) return linePaise.map(() => 0);
	let left = off;
	return linePaise.map((p, i) => {
		if (i === linePaise.length - 1) return left;
		const share = Math.min(left, Math.floor((off * p) / total));
		left -= share;
		return share;
	});
}
