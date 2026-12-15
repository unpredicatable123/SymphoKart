import { describe, expect, it } from 'vitest';
import { readShipmentForm } from './couriers';

const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};

describe('readShipmentForm', () => {
	it('accepts a courier, AWB and https tracking link', () => {
		const r = readShipmentForm(
			form({ courier: ' Blue  Dart ', awb: 'ab12345678', trackingUrl: 'https://t.example.in/x' })
		);
		expect(r).toEqual({
			ok: true,
			value: { courier: 'Blue Dart', awb: 'AB12345678', trackingUrl: 'https://t.example.in/x' }
		});
	});
	it('allows own delivery without AWB or link', () => {
		expect(readShipmentForm(form({ courier: 'Own delivery' })).ok).toBe(true);
	});
	it('rejects unsafe links and odd AWBs', () => {
		const r = readShipmentForm(
			form({ courier: 'DTDC', awb: 'a b', trackingUrl: 'javascript:alert(1)' })
		);
		expect(r.ok).toBe(false);
		if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['awb', 'trackingUrl']);
	});
});
