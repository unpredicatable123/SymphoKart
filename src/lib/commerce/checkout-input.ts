/**
 * The delivery details a shopper types at checkout, checked the same way in
 * the browser and on the server. Nothing about prices comes from the form.
 * The address part is shared with the customer's saved address book.
 */
import {
	gstinProblem,
	isPincode,
	isStateCode,
	normaliseGstin,
	normalisePhone
} from '$lib/tenant/gst';

export type AddressValues = {
	name: string;
	phone: string;
	line1: string;
	line2: string;
	city: string;
	stateCode: string;
	pincode: string;
};

export type CheckoutValues = AddressValues & { email: string; gstin: string };

export type CheckoutErrors = Partial<Record<keyof CheckoutValues, string>>;
export type AddressErrors = Partial<Record<keyof AddressValues, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function reader(form: FormData) {
	return (k: string, max = 200) =>
		String(form.get(k) ?? '')
			.trim()
			.slice(0, max);
}

function readAddress(get: ReturnType<typeof reader>) {
	const values: AddressValues = {
		name: get('name', 100),
		phone: get('phone', 20),
		line1: get('line1'),
		line2: get('line2'),
		city: get('city', 100),
		stateCode: get('stateCode', 2),
		pincode: get('pincode', 6)
	};
	const errors: AddressErrors = {};
	if (values.name.length < 2) errors.name = 'Enter the name of the person receiving the order.';
	const phone = normalisePhone(values.phone);
	if (!phone) errors.phone = 'Enter a 10-digit Indian mobile number.';
	else values.phone = phone;
	if (values.line1.length < 3) errors.line1 = 'Enter the house number and street.';
	if (values.city.length < 2) errors.city = 'Enter the city or town.';
	if (!isStateCode(values.stateCode)) errors.stateCode = 'Choose a state.';
	if (!isPincode(values.pincode)) errors.pincode = 'A PIN code has 6 digits.';
	return { values, errors };
}

/** A delivery address on its own, as saved in the customer's address book. */
export function readAddressForm(form: FormData) {
	const { values, errors } = readAddress(reader(form));
	return { values, errors, ok: Object.keys(errors).length === 0 };
}

export function readCheckoutForm(form: FormData) {
	const get = reader(form);
	const address = readAddress(get);
	const values: CheckoutValues = {
		email: get('email', 254),
		...address.values,
		gstin: normaliseGstin(get('gstin', 20))
	};
	const errors: CheckoutErrors = { ...address.errors };
	if (!EMAIL.test(values.email)) errors.email = 'Enter a valid email address.';
	if (values.gstin) {
		const problem = gstinProblem(values.gstin);
		if (problem) errors.gstin = problem;
	}
	return { values, errors, ok: Object.keys(errors).length === 0 };
}

/** Two addresses are the same delivery point when every field matches, ignoring case and spacing. */
export function sameAddress(a: AddressValues, b: AddressValues) {
	const n = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
	return (Object.keys(a) as (keyof AddressValues)[]).every((k) => n(a[k]) === n(b[k]));
}
