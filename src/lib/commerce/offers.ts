/**
 * Offers and coupons (Phase 5). Pure: no database, so the cart, checkout,
 * merchant form and tests all share these rules.
 *
 * - An offer takes a percentage or a fixed amount off the items it covers,
 *   or makes delivery free.
 * - It covers the whole cart, chosen products, or chosen categories.
 * - It may need a minimum spend on the items it covers.
 * - An offer with a code applies when the shopper enters it; one without a
 *   code applies by itself. An order gets one offer: the one that saves
 *   the shopper the most.
 *
 * Dates, usage limits and "first order only" need the database and are
 * checked by the server before an offer reaches these functions.
 */
import { computeTotals, type Discount, type OrderTotals, type TaxContext } from './tax';
import { formatINR } from '$lib/format';

export const OFFER_KINDS = ['percent', 'amount', 'free_shipping'] as const;
export type OfferKind = (typeof OFFER_KINDS)[number];
export const OFFER_SCOPES = ['all', 'products', 'categories'] as const;
export type OfferScope = (typeof OFFER_SCOPES)[number];

export const MAX_OFFER_ITEMS = 200;
export const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;

export type OfferRule = {
	id: string;
	name: string;
	code: string | null;
	kind: OfferKind;
	/** For percent: basis points, 1000 = 10%. */
	percentBp: number | null;
	/** For amount: paise off. */
	amountPaise: number | null;
	/** For percent: the most it can take off, in paise. */
	maxDiscountPaise: number | null;
	/** Spend needed on the items the offer covers, in paise. */
	minSubtotalPaise: number;
	appliesTo: OfferScope;
	productIds: string[];
	categoryIds: string[];
};

export type OfferLine = {
	productId: string;
	categoryId: string | null;
	unitPricePaise: number;
	quantity: number;
	gstRateBp: number;
};

/** "DIWALI 10" → "DIWALI10". Codes are case-blind. */
export const normaliseCode = (code: string) => code.toUpperCase().replace(/\s+/g, '').slice(0, 24);

export function covers(rule: OfferRule, line: OfferLine) {
	if (rule.appliesTo === 'all') return true;
	if (rule.appliesTo === 'products') return rule.productIds.includes(line.productId);
	return !!line.categoryId && rule.categoryIds.includes(line.categoryId);
}

/**
 * Splits `amount` across lines in proportion to their price, so the parts
 * add up to exactly `amount` (largest remainder goes first).
 */
export function allocate(amount: number, weights: number[]): number[] {
	const total = weights.reduce((s, w) => s + w, 0);
	if (amount <= 0 || total <= 0) return weights.map(() => 0);
	const exact = weights.map((w) => (amount * w) / total);
	const parts = exact.map(Math.floor);
	let left = amount - parts.reduce((s, p) => s + p, 0);
	const order = exact
		.map((x, i) => ({ i, r: x - Math.floor(x) }))
		.sort((a, b) => b.r - a.r || a.i - b.i);
	for (const { i } of order) {
		if (left <= 0) break;
		if (weights[i]! > 0) {
			parts[i]! += 1;
			left -= 1;
		}
	}
	return parts;
}

export type Applied =
	{ ok: true; lines: number[]; freeShipping: boolean } | { ok: false; reason: string };

/** What an offer takes off each line, or why it does not apply to this cart. */
export function applyOffer(rule: OfferRule, items: OfferLine[]): Applied {
	const prices = items.map((l) => (covers(rule, l) ? l.unitPricePaise * l.quantity : 0));
	const base = prices.reduce((s, p) => s + p, 0);
	if (base <= 0)
		return {
			ok: false,
			reason:
				rule.appliesTo === 'all'
					? 'Add something to your cart first.'
					: 'None of the items in your cart are part of this offer.'
		};
	if (base < rule.minSubtotalPaise) {
		const short = formatINR(rule.minSubtotalPaise - base);
		return {
			ok: false,
			reason:
				rule.appliesTo === 'all'
					? `Add ${short} more to use this offer.`
					: `Add ${short} more of the items in this offer to use it.`
		};
	}
	if (rule.kind === 'free_shipping')
		return { ok: true, lines: items.map(() => 0), freeShipping: true };

	let off =
		rule.kind === 'percent'
			? Math.floor((base * (rule.percentBp ?? 0)) / 10000)
			: (rule.amountPaise ?? 0);
	if (rule.kind === 'percent' && rule.maxDiscountPaise != null)
		off = Math.min(off, rule.maxDiscountPaise);
	off = Math.min(off, base);
	if (off <= 0) return { ok: false, reason: 'This offer does not take anything off this cart.' };
	return { ok: true, lines: allocate(off, prices), freeShipping: false };
}

export type Shipping = { feePaise: number; freeOverPaise: number | null };

