/**
 * Small builders for the rules in this folder. See src/lib/links.ts for what
 * a link is and how pages use it.
 */
import type { Link, LinkField } from '$lib/links';
import type { MerchantAccess } from '$lib/identity/merchant-access';
import { COURIERS } from '$lib/commerce/couriers';

type Extra = Partial<Omit<Link, 'rel' | 'label' | 'href' | 'method'>>;

export const open = (rel: string, label: string, href: string, extra: Extra = {}): Link => ({
	rel,
	label,
	href,
	method: 'GET',
	tone: 'secondary',
	...extra
});

export const act = (rel: string, label: string, href: string, extra: Extra = {}): Link => ({
	rel,
	label,
	href,
	method: 'POST',
	tone: 'secondary',
	...extra
});

/** SymphoKart support looks but never changes anything: only links that open pages are left. */
export const forAccess = (links: Link[], access: MerchantAccess | null): Link[] =>
	access === 'support' ? links.filter((l) => l.method === 'GET' && !l.blocked) : links;

/** Courier, AWB and tracking link: what shipping an order or a replacement asks for. */
export const shipmentFields = (
	v: { courier?: string | null; awb?: string | null; trackingUrl?: string | null } = {}
): LinkField[] => [
	{
		name: 'courier',
		label: 'Courier',
		type: 'text',
		value: v.courier ?? '',
		required: true,
		maxlength: 60,
		options: COURIERS
	},
	{
		name: 'awb',
		label: 'AWB / tracking number',
		type: 'text',
		value: v.awb ?? '',
		maxlength: 40,
		mono: true,
		hint: 'Optional for your own delivery.'
	},
	{
		name: 'trackingUrl',
		label: 'Tracking link',
		type: 'url',
		value: v.trackingUrl ?? '',
		placeholder: 'https://',
		hint: 'Paste the link from the courier. The customer gets it by email.'
	}
];

/** What the courier charges the store: recorded as an expense. */
export const courierCostField = (hint: string, value = ''): LinkField => ({
	name: 'cost',
	label: 'What the courier charges you',
	type: 'money',
	value,
	hint
});
