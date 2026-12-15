/**
 * The emails SymphoKart sends. Each returns subject, HTML and plain text.
 * Built from the blocks in ./layout so they all look like one product.
 * Add new emails here (order confirmation, GST invoice…) as phases land.
 */
import type { Email } from './email';
import { escapeHtml as e } from './html';
import {
	button,
	details,
	divider,
	emailLayout,
	linkFallback,
	note,
	paragraph,
	steps,
	type Brand
} from './layout';

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name;

// ---------------------------------------------------------------------------
// Merchant invite (Phase 0): sent when Sympho Admin onboards a merchant
// ---------------------------------------------------------------------------

export type MerchantInviteInput = Brand & {
	to: string;
	name: string;
	storeName: string;
	/** e.g. https://acme.symphokart.com */
	storeUrl: string;
	inviteUrl: string;
	expiresInDays: number;
};

const SETUP_STEPS = [
	{
		title: 'Add your business details',
		detail: 'Legal name, address and GSTIN for your tax invoices.'
	},
	{ title: 'Add your products', detail: 'Prices, stock, photos, HSN/SAC codes and GST rates.' },
	{ title: 'Connect Razorpay', detail: 'Customer payments go straight to your own account.' },
	{ title: 'Publish your store', detail: 'Open your doors to customers.' }
];

export function merchantInviteEmail(i: MerchantInviteInput): Email {
	const firstName = firstNameOf(i.name);
	const storeHost = i.storeUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
	const days = `${i.expiresInDays} day${i.expiresInDays === 1 ? '' : 's'}`;

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.storeName} is ready on SymphoKart. Choose a password to open your store admin.`,
		heading: 'Your store is ready to set up',
		footerReason:
			'You are receiving this because the SymphoKart team created a store for you. If this was not expected, you can ignore this email: nothing happens until the link is used.',
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`Welcome to SymphoKart. Your online store <strong style="color:#121614">${e(i.storeName)}</strong> has been created. Choose a password to open your store admin and start setting it up.`
			),
			details([
				{ label: 'Store', value: i.storeName },
				{ label: 'Address', value: storeHost, mono: true },
				{ label: 'Sign in as', value: i.to }
			]),
			button(i.inviteUrl, 'Set up my store'),
			note(
				`This link works once and expires in <strong>${e(days)}</strong>. If it expires, ask the SymphoKart team for a new one.`
			),
			divider(),
			paragraph(`<strong style="color:#121614">What happens next</strong>`),
			steps(SETUP_STEPS),
			divider(),
			linkFallback(i.inviteUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		`Welcome to SymphoKart. Your online store ${i.storeName} has been created.`,
		'',
		`Store:      ${i.storeName}`,
		`Address:    ${storeHost}`,
		`Sign in as: ${i.to}`,
		'',
		'Choose a password to open your store admin:',
		i.inviteUrl,
		'',
		`This link works once and expires in ${days}.`,
		'',
		'What happens next:',
		...SETUP_STEPS.map((s, n) => `${n + 1}. ${s.title}: ${s.detail}`),
		'',
		'If this was not expected, you can ignore this email.',
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: `${i.storeName} is ready to set up on SymphoKart`,
		html,
		text,
		tag: 'merchant_invite'
	};
}