export type Priced = {
	totals: OrderTotals;
	/** The offer applied, if any. */
	offer: OfferRule | null;
	/** What the offer takes off, for repricing in the browser (e.g. when the state changes). */
	discount: Discount;
	/** Total saved by the offer, delivery included. */
	savingPaise: number;
	/** Why the code the shopper entered is not in use, if it is not. */
	codeNote: string | null;
};

/**
 * Prices a cart with the best of the automatic offers, or the entered code
 * if it saves at least as much (one offer per order).
 */
export function priceWithOffers(
	items: OfferLine[],
	ctx: TaxContext,
	shipping: Shipping,
	automatic: OfferRule[],
	entered: { rule: OfferRule | null; problem: string | null } | null
): Priced {
	const plain = computeTotals(items, ctx, shipping);
	const priceWith = (rule: OfferRule) => {
		const a = applyOffer(rule, items);
		if (!a.ok) return { rule, problem: a.reason, totals: null };
		const discount = { lines: a.lines, freeShipping: a.freeShipping };
		const totals = computeTotals(items, ctx, shipping, discount);
		return { rule, problem: null, totals, discount };
	};
	const saving = (t: OrderTotals) => plain.totalPaise - t.totalPaise;

	let best: { rule: OfferRule; totals: OrderTotals; discount: Discount } | null = null;
	for (const rule of automatic) {
		const p = priceWith(rule);
		if (p.totals && saving(p.totals) > 0 && (!best || saving(p.totals) > saving(best.totals)))
			best = { rule, totals: p.totals, discount: p.discount! };
	}

	let codeNote: string | null = null;
	if (entered) {
		if (!entered.rule) codeNote = entered.problem ?? 'This code is not valid.';
		else {
			const p = priceWith(entered.rule);
			if (!p.totals) codeNote = p.problem;
			else if (saving(p.totals) <= 0) codeNote = 'This code does not take anything off this cart.';
			else if (best && saving(best.totals) > saving(p.totals))
				codeNote = `${best.rule.name} already saves you more, so we kept it.`;
			else best = { rule: entered.rule, totals: p.totals, discount: p.discount! };
		}
	}

	if (!best) return { totals: plain, offer: null, discount: {}, savingPaise: 0, codeNote };
	return {
		totals: best.totals,
		offer: best.rule,
		discount: best.discount,
		savingPaise: saving(best.totals),
		codeNote
	};
}

/** "10% off", "₹100 off", "Free delivery", with the cap if there is one. */
export function offerSummary(
	r: Pick<OfferRule, 'kind' | 'percentBp' | 'amountPaise' | 'maxDiscountPaise'>
) {
	if (r.kind === 'free_shipping') return 'Free delivery';
	if (r.kind === 'amount') return `${formatINR(r.amountPaise ?? 0)} off`;
	const pct = `${(r.percentBp ?? 0) / 100}% off`;
	return r.maxDiscountPaise != null ? `${pct}, up to ${formatINR(r.maxDiscountPaise)}` : pct;
}

// ---------------------------------------------------------------------------
// The merchant's offer form
// ---------------------------------------------------------------------------

