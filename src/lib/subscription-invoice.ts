/**
 * SymphoKart's invoices to merchants for their subscription: numbering and
 * the GST split. Shared by the server (issuing) and pages (display).
 */
import { splitGst } from '$lib/commerce/tax';

/**
 * SK/26-27/00001. One series per financial year (GST rule 46: unique within
 * the year, at most 16 characters). Kept apart from merchants' own INV/…
 * series, which belong to each store.
 */
export function subscriptionInvoiceNumber(fy: string, n: number): string {
	return `SK/${fy.slice(2)}/${String(n).padStart(5, '0')}`;
}

/**
 * Place of supply and the GST split for a subscription invoice. The place of
 * supply is the merchant's state when known, else SymphoKart's own. Same
 * state as SymphoKart: CGST + SGST; another state: IGST.
 */
export function subscriptionInvoiceTax(
	amounts: { pricePaise: number; gstPaise: number; totalPaise: number },
	sellerStateCode: string,
	buyerStateCode: string | null
) {
	const placeOfSupply = buyerStateCode || sellerStateCode;
	const interState = !!sellerStateCode && !!placeOfSupply && placeOfSupply !== sellerStateCode;
	return {
		placeOfSupply,
		interState,
		taxablePaise: amounts.pricePaise,
		totalPaise: amounts.totalPaise,
		...splitGst(amounts.gstPaise, interState)
	};
}
