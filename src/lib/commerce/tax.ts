/**
 * GST for one order, in integer paise (README: money in paise, rates in
 * basis points). Shared by the cart, checkout, order and invoice so every
 * screen shows the same numbers the customer is charged.
 *
 * - Prices may include GST (usual for retail) or have it added on top.
 * - Seller and delivery address in the same state: CGST + SGST, split in
 *   half. Different states: IGST.
 * - A seller not registered for GST charges no GST.
 * - The delivery charge follows the principal supply, so it is taxed at the
 *   highest rate among the items (CGST Act s.8, composite supply).
 * - A discount (Phase 5 offers) is taken off a line's price before GST is
 *   worked out, so tax is charged on the discounted value (CGST Act
 *   s.15(3)(a): a discount shown on the invoice is not part of the value).
 */

export type TaxLineInput = {
	unitPricePaise: number;
	quantity: number;
	gstRateBp: number;
};

export type TaxLine = {
	/** What the customer pays for the line, after any discount. */
	totalPaise: number;
	/** How much less the customer pays for the line because of a discount. */
	discountPaise: number;
	taxablePaise: number;
	taxPaise: number;
};

export type OrderTotals = {
	lines: TaxLine[];
	/** Sum of line totals before discount and delivery. */
	subtotalPaise: number;
	/** Taken off the items by an offer; total = subtotal − discount + delivery. */
	discountPaise: number;
	/** Delivery charge an offer waived (free delivery), for showing the saving. */
	shippingWaivedPaise: number;
	/** Delivery charge as paid by the customer. */
	shippingPaise: number;
	shippingTaxablePaise: number;
	shippingTaxPaise: number;
	shippingRateBp: number;
	taxablePaise: number;
	cgstPaise: number;
	sgstPaise: number;
	igstPaise: number;
	totalPaise: number;
	interState: boolean;
};

export type TaxContext = {
	gstRegistered: boolean;
	pricesIncludeGst: boolean;
	sellerStateCode: string;
	/** Delivery state; null before the customer has given an address. */
	buyerStateCode: string | null;
};

/**
 * GST on one line as CGST + SGST (same state; the odd paisa goes to SGST)
 * or IGST. Invoice rows and order totals both use this, so they always add up.
 */
export function splitGst(taxPaise: number, interState: boolean) {
	if (interState) return { cgstPaise: 0, sgstPaise: 0, igstPaise: taxPaise };
	const cgstPaise = Math.floor(taxPaise / 2);
	return { cgstPaise, sgstPaise: taxPaise - cgstPaise, igstPaise: 0 };
}

/** Split an amount into taxable value and GST. */
export function splitTax(
	amountPaise: number,
	rateBp: number,
	inclusive: boolean
): { totalPaise: number; taxablePaise: number; taxPaise: number } {
	if (rateBp <= 0) return { totalPaise: amountPaise, taxablePaise: amountPaise, taxPaise: 0 };
	if (inclusive) {
		const taxablePaise = Math.round((amountPaise * 10000) / (10000 + rateBp));
		return { totalPaise: amountPaise, taxablePaise, taxPaise: amountPaise - taxablePaise };
	}
	const taxPaise = Math.round((amountPaise * rateBp) / 10000);
	return { totalPaise: amountPaise + taxPaise, taxablePaise: amountPaise, taxPaise };
}

export type Discount = {
	/** Paise off each line's price (unit price × quantity), in the same order as the items. */
	lines?: number[];
	/** The offer makes delivery free. */
	freeShipping?: boolean;
};

/** Delivery charge before tax-inclusion is applied: flat fee, or free over a threshold. */
export function shippingFee(
	subtotalPaise: number,
	feePaise: number,
	freeOverPaise: number | null
): number {
	if (subtotalPaise <= 0) return 0;
	if (freeOverPaise != null && subtotalPaise >= freeOverPaise) return 0;
	return Math.max(0, feePaise);
}

export function computeTotals(
	items: TaxLineInput[],
	ctx: TaxContext,
	shipping: { feePaise: number; freeOverPaise: number | null },
	discount: Discount = {}
): OrderTotals {
	const charge = ctx.gstRegistered;
	const inclusive = ctx.pricesIncludeGst || !charge;

	const lines: TaxLine[] = items.map((i, n) => {
		const rate = charge ? i.gstRateBp : 0;
		const price = i.unitPricePaise * i.quantity;
		const off = Math.min(price, Math.max(0, Math.floor(discount.lines?.[n] ?? 0)));
		const gross = splitTax(price, rate, inclusive);
		const net = off ? splitTax(price - off, rate, inclusive) : gross;
		return { ...net, discountPaise: gross.totalPaise - net.totalPaise };
	});
	const discountPaise = lines.reduce((s, l) => s + l.discountPaise, 0);
	const subtotalPaise = lines.reduce((s, l) => s + l.totalPaise, 0) + discountPaise;

	// The free-delivery threshold compares with what the customer pays for the items.
	const charged = shippingFee(
		subtotalPaise - discountPaise,
		shipping.feePaise,
		shipping.freeOverPaise
	);
	const fee = discount.freeShipping ? 0 : charged;
	const shippingRateBp = charge ? Math.max(0, ...items.map((i) => i.gstRateBp)) : 0;
	const ship = splitTax(fee, shippingRateBp, inclusive);

	const taxablePaise = lines.reduce((s, l) => s + l.taxablePaise, 0) + ship.taxablePaise;
	// Until there is an address, show the split for a same-state sale.
	const interState = ctx.buyerStateCode != null && ctx.buyerStateCode !== ctx.sellerStateCode;

	let cgstPaise = 0;
	let sgstPaise = 0;
	let igstPaise = 0;
	for (const t of [...lines.map((l) => l.taxPaise), ship.taxPaise]) {
		const g = splitGst(t, interState);
		cgstPaise += g.cgstPaise;
		sgstPaise += g.sgstPaise;
		igstPaise += g.igstPaise;
	}

	return {
		lines,
		subtotalPaise,
		discountPaise,
		shippingWaivedPaise: discount.freeShipping
			? splitTax(charged, shippingRateBp, inclusive).totalPaise
			: 0,
		shippingPaise: ship.totalPaise,
		shippingTaxablePaise: ship.taxablePaise,
		shippingTaxPaise: ship.taxPaise,
		shippingRateBp,
		taxablePaise,
		cgstPaise,
		sgstPaise,
		igstPaise,
		totalPaise: subtotalPaise - discountPaise + ship.totalPaise,
		interState
	};
}

/**
 * Indian financial year label for a date in IST: April–March.
 * 15 Dec 2026 → "2026-27", 10 Feb 2027 → "2026-27".
 */
export function financialYear(d: Date): string {
	const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
	const y = ist.getUTCFullYear();
	const start = ist.getUTCMonth() >= 3 ? y : y - 1;
	return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/**
 * INV/26-27/00001. GST rule 46: unique per financial year, at most 16
 * characters, so this stays valid up to 999,999 invoices a year.
 */
export function invoiceNumber(fy: string, n: number): string {
	return `INV/${fy.slice(2)}/${String(n).padStart(5, '0')}`;
}
