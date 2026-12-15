import { describe, expect, it } from 'vitest';
import { subscriptionInvoiceNumber, subscriptionInvoiceTax } from './subscription-invoice';

const THREE_MONTHS = { pricePaise: 13_500_00, gstPaise: 2_430_00, totalPaise: 15_930_00 };

describe('subscriptionInvoiceNumber', () => {
	it('numbers per financial year, within 16 characters', () => {
		expect(subscriptionInvoiceNumber('2026-27', 1)).toBe('SK/26-27/00001');
		expect(subscriptionInvoiceNumber('2027-28', 12345).length).toBeLessThanOrEqual(16);
	});
});

describe('subscriptionInvoiceTax', () => {
	it('splits CGST + SGST within SymphoKart’s state', () => {
		const t = subscriptionInvoiceTax(THREE_MONTHS, '29', '29');
		expect(t).toMatchObject({ placeOfSupply: '29', interState: false, igstPaise: 0 });
		expect(t.cgstPaise + t.sgstPaise).toBe(2_430_00);
		expect(t.cgstPaise).toBe(1_215_00);
	});

	it('charges IGST to a merchant in another state', () => {
		const t = subscriptionInvoiceTax(THREE_MONTHS, '29', '33');
		expect(t).toMatchObject({ placeOfSupply: '33', interState: true, igstPaise: 2_430_00 });
		expect(t.cgstPaise + t.sgstPaise).toBe(0);
	});

	it('uses SymphoKart’s state when the merchant’s is unknown', () => {
		expect(subscriptionInvoiceTax(THREE_MONTHS, '29', null)).toMatchObject({
			placeOfSupply: '29',
			interState: false
		});
	});

	it('gives an odd paisa to SGST so the halves add up', () => {
		const t = subscriptionInvoiceTax(
			{ pricePaise: 101, gstPaise: 19, totalPaise: 120 },
			'29',
			'29'
		);
		expect([t.cgstPaise, t.sgstPaise]).toEqual([9, 10]);
	});
});
