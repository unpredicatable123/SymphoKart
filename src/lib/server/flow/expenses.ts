/** What can be done with an expense, and with a variant's stock, right now. */
import type { Link, LinkField } from '$lib/links';
import type { MerchantAccess } from '$lib/identity/merchant-access';
import {
	EXPENSE_CATEGORIES,
	EXPENSE_LABEL,
	EXPENSE_NOTE_MAX,
	type ExpenseCategory
} from '$lib/commerce/expenses';
import { formatINR } from '$lib/format';
import { paiseToInput } from '$lib/money';
import { act, forAccess, open } from './links';

const dayField = (label: string, value: string, today: string): LinkField => ({
	name: 'spentOn',
	label,
	type: 'date',
	value,
	required: true,
	max: today
});

const noteField = (value = '', placeholder = ''): LinkField => ({
	name: 'note',
	label: 'Note',
	type: 'text',
	value,
	maxlength: EXPENSE_NOTE_MAX,
	placeholder
});

const amountField = (value = ''): LinkField => ({
	name: 'amount',
	label: 'Amount paid',
	type: 'money',
	value,
	required: true,
	hint: 'What you paid, GST included.'
});

const categoryField = (value = ''): LinkField => ({
	name: 'category',
	label: 'What for',
	type: 'select',
	value,
	required: true,
	placeholder: 'Choose one',
	choices: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_LABEL[c] }))
});

export const newExpenseLinks = (today: string, access: MerchantAccess | null): Link[] =>
	forAccess(
		[
			act('add', 'Add expense', '/admin/expenses?/add', {
				tone: 'primary',
				icon: 'add',
				hint: 'Courier charges are entered when you ship, and stock on the Stock page, so add only the rest here.',
				fields: [
					categoryField(),
					amountField(),
					dayField('Paid on', today, today),
					noteField('', 'e.g. 500 boxes from Sri Packaging')
				]
			})
		],
		access
	);

export function expenseLinks(
	e: {
		id: string;
		category: ExpenseCategory;
		amountPaise: number;
		spentOn: string;
		note: string;
		orderId: string | null;
		orderNumber: number | null;
		itemLabel: string | null;
	},
	today: string,
	access: MerchantAccess | null
): Link[] {
	const links: Link[] = [];
	/** Comes from an order or a stock purchase, which decides what it is for. */
	const fixed = !!e.orderId || !!e.itemLabel;
	if (e.orderId)
		links.push(open('order', `Order #${e.orderNumber}`, `/admin/orders/${e.orderId}`, {}));
	links.push(
		act('edit', 'Edit', '/admin/expenses?/edit', {
			icon: 'edit',
			submit: 'Save',
			data: { id: e.id, ...(fixed ? { category: e.category } : {}) },
			fields: [
				...(fixed ? [] : [categoryField(e.category)]),
				amountField(paiseToInput(e.amountPaise)),
				dayField('Paid on', e.spentOn, today),
				noteField(e.note)
			]
		}),
		act('delete', 'Delete', '/admin/expenses?/delete', {
			tone: 'destructive',
			icon: 'delete',
			data: { id: e.id },
			confirm: `Delete this expense of ${formatINR(e.amountPaise)}?${e.itemLabel ? ' The stock count stays as it is; correct it on the Stock page if needed.' : ''}`
		})
	);
	return forAccess(links, access);
}

export function stockLinks(
	v: { id: string; trackInventory: boolean },
	today: string,
	access: MerchantAccess | null
): Link[] {
	if (!v.trackInventory) return [];
	return forAccess(
		[
			act('add-stock', 'Add stock', '/admin/inventory?/addStock', {
				icon: 'add',
				data: { variantId: v.id },
				fields: [
					{
						name: 'quantity',
						label: 'Units that came in',
						type: 'number',
						required: true,
						maxlength: 7,
						hint: 'Added to the stock you have now.'
					},
					{
						name: 'cost',
						label: 'What you paid for them in all',
						type: 'money',
						hint: 'Recorded as an expense, GST included. Leave it empty to only add the units.'
					},
					dayField('Bought on', today, today),
					noteField('', 'e.g. supplier or bill number')
				]
			})
		],
		access
	);
}
