/** Raw form values for refilling the offer form after a failed save. */
import type { Offer } from '$lib/server/db/schema-store';
import { toIstInput } from '$lib/commerce/offers';

export type OfferFormValues = {
	name: string;
	trigger: 'auto' | 'code';
	code: string;
	kind: string;
	percent: string;
	amount: string;
	maxDiscount: string;
	minSubtotal: string;
	appliesTo: string;
	productIds: string[];
	categoryIds: string[];
	startsAt: string;
	endsAt: string;
	usageLimit: string;
	perCustomerLimit: string;
	firstOrderOnly: boolean;
	active: boolean;
};

const rupees = (p: number | null) => (p == null ? '' : String(p / 100));

export function valuesFromOffer(o: Offer | null): OfferFormValues {
	return {
		name: o?.name ?? '',
		trigger: o ? (o.code ? 'code' : 'auto') : 'code',
		code: o?.code ?? '',
		kind: o?.kind ?? 'percent',
		percent: o?.percentBp != null ? String(o.percentBp / 100) : '',
		amount: rupees(o?.amountPaise ?? null),
		maxDiscount: rupees(o?.maxDiscountPaise ?? null),
		minSubtotal: o?.minSubtotalPaise ? rupees(o.minSubtotalPaise) : '',
		appliesTo: o?.appliesTo ?? 'all',
		productIds: o?.productIds ?? [],
		categoryIds: o?.categoryIds ?? [],
		startsAt: toIstInput(o?.startsAt ?? null),
		endsAt: toIstInput(o?.endsAt ?? null),
		usageLimit: o?.usageLimit != null ? String(o.usageLimit) : '',
		perCustomerLimit: o ? (o.perCustomerLimit != null ? String(o.perCustomerLimit) : '') : '1',
		firstOrderOnly: o?.firstOrderOnly ?? false,
		active: o?.active ?? true
	};
}

export function valuesFromForm(f: FormData): OfferFormValues {
	const s = (k: string) => String(f.get(k) ?? '').slice(0, 100);
	return {
		name: s('name'),
		trigger: f.get('trigger') === 'auto' ? 'auto' : 'code',
		code: s('code'),
		kind: s('kind'),
		percent: s('percent'),
		amount: s('amount'),
		maxDiscount: s('maxDiscount'),
		minSubtotal: s('minSubtotal'),
		appliesTo: s('appliesTo'),
		productIds: f.getAll('productIds').map(String).slice(0, 200),
		categoryIds: f.getAll('categoryIds').map(String).slice(0, 200),
		startsAt: s('startsAt'),
		endsAt: s('endsAt'),
		usageLimit: s('usageLimit'),
		perCustomerLimit: s('perCustomerLimit'),
		firstOrderOnly: f.get('firstOrderOnly') === 'on',
		active: f.get('active') === 'on'
	};
}
