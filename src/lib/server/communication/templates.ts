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

// ---------------------------------------------------------------------------
// Sympho Admin password reset
// ---------------------------------------------------------------------------

export type PlatformPasswordResetInput = Brand & {
	to: string;
	name: string;
	resetUrl: string;
	expiresInMinutes: number;
	/** The IP the request came from, so the user can spot one that was not them. */
	ip: string | null;
};

export function platformPasswordResetEmail(i: PlatformPasswordResetInput): Email {
	const firstName = firstNameOf(i.name);
	const minutes = `${i.expiresInMinutes} minutes`;

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: 'Choose a new password for Sympho Admin. The link works once.',
		heading: 'Reset your Sympho Admin password',
		footerReason:
			'You are receiving this because someone asked to reset the password of this Sympho Admin account. If it was not you, ignore this email: your password stays the same.',
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				'We received a request to reset the password for your Sympho Admin account. Choose a new one with the button below.'
			),
			details([
				{ label: 'Account', value: i.to },
				...(i.ip ? [{ label: 'Requested from', value: i.ip, mono: true }] : [])
			]),
			button(i.resetUrl, 'Choose a new password'),
			note(
				`This link works once and expires in <strong>${e(minutes)}</strong>. Choosing a new password signs you out on every device. If you use two-step login, you will still need your code.`
			),
			divider(),
			linkFallback(i.resetUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		'We received a request to reset the password for your Sympho Admin account.',
		'',
		`Account: ${i.to}`,
		...(i.ip ? [`Requested from: ${i.ip}`] : []),
		'',
		'Choose a new password:',
		i.resetUrl,
		'',
		`This link works once and expires in ${minutes}.`,
		'If it was not you, ignore this email: your password stays the same.',
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: 'Reset your Sympho Admin password',
		html,
		text,
		tag: 'platform_password_reset'
	};
}
