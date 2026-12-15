import { describe, expect, it } from 'vitest';
import { cleanMessage, parseNewTicket, parseReply, ticketRef } from './tickets';

const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};

describe('parseNewTicket', () => {
	it('accepts a title, a category and a description', () => {
		const r = parseNewTicket(
			form({
				subject: '  Payment   missing for #1042 ',
				category: 'payments',
				body: 'Customer paid but the order still shows pending.'
			})
		);
		expect(r).toEqual({
			ok: true,
			value: {
				subject: 'Payment missing for #1042',
				category: 'payments',
				body: 'Customer paid but the order still shows pending.'
			}
		});
	});

	it('names every missing part', () => {
		const r = parseNewTicket(form({ subject: 'hi', category: 'nope', body: 'short' }));
		expect(r.ok).toBe(false);
		if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['body', 'category', 'subject']);
	});
});

describe('messages', () => {
	it('keeps line breaks but trims blank runs and trailing spaces', () => {
		expect(cleanMessage('Step 1  \r\n\r\n\r\n\r\nStep 2 ')).toBe('Step 1\n\nStep 2');
	});

	it('refuses an empty reply', () => {
		expect(parseReply(form({ body: '   ' })).ok).toBe(false);
		expect(parseReply(form({ body: 'Thanks, fixed.' }))).toEqual({
			ok: true,
			body: 'Thanks, fixed.'
		});
	});

	it('formats ticket numbers', () => {
		expect(ticketRef(1001)).toBe('T-1001');
	});
});
