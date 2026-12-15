import { describe, expect, it } from 'vitest';
import {
	creditNoteNumber,
	refundTax,
	returnableQuantities,
	returnWindow,
	suggestedRefund
} from './refund';

describe('creditNoteNumber', () => {
	it('uses the CN series for the financial year', () => {
		expect(creditNoteNumber('2026-27', 1)).toBe('CN/26-27/00001');
		expect(creditNoteNumber('2026-27', 1).length).toBeLessThanOrEqual(16);
	});
});

describe('refundTax', () => {
	const order = { totalPaise: 118000, cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0 };
	it('reverses tax in proportion', () => {
		expect(refundTax(order, 59000)).toEqual({
			taxablePaise: 50000,
			cgstPaise: 4500,
			sgstPaise: 4500,
			igstPaise: 0
		});
	});
	it('always adds up to the amount', () => {
		for (const amt of [1, 333, 7777, 118000]) {
			const t = refundTax(order, amt);
			expect(t.taxablePaise + t.cgstPaise + t.sgstPaise + t.igstPaise).toBe(amt);
		}
	});
	it('handles an order without GST', () => {
		expect(refundTax({ totalPaise: 5000, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 }, 2000)).toEqual(
			{ taxablePaise: 2000, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 }
		);
	});
});

describe('suggestedRefund', () => {
	const items = [
		{ id: 'a', quantity: 3, refundedQuantity: 0, totalPaise: 1000 },
		{ id: 'b', quantity: 1, refundedQuantity: 0, totalPaise: 50000 }
	];
	it('refunds each unit’s share and the last unit takes the remainder', () => {
		const opts = { shippingPaise: 0, includeShipping: false, remainingPaise: 99999 };
		expect(suggestedRefund(items, [{ orderItemId: 'a', quantity: 1 }], opts)).toBe(333);
		expect(suggestedRefund(items, [{ orderItemId: 'a', quantity: 3 }], opts)).toBe(1000);
	});
	it('adds delivery for a cancellation and caps at what is left', () => {
		const lines = [
			{ orderItemId: 'a', quantity: 3 },
			{ orderItemId: 'b', quantity: 1 }
		];
		expect(
			suggestedRefund(items, lines, {
				shippingPaise: 4000,
				includeShipping: true,
				remainingPaise: 55000
			})
		).toBe(55000);
		expect(
			suggestedRefund(items, lines, {
				shippingPaise: 4000,
				includeShipping: true,
				remainingPaise: 99999
			})
		).toBe(55000);
	});
	it('ignores units already refunded', () => {
		const partly = [{ id: 'a', quantity: 3, refundedQuantity: 2, totalPaise: 1000 }];
		expect(
			suggestedRefund(partly, [{ orderItemId: 'a', quantity: 3 }], {
				shippingPaise: 0,
				includeShipping: false,
				remainingPaise: 99999
			})
		).toBe(334);
	});
});

describe('returnWindow', () => {
	const delivered = new Date('2026-12-01T10:00:00Z');
	it('is open within the window', () => {
		expect(returnWindow(delivered, 7, new Date('2026-12-08T09:00:00Z')).open).toBe(true);
		expect(returnWindow(delivered, 7, new Date('2026-12-08T11:00:00Z')).open).toBe(false);
	});
	it('is closed when returns are off or the order is not delivered', () => {
		expect(returnWindow(delivered, 0).open).toBe(false);
		expect(returnWindow(null, 7).open).toBe(false);
	});
});

describe('returnableQuantities', () => {
	it('subtracts refunded units and open returns, not rejected ones', () => {
		const items = [
			{ id: 'a', quantity: 3, refundedQuantity: 1 },
			{ id: 'b', quantity: 2, refundedQuantity: 0 }
		];
		const left = returnableQuantities(items, [
			{ status: 'rejected', items: [{ orderItemId: 'b', quantity: 2 }] },
			{ status: 'requested', items: [{ orderItemId: 'b', quantity: 1 }] },
			{ status: 'completed', items: [{ orderItemId: 'a', quantity: 1 }] }
		]);
		expect(left.get('a')).toBe(2);
		expect(left.get('b')).toBe(1);
	});
});
