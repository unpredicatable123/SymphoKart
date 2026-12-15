import { describe, expect, it } from 'vitest';
import { inviteState } from './invite';

const now = Date.parse('2026-12-15T10:00:00Z');

describe('inviteState', () => {
	it('is accepted once the owner is active', () => {
		expect(inviteState('active', null, now)).toBe('accepted');
	});
	it('is active while the link still works', () => {
		expect(inviteState('invited', '2026-12-20T10:00:00Z', now)).toBe('active');
	});
	it('is inactive once the link expired, or when there is no link', () => {
		expect(inviteState('invited', '2026-12-15T09:59:59Z', now)).toBe('inactive');
		expect(inviteState('invited', null, now)).toBe('inactive');
	});
	it('is nothing for a store without an owner', () => {
		expect(inviteState(null, null, now)).toBeNull();
	});
});
