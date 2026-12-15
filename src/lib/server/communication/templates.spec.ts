import { describe, expect, it } from 'vitest';
import { merchantInviteEmail } from './templates';

const input = {
	homeUrl: 'https://symphokart.com/',
	to: 'owner@example.com',
	name: 'Asha <b>Rao</b>',
	storeName: 'Tea & <Spice>',
	storeUrl: 'https://tea-spice.symphokart.com/',
	inviteUrl: 'https://tea-spice.symphokart.com/admin/invite/abc123',
	expiresInDays: 7
};

describe('merchantInviteEmail', () => {
	const email = merchantInviteEmail(input);

	it('escapes values in the HTML', () => {
		expect(email.html).not.toContain('<Spice>');
		expect(email.html).toContain('Tea &amp; &lt;Spice&gt;');
		expect(email.html).not.toContain('<b>Rao</b>');
	});

	it('links the invite and shows the store host', () => {
		expect(email.html).toContain(`href="${input.inviteUrl}"`);
		expect(email.html).toContain('tea-spice.symphokart.com');
		expect(email.html).toContain('7 days');
	});

	it('has a plain-text part with the full link on its own line', () => {
		expect(email.text.split('\n')).toContain(input.inviteUrl);
		expect(email.text).toContain('Hi Asha,');
	});

	it('stays transactional for inbox placement', () => {
		expect(email.html).not.toMatch(/<img\b/i); // no remote images
		expect(email.subject).not.toMatch(/[!]|free|offer/i);
		expect(email.subject).toBe('Tea & <Spice> is ready to set up on SymphoKart');
		expect(email.tag).toBe('merchant_invite');
	});
});
