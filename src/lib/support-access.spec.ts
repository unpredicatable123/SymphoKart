import { describe, expect, it } from 'vitest';
import { durationText, parseSupportRequest, supportStatus } from './support-access';

const HOUR = 60 * 60 * 1000;
const now = Date.parse('2026-12-15T10:00:00Z');

describe('supportStatus', () => {
	it('keeps a request pending for 72 hours, then calls it unanswered', () => {
		const createdAt = new Date(now - 71 * HOUR);
		expect(supportStatus({ status: 'pending', createdAt, expiresAt: null }, now)).toBe('pending');
		const old = new Date(now - 73 * HOUR);
		expect(supportStatus({ status: 'pending', createdAt: old, expiresAt: null }, now)).toBe(
			'unanswered'
		);
	});

	it('closes approved access at its end time', () => {
		const createdAt = new Date(now - 2 * HOUR);
		const open = { status: 'approved' as const, createdAt, expiresAt: new Date(now + HOUR) };
		expect(supportStatus(open, now)).toBe('active');
		expect(supportStatus({ ...open, expiresAt: new Date(now) }, now)).toBe('expired');
		expect(supportStatus({ ...open, expiresAt: null }, now)).toBe('expired');
	});

	it('passes the closed states through', () => {
		const r = { createdAt: new Date(now), expiresAt: null };
		expect(supportStatus({ ...r, status: 'declined' }, now)).toBe('declined');
		expect(supportStatus({ ...r, status: 'ended' }, now)).toBe('ended');
	});
});

describe('parseSupportRequest', () => {
	const form = (o: Record<string, string>) => {
		const f = new FormData();
		for (const [k, v] of Object.entries(o)) f.set(k, v);
		return f;
	};
	const storeId = '7f1c1a52-6a3c-4d8e-9a55-0d4c1f1b2e3a';

	it('accepts a store, a real reason and a listed duration', () => {
		const r = parseSupportRequest(
			form({ storeId, reason: '  Orders  not   showing on the dashboard ', durationHours: '4' })
		);
		expect(r).toEqual({
			ok: true,
			value: { storeId, reason: 'Orders not showing on the dashboard', durationHours: 4 }
		});
	});

	it('refuses a short reason and an unlisted duration', () => {
		const r = parseSupportRequest(form({ storeId, reason: 'help', durationHours: '5' }));
		expect(r.ok).toBe(false);
		if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['durationHours', 'reason']);
	});
});

describe('durationText', () => {
	it('reads naturally', () => {
		expect(durationText(1)).toBe('1 hour');
		expect(durationText(4)).toBe('4 hours');
		expect(durationText(24)).toBe('1 day');
		expect(durationText(72)).toBe('3 days');
	});
});
