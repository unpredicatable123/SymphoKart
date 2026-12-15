/**
 * Refund and return rules shared by the merchant admin and the storefront.
 * Pure functions: amounts in paise, no database.
 */

/** GST credit note number: CN/26-27/00001, one series per store per financial year. */
export function creditNoteNumber(fy: string, n: number): string {
	return `CN/${fy.slice(2)}/${String(n).padStart(5, '0')}`;
}

export type OrderTaxTotals = {
	totalPaise: number;
	cgstPaise: number;
	sgstPaise: number;
	igstPaise: number;
};

/**
 * The tax inside a refund, in the same proportion as the order: refunding
 * 40% of the order reverses 40% of each tax. The parts add up to the amount.
 */
export function refundTax(order: OrderTaxTotals, amountPaise: number) {
	if (order.totalPaise <= 0 || amountPaise <= 0)
		return { taxablePaise: Math.max(amountPaise, 0), cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
	const share = (tax: number) => Math.round((tax * amountPaise) / order.totalPaise);
	const cgstPaise = share(order.cgstPaise);
	const sgstPaise = share(order.sgstPaise);
	const igstPaise = share(order.igstPaise);
	return {
		taxablePaise: amountPaise - cgstPaise - sgstPaise - igstPaise,
		cgstPaise,
		sgstPaise,
		igstPaise
	};
}

export type RefundableItem = {
	id: string;
	quantity: number;
	refundedQuantity: number;
	totalPaise: number;
};

/**
 * What to refund for some units: each unit's share of its line total.
 * Adds delivery when asked (a whole-order cancellation). Never more than
 * what is left to refund on the order.
 */
export function suggestedRefund(
	items: RefundableItem[],
	lines: { orderItemId: string; quantity: number }[],
	o: { shippingPaise: number; includeShipping: boolean; remainingPaise: number }
): number {
	let amount = o.includeShipping ? o.shippingPaise : 0;
	for (const line of lines) {
		const item = items.find((i) => i.id === line.orderItemId);
		if (!item || line.quantity <= 0) continue;
		const units = Math.min(line.quantity, item.quantity - item.refundedQuantity);
		if (units <= 0) continue;
		// The last units take the remainder, so refunding every unit returns the full line.
		const left = item.quantity - item.refundedQuantity;
		const perUnit = Math.floor(item.totalPaise / item.quantity);
		const remainderUnits = item.totalPaise - perUnit * item.quantity;
		amount += units * perUnit + (units === left ? remainderUnits : 0);
	}
	return Math.max(0, Math.min(amount, o.remainingPaise));
}

/** Whether a delivered order can still be returned, and until when. */
export function returnWindow(
	deliveredAt: Date | null,
	days: number,
	now: Date = new Date()
): { open: boolean; until: Date | null } {
	if (!deliveredAt || days <= 0) return { open: false, until: null };
	const until = new Date(deliveredAt.getTime() + days * 24 * 60 * 60 * 1000);
	return { open: now <= until, until };
}

/**
 * Units of each item a customer can still ask to return: bought, minus
 * refunded, minus units already in a return that was not rejected.
 */
export function returnableQuantities(
	items: { id: string; quantity: number; refundedQuantity: number }[],
	returns: { status: string; items: { orderItemId: string; quantity: number }[] }[]
): Map<string, number> {
	const claimed = new Map<string, number>();
	for (const r of returns) {
		if (r.status === 'rejected') continue;
		for (const l of r.items)
			claimed.set(l.orderItemId, (claimed.get(l.orderItemId) ?? 0) + l.quantity);
	}
	const out = new Map<string, number>();
	for (const i of items) {
		// A refunded unit may also be in a completed return: count it once.
		const used = Math.max(i.refundedQuantity, claimed.get(i.id) ?? 0);
		out.set(i.id, Math.max(0, i.quantity - used));
	}
	return out;
}

export const RETURN_REASONS = [
	{ value: 'damaged', label: 'Arrived damaged or defective' },
	{ value: 'wrong_item', label: 'Received the wrong item' },
	{ value: 'not_as_described', label: 'Not as described' },
	{ value: 'size_fit', label: 'Size or fit is not right' },
	{ value: 'changed_mind', label: 'No longer needed' },
	{ value: 'other', label: 'Something else' }
] as const;

export const returnReasonLabel = (value: string) =>
	RETURN_REASONS.find((r) => r.value === value)?.label ?? value;
