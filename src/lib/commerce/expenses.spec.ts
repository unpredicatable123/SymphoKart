import { describe, expect, it } from 'vitest';
import { deliveryPaidBy, readCost, readDay, readExpenseForm, readStockForm } from './expenses';

const form = (v: Record<string, string>) => {
	const f = new FormData();
	for (const [k, x] of Object.entries(v)) f.set(k, x);
	return f;
};
const today = '2026-12-16';

describe('readCost', () => {
	it('reads rupees, and an empty field or 0 as nothing to record', () => {
		expect(readCost(form({ cost: '1,250.50' }), 'cost')).toEqual({ ok: true, paise: 125050 });
		expect(readCost(form({ cost: ' ' }), 'cost')).toEqual({ ok: true, paise: null });
		expect(readCost(form({}), 'cost')).toEqual({ ok: true, paise: null });
		expect(readCost(form({ cost: '0' }), 'cost')).toEqual({ ok: true, paise: null });
	});
	it('refuses what is not an amount or would not fit', () => {
		for (const cost of ['-5', 'eighty', '12.345', '20000001'])
			expect(readCost(form({ cost }), 'cost').ok, cost).toBe(false);
		expect(readCost(form({ cost: '20000000' }), 'cost').ok).toBe(true);
	});
});

describe('readDay', () => {
	it('takes real days up to today', () => {
		expect(readDay(today, today)).toBe(today);
		expect(readDay('2024-02-29', today)).toBe('2024-02-29');
		for (const d of ['2026-12-17', '2026-02-30', '1999-01-01', '16/12/2026', ''])
			expect(readDay(d, today), d).toBeNull();
	});
});

describe('readExpenseForm', () => {
	const good = { category: 'packaging', amount: '450', spentOn: today, note: ' Boxes ' };
	it('reads a complete entry', () => {
		expect(readExpenseForm(form(good), today)).toEqual({
			ok: true,
			value: { category: 'packaging', amountPaise: 45000, spentOn: today, note: 'Boxes' }
		});
	});
	it('names every field that needs correcting', () => {
		const r = readExpenseForm(
			form({ category: 'yacht', amount: '', spentOn: '2027-01-01', note: 'x'.repeat(201) }),
			today
		);
		expect(r.ok ? [] : Object.keys(r.errors).sort()).toEqual([
			'amount',
			'category',
			'note',
			'spentOn'
		]);
	});
});

describe('readStockForm', () => {
	it('needs whole units; the cost is optional', () => {
		expect(readStockForm(form({ quantity: '20', cost: '', spentOn: today }), today)).toEqual({
			ok: true,
			value: { quantity: 20, costPaise: null, spentOn: today, note: '' }
		});
		for (const quantity of ['0', '-3', '1.5', '', '9999999'])
			expect(readStockForm(form({ quantity, spentOn: today }), today).ok, quantity).toBe(false);
	});
});

describe('deliveryPaidBy', () => {
	it('is the store when the order had no delivery charge', () => {
		expect(deliveryPaidBy(4900)).toBe('customer');
		expect(deliveryPaidBy(0)).toBe('store');
	});
});