export type OfferForm = {
	name: string;
	code: string | null;
	kind: OfferKind;
	percentBp: number | null;
	amountPaise: number | null;
	maxDiscountPaise: number | null;
	minSubtotalPaise: number;
	appliesTo: OfferScope;
	productIds: string[];
	categoryIds: string[];
	startsAt: Date | null;
	endsAt: Date | null;
	usageLimit: number | null;
	perCustomerLimit: number | null;
	firstOrderOnly: boolean;
	active: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "1,299.50" → 129950 paise; empty → null; anything else → NaN. */
function rupees(v: FormDataEntryValue | null): number | null {
	const s = String(v ?? '').replace(/[,\s₹]/g, '');
	if (!s) return null;
	if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return NaN;
	return Math.round(Number(s) * 100);
}

function whole(v: FormDataEntryValue | null): number | null {
	const s = String(v ?? '').trim();
	if (!s) return null;
	return /^\d{1,7}$/.test(s) ? Number(s) : NaN;
}

/** A datetime-local value, read as India time (IST, UTC+5:30). */
export function istDate(v: FormDataEntryValue | null): Date | null | 'bad' {
	const s = String(v ?? '').trim();
	if (!s) return null;
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return 'bad';
	const d = new Date(`${s}:00+05:30`);
	return Number.isNaN(d.getTime()) ? 'bad' : d;
}

/** A date as a datetime-local value in India time, for filling the form. */
export function toIstInput(d: Date | string | null): string {
	if (!d) return '';
	const ist = new Date(new Date(d).getTime() + 5.5 * 60 * 60 * 1000);
	return ist.toISOString().slice(0, 16);
}

export function readOfferForm(form: FormData) {
	const errors: Record<string, string> = {};
	const kind = String(form.get('kind') ?? '') as OfferKind;
	const appliesTo = String(form.get('appliesTo') ?? 'all') as OfferScope;
	const usesCode = form.get('trigger') === 'code';
	const ids = (k: string) =>
		[
			...new Set(
				form
					.getAll(k)
					.map(String)
					.filter((x) => UUID.test(x))
			)
		].slice(0, MAX_OFFER_ITEMS);

	const name = String(form.get('name') ?? '')
		.trim()
		.replace(/\s+/g, ' ')
		.slice(0, 60);
	const code = usesCode ? normaliseCode(String(form.get('code') ?? '')) : null;
	const percent = String(form.get('percent') ?? '').trim();
	const amountPaise = rupees(form.get('amount'));
	const maxDiscountPaise = rupees(form.get('maxDiscount'));
	const minSubtotalPaise = rupees(form.get('minSubtotal'));
	const usageLimit = whole(form.get('usageLimit'));
	const perCustomerLimit = whole(form.get('perCustomerLimit'));
	const startsAt = istDate(form.get('startsAt'));
	const endsAt = istDate(form.get('endsAt'));

	if (name.length < 2) errors.name = 'Give the offer a name shoppers will see, e.g. Diwali sale.';
	if (usesCode && (!code || !CODE_PATTERN.test(code)))
		errors.code = 'Use 3 to 24 letters, numbers, - or _, starting with a letter or number.';
	if (!OFFER_KINDS.includes(kind)) errors.kind = 'Choose what the offer gives.';
	if (!OFFER_SCOPES.includes(appliesTo)) errors.appliesTo = 'Choose what the offer covers.';

	let percentBp: number | null = null;
	if (kind === 'percent') {
		if (!/^\d{1,2}(\.\d{1,2})?$/.test(percent) || Number(percent) <= 0 || Number(percent) > 90)
			errors.percent = 'Enter a percentage from 0.01 to 90.';
		else percentBp = Math.round(Number(percent) * 100);
		if (maxDiscountPaise != null && !(maxDiscountPaise > 0))
			errors.maxDiscount = 'Enter the most it can take off in rupees, or leave it empty.';
	}
	if (kind === 'amount' && !(amountPaise != null && amountPaise > 0))
		errors.amount = 'Enter how much to take off in rupees.';
	if (minSubtotalPaise != null && Number.isNaN(minSubtotalPaise))
		errors.minSubtotal = 'Enter the minimum spend in rupees, or leave it empty.';
	if (
		kind === 'amount' &&
		amountPaise &&
		minSubtotalPaise != null &&
		minSubtotalPaise > 0 &&
		amountPaise >= minSubtotalPaise
	)
		errors.amount = 'The amount off must be less than the minimum spend.';

	const productIds = appliesTo === 'products' ? ids('productIds') : [];
	const categoryIds = appliesTo === 'categories' ? ids('categoryIds') : [];
	if (appliesTo === 'products' && !productIds.length)
		errors.appliesTo = 'Choose at least one product.';
	if (appliesTo === 'categories' && !categoryIds.length)
		errors.appliesTo = 'Choose at least one category.';

	if (startsAt === 'bad') errors.startsAt = 'Enter a valid start date and time.';
	if (endsAt === 'bad') errors.endsAt = 'Enter a valid end date and time.';
	if (startsAt instanceof Date && endsAt instanceof Date && endsAt <= startsAt)
		errors.endsAt = 'The offer must end after it starts.';
	if (usageLimit != null && !(usageLimit >= 1))
		errors.usageLimit = 'Enter a whole number, or leave it empty.';
	if (perCustomerLimit != null && !(perCustomerLimit >= 1))
		errors.perCustomerLimit = 'Enter a whole number, or leave it empty.';

	const value: OfferForm = {
		name,
		code,
		kind,
		percentBp,
		amountPaise: kind === 'amount' ? amountPaise : null,
		maxDiscountPaise:
			kind === 'percent' && maxDiscountPaise && maxDiscountPaise > 0 ? maxDiscountPaise : null,
		minSubtotalPaise: minSubtotalPaise && minSubtotalPaise > 0 ? minSubtotalPaise : 0,
		appliesTo,
		productIds,
		categoryIds,
		startsAt: startsAt instanceof Date ? startsAt : null,
		endsAt: endsAt instanceof Date ? endsAt : null,
		usageLimit: usageLimit && usageLimit >= 1 ? usageLimit : null,
		perCustomerLimit: perCustomerLimit && perCustomerLimit >= 1 ? perCustomerLimit : null,
		firstOrderOnly: form.get('firstOrderOnly') === 'on',
		active: form.get('active') === 'on'
	};
	return { value, errors, ok: Object.keys(errors).length === 0 };
}
