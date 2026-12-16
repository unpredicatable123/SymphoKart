/**
 * What a store spends: the kinds of expense and the rules for entering one.
 * Pure and safe for the browser. Amounts are what was paid, GST included.
 */
import { parseRupees } from '$lib/money';

export const EXPENSE_CATEGORIES = [
	'stock',
	'shipping',
	'packaging',
	'marketing',
	'staff',
	'rent',
	'fees',
	'other'
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_LABEL: Record<ExpenseCategory, string> = {
	stock: 'Stock and supplies',
	shipping: 'Courier and delivery',
	packaging: 'Packaging',
	marketing: 'Ads and marketing',
	staff: 'Staff pay',
	rent: 'Rent and bills',
	fees: 'Software and fees',
	other: 'Other'
};

export const isExpenseCategory = (v: unknown): v is ExpenseCategory =>
	(EXPENSE_CATEGORIES as readonly unknown[]).includes(v);

/** ₹2 crore: the most one entry can be, and within what the database column holds. */
export const MAX_EXPENSE_PAISE = 2_000_000_000;
export const MAX_STOCK_ADDED = 1_000_000;
export const EXPENSE_NOTE_MAX = 200;

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

/** Reads a rupee field. Empty (or 0) is null; anything that is not an amount is an error. */
export function readCost(
	form: FormData,
	name: string
): { ok: true; paise: number | null } | { ok: false; error: string } {
	const raw = text(form, name);
	if (!raw) return { ok: true, paise: null };
	const paise = parseRupees(raw);
	if (paise == null) return { ok: false, error: 'Enter an amount in rupees, like 85 or 85.50.' };
	if (paise > MAX_EXPENSE_PAISE) return { ok: false, error: 'One entry can be up to ₹2 crore.' };
	return { ok: true, paise: paise || null };
}

/** A real calendar day, not in the future. `today` is India's day. */
export function readDay(raw: string, today: string): string | null {
	if (!/^20\d\d-\d\d-\d\d$/.test(raw) || raw > today) return null;
	const d = new Date(`${raw}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === raw ? raw : null;
}

export type ExpenseInput = {
	category: ExpenseCategory;
	amountPaise: number;
	spentOn: string;
	note: string;
};

type Read<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

export function readExpenseForm(form: FormData, today: string): Read<ExpenseInput> {
	const errors: Record<string, string> = {};
	const category = text(form, 'category');
	if (!isExpenseCategory(category)) errors.category = 'Choose what it was for.';
	const cost = readCost(form, 'amount');
	if (!cost.ok) errors.amount = cost.error;
	else if (!cost.paise) errors.amount = 'Enter what you paid.';
	const spentOn = readDay(text(form, 'spentOn'), today);
	if (!spentOn) errors.spentOn = 'Choose a day up to today.';
	const note = text(form, 'note');
	if (note.length > EXPENSE_NOTE_MAX) errors.note = `Keep it under ${EXPENSE_NOTE_MAX} characters.`;
	if (Object.keys(errors).length || !cost.ok) return { ok: false, errors };
	return {
		ok: true,
		value: {
			category: category as ExpenseCategory,
			amountPaise: cost.paise!,
			spentOn: spentOn!,
			note
		}
	};
}

export type StockPurchase = {
	quantity: number;
	/** Null: the units are added without recording what they cost. */
	costPaise: number | null;
	spentOn: string;
	note: string;
};

export function readStockForm(form: FormData, today: string): Read<StockPurchase> {
	const errors: Record<string, string> = {};
	const raw = text(form, 'quantity');
	const quantity = /^\d{1,7}$/.test(raw) ? Number(raw) : 0;
	if (quantity < 1 || quantity > MAX_STOCK_ADDED)
		errors.quantity = 'Enter how many units came in, as a whole number.';
	const cost = readCost(form, 'cost');
	if (!cost.ok) errors.cost = cost.error;
	const spentOn = readDay(text(form, 'spentOn'), today);
	if (!spentOn) errors.spentOn = 'Choose a day up to today.';
	const note = text(form, 'note');
	if (note.length > EXPENSE_NOTE_MAX) errors.note = `Keep it under ${EXPENSE_NOTE_MAX} characters.`;
	if (Object.keys(errors).length || !cost.ok) return { ok: false, errors };
	return { ok: true, value: { quantity, costPaise: cost.paise, spentOn: spentOn!, note } };
}

/**
 * Who pays for an order's delivery. The store's delivery settings and offers
 * decide it at checkout: a charge on the order is the customer paying, none
 * means the store does.
 */
export const deliveryPaidBy = (shippingPaise: number): 'customer' | 'store' =>
	shippingPaise > 0 ? 'customer' : 'store';
