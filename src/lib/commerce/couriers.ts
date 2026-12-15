/**
 * Couriers merchants commonly ship with in India, offered as suggestions
 * when marking an order shipped. Any other name can be typed. We do not
 * build tracking links from AWB numbers: the merchant pastes the link the
 * courier gives them.
 */
export const COURIERS = [
	'Delhivery',
	'Blue Dart',
	'DTDC',
	'India Post (Speed Post)',
	'Ekart',
	'Xpressbees',
	'Ecom Express',
	'Shadowfax',
	'Professional Couriers',
	'Shree Maruti Courier',
	'Own delivery'
] as const;

export type ShipmentInput = { courier: string; awb: string; trackingUrl: string | null };

export type ShipmentErrors = Partial<Record<'courier' | 'awb' | 'trackingUrl', string>>;

/** Reads the "mark shipped" form. AWB and link are optional (own delivery has neither). */
export function readShipmentForm(
	form: FormData
): { ok: true; value: ShipmentInput } | { ok: false; errors: ShipmentErrors } {
	const courier = String(form.get('courier') ?? '')
		.trim()
		.replace(/\s+/g, ' ');
	const awb = String(form.get('awb') ?? '')
		.trim()
		.toUpperCase();
	const rawUrl = String(form.get('trackingUrl') ?? '').trim();
	const errors: ShipmentErrors = {};
	if (!courier) errors.courier = 'Enter the courier’s name.';
	else if (courier.length > 60) errors.courier = 'Keep the courier’s name under 60 characters.';
	if (awb && !/^[A-Z0-9-]{4,40}$/.test(awb))
		errors.awb = 'An AWB has 4 to 40 letters, digits or dashes.';
	let trackingUrl: string | null = null;
	if (rawUrl) {
		try {
			const u = new URL(rawUrl);
			if (u.protocol !== 'https:' || rawUrl.length > 500) throw new Error();
			trackingUrl = u.toString();
		} catch {
			errors.trackingUrl = 'Paste the full https:// link from the courier.';
		}
	}
	if (Object.keys(errors).length) return { ok: false, errors };
	return { ok: true, value: { courier, awb, trackingUrl } };
}
