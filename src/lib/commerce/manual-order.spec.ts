import { describe, expect, it } from 'vitest';
import {
	emptyManualOrder,
	readManualOrderForm,
	spreadDiscount,
	validateManualOrder
} from './manual-order';
import { suggestGstRate } from '$lib/tenant/hsn-rates';

const V1 = '11111111-1111-4111-8111-111111111111';
const V2 = '22222222-2222-4222-8222-222222222222';

function form(entries: [string, string][]) {
	const f = new FormData();
	for (const [k, v] of entries) f.append(k, v);
	return f;
}

const base: [string, string][] = [
	['name', 'Asha Rao'],
	['phone', '+91 98765 43210'],
	['handover', 'store'],
	['method', 'cash'],
	['variantId', V1],
	['quantity', '2']
];

describe('manual orders', () => {
	it('accepts a counter sale with no email or address', () => {
		const { value, errors } = validateManualOrder(readManualOrderForm(form(base)));
		expect(errors).toEqual({});
		expect(value).toMatchObject({
			phone: '9876543210',
			email: '',
			address: null,
			shippingPaise: 0,
			method: 'cash',
			notify: false,
			lines: [{ variantId: V1, quantity: 2 }]
		});
	});

	it('needs an address to ship, and checks amounts and items', () => {
		const { value, errors } = validateManualOrder({
			...emptyManualOrder(),
			name: 'A',
			phone: '123',
			email: 'nope',
			handover: 'ship',
			discount: 'abc',
			method: 'cheque'
		});
		expect(value).toBeNull();
		expect(Object.keys(errors).sort()).toEqual(
			[
				'city',
				'discount',
				'email',
				'line1',
				'lines',
				'method',
				'name',
				'phone',
				'pincode',
				'stateCode'
			].sort()
		);
	});

	it('drops repeated items and rejects bad quantities', () => {
		const v = readManualOrderForm(
			form([...base, ['variantId', V1], ['quantity', '5'], ['variantId', V2], ['quantity', '0']])
		);
		const { errors } = validateManualOrder(v);
		expect(errors.lines).toMatch(/whole number/);
	});

	it('spreads a discount so the parts add up', () => {
		expect(spreadDiscount([10000, 20000, 30001], 1000)).toEqual([166, 333, 501]);
		expect(spreadDiscount([500], 900)).toEqual([500]);
		expect(spreadDiscount([100, 200], 0)).toEqual([0, 0]);
	});
});

describe('GST rate from HSN', () => {
	it('uses the longest matching prefix', () => {
		expect(suggestGstRate('61091000')?.rateBp).toBe(500);
		expect(suggestGstRate('6109')?.note).toMatch(/2,500/);
		expect(suggestGstRate('85171300')?.rateBp).toBe(1800);
		expect(suggestGstRate('33074100')?.rateBp).toBe(500);
		expect(suggestGstRate('4901')?.rateBp).toBe(0);
	});
	it('says nothing for services, unknown codes or bad input', () => {
		expect(suggestGstRate('998314')).toBeNull();
		expect(suggestGstRate('2202')).toBeNull();
		expect(suggestGstRate('61')).toBeNull();
	});
});
