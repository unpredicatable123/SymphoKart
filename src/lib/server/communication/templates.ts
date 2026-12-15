/**
 * The emails SymphoKart sends. Each returns subject, HTML and plain text.
 * Built from the blocks in ./layout so they all look like one product.
 * Add new emails here (order confirmation, GST invoice…) as phases land.
 */
import type { Email } from './email';
import { escapeHtml as e } from './html';
import {
	C,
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
// Staff invite (Phase 4): sent when a store owner adds someone to their team
// ---------------------------------------------------------------------------

export type StaffInviteInput = Brand & {
	to: string;
	name: string;
	invitedBy: string;
	storeName: string;
	/** e.g. https://acme.symphokart.com */
	storeUrl: string;
	inviteUrl: string;
	roleLabel: string;
	roleSummary: string;
	expiresInDays: number;
};

export function staffInviteEmail(i: StaffInviteInput): Email {
	const firstName = firstNameOf(i.name);
	const storeHost = i.storeUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
	const days = `${i.expiresInDays} day${i.expiresInDays === 1 ? '' : 's'}`;

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.invitedBy} added you to the ${i.storeName} team. Choose a password to sign in.`,
		heading: `Join the ${i.storeName} team`,
		footerReason: `You are receiving this because ${i.invitedBy} added you to their store on SymphoKart. If this was not expected, you can ignore this email: nothing happens until the link is used.`,
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`${e(i.invitedBy)} added you to the team for <strong style="color:${C.ink}">${e(i.storeName)}</strong>. Choose a password to open the store admin.`
			),
			details([
				{ label: 'Store', value: i.storeName },
				{ label: 'Admin', value: `${storeHost}/admin`, mono: true },
				{ label: 'Sign in as', value: i.to },
				{ label: 'Role', value: `${i.roleLabel}: ${i.roleSummary}` }
			]),
			button(i.inviteUrl, 'Choose a password'),
			note(
				`This link works once and expires in <strong>${e(days)}</strong>. If it expires, ask ${e(i.invitedBy)} to send a new one.`
			),
			divider(),
			linkFallback(i.inviteUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		`${i.invitedBy} added you to the team for ${i.storeName}.`,
		'',
		`Store:      ${i.storeName}`,
		`Admin:      ${storeHost}/admin`,
		`Sign in as: ${i.to}`,
		`Role:       ${i.roleLabel}: ${i.roleSummary}`,
		'',
		'Choose a password to open the store admin:',
		i.inviteUrl,
		'',
		`This link works once and expires in ${days}.`,
		'',
		'If this was not expected, you can ignore this email.',
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: `You've been added to the ${i.storeName} team`,
		html,
		text,
		tag: 'staff_invite'
	};
}

// ---------------------------------------------------------------------------
// Custom domain alert (Phase 4): sent to the SymphoKart team, who add or remove
// the domain in the Vercel project by hand
// ---------------------------------------------------------------------------

export type DomainSetupInput = Brand & {
	to: string;
	kind: 'verified' | 'removed';
	storeName: string;
	storeSlug: string;
	hostname: string;
	/** www.{domain} for a main domain, which should be added too. */
	www: string | null;
};

export function domainSetupEmail(i: DomainSetupInput): Email {
	const names = i.www ? [i.hostname, i.www] : [i.hostname];
	const add = i.kind === 'verified';
	const heading = add ? 'Add a custom domain in Vercel' : 'Remove a custom domain from Vercel';
	const action = add
		? `Add ${names.join(' and ')} to the SymphoKart Vercel project (Settings → Domains). Vercel issues the SSL certificate. The merchant then presses Check DNS again to finish.`
		: `The merchant removed ${i.hostname}. Remove ${names.join(' and ')} from the SymphoKart Vercel project (Settings → Domains).`;

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.storeName}: ${add ? 'add' : 'remove'} ${i.hostname} in Vercel.`,
		heading,
		footerReason:
			'You are receiving this because this address is set as PLATFORM_ALERT_EMAIL for SymphoKart.',
		body: [
			paragraph(e(action)),
			details([
				{ label: 'Store', value: `${i.storeName} (${i.storeSlug})` },
				{ label: 'Domain', value: i.hostname, mono: true },
				...(i.www ? [{ label: 'Also', value: i.www, mono: true }] : [])
			]),
			add
				? note(
						'The merchant has proven they own this domain with a TXT record. Until it is added in Vercel, visitors cannot reach the store on it.'
					)
				: ''
		].join('\n')
	});

	const text = [
		heading,
		'',
		action,
		'',
		`Store:  ${i.storeName} (${i.storeSlug})`,
		`Domain: ${i.hostname}`,
		...(i.www ? [`Also:   ${i.www}`] : []),
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: `${add ? 'Add' : 'Remove'} ${i.hostname} in Vercel (${i.storeName})`,
		html,
		text,
		tag: 'domain_alert'
	};
}

// ---------------------------------------------------------------------------
// Storefront (Phase 2): sent to a store's customers, in the store's name
// ---------------------------------------------------------------------------

const inr = (paise: number) =>
	new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);

export type OrderEmailItem = {
	name: string;
	variantLabel: string;
	quantity: number;
	totalPaise: number;
};

export type OrderEmailInput = {
	storeName: string;
	storeUrl: string;
	replyTo: string | null;
	to: string;
	customerName: string;
	orderNumber: number;
	orderUrl: string;
	invoiceNumber: string | null;
	items: OrderEmailItem[];
	/** Taken off by an offer (Phase 5), with the offer's code or name. */
	discountPaise?: number;
	discountLabel?: string | null;
	shippingPaise: number;
	totalPaise: number;
	address: string;
};

function itemRows(items: OrderEmailItem[]) {
	return items.map((i) => ({
		label: `${i.quantity} × ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''}`,
		value: inr(i.totalPaise)
	}));
}

export function orderConfirmationEmail(i: OrderEmailInput): Email {
	const first = firstNameOf(i.customerName);
	const rows = [
		...itemRows(i.items),
		...(i.discountPaise
			? [
					{
						label: `Discount${i.discountLabel ? ` (${i.discountLabel})` : ''}`,
						value: `−${inr(i.discountPaise)}`
					}
				]
			: []),
		{ label: 'Delivery', value: i.shippingPaise ? inr(i.shippingPaise) : 'Free' },
		{ label: 'Total paid', value: inr(i.totalPaise) }
	];
	const html = emailLayout({
		homeUrl: i.storeUrl,
		storeName: i.storeName,
		preheader: `We have your payment for order #${i.orderNumber}. Here is what you bought.`,
		heading: `Thank you for your order`,
		footerReason: `You are receiving this because you placed order #${i.orderNumber} at ${i.storeName}. Reply to this email to contact the store.`,
		body: [
			paragraph(`Hi ${e(first)},`),
			paragraph(
				`Your payment went through and ${e(i.storeName)} has your order <strong style="color:#121614">#${i.orderNumber}</strong>. They will let you know when it ships.`
			),
			details(rows),
			paragraph(`<strong style="color:#121614">Delivering to</strong><br>${e(i.address)}`, {
				small: true
			}),
			button(i.orderUrl, 'View order and invoice'),
			i.invoiceNumber
				? note(`Your GST invoice number is <strong>${e(i.invoiceNumber)}</strong>.`)
				: '',
			divider(),
			linkFallback(i.orderUrl)
		].join('\n')
	});
	const text = [
		`Hi ${first},`,
		'',
		`Your payment went through and ${i.storeName} has your order #${i.orderNumber}.`,
		'',
		...rows.map((r) => `${r.label}: ${r.value}`),
		'',
		`Delivering to: ${i.address}`,
		i.invoiceNumber ? `Invoice: ${i.invoiceNumber}` : '',
		'',
		'View your order and invoice:',
		i.orderUrl,
		'',
		`${i.storeName} · Powered by SymphoKart`
	]
		.filter((l, n, a) => l !== '' || a[n - 1] !== '')
		.join('\n');
	return {
		to: i.to,
		subject: `Order #${i.orderNumber} confirmed · ${i.storeName}`,
		html,
		text,
		tag: 'order_confirmation',
		fromName: `${i.storeName} via SymphoKart`,
		replyTo: i.replyTo ?? undefined
	};
}

export type NewOrderInput = Brand & {
	to: string;
	storeName: string;
	orderNumber: number;
	adminOrderUrl: string;
	customerName: string;
	customerEmail: string;
	items: OrderEmailItem[];
	/** Taken off by an offer (Phase 5), with the offer's code or name. */
	discountPaise?: number;
	discountLabel?: string | null;
	totalPaise: number;
	testMode: boolean;
};

const discountRows = (i: { discountPaise?: number; discountLabel?: string | null }) =>
	i.discountPaise
		? [
				{
					label: `Discount${i.discountLabel ? ` (${i.discountLabel})` : ''}`,
					value: `−${inr(i.discountPaise)}`
				}
			]
		: [];

export function newOrderMerchantEmail(i: NewOrderInput): Email {
	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.customerName} paid ${inr(i.totalPaise)} for order #${i.orderNumber}.`,
		heading: `New order #${i.orderNumber}`,
		footerReason: `You are receiving this because you manage ${i.storeName} on SymphoKart.`,
		body: [
			i.testMode
				? note('This order was paid in Razorpay <strong>test mode</strong>. No real money moved.')
				: '',
			paragraph(
				`${e(i.customerName)} has paid for an order at ${e(i.storeName)}. The payment went to your own Razorpay account.`
			),
			details([
				{ label: 'Customer', value: `${i.customerName} · ${i.customerEmail}` },
				...itemRows(i.items),
				...discountRows(i),
				{ label: 'Total', value: inr(i.totalPaise) }
			]),
			button(i.adminOrderUrl, 'Open the order'),
			linkFallback(i.adminOrderUrl)
		].join('\n')
	});
	const text = [
		i.testMode ? 'Test mode: no real money moved.\n' : '',
		`${i.customerName} (${i.customerEmail}) has paid for order #${i.orderNumber} at ${i.storeName}.`,
		'',
		...[...itemRows(i.items), ...discountRows(i)].map((r) => `${r.label}: ${r.value}`),
		`Total: ${inr(i.totalPaise)}`,
		'',
		'Open the order:',
		i.adminOrderUrl
	]
		.filter(Boolean)
		.join('\n');
	return {
		to: i.to,
		subject: `New order #${i.orderNumber} · ${inr(i.totalPaise)}${i.testMode ? ' (test)' : ''}`,
		html,
		text,
		tag: 'merchant_new_order'
	};
}

export type CustomerResetInput = {
	storeName: string;
	storeUrl: string;
	replyTo: string | null;
	to: string;
	name: string;
	resetUrl: string;
};

export function customerPasswordResetEmail(i: CustomerResetInput): Email {
	const html = emailLayout({
		homeUrl: i.storeUrl,
		storeName: i.storeName,
		preheader: `Choose a new password for your ${i.storeName} account. The link works for one hour.`,
		heading: 'Reset your password',
		footerReason: `You are receiving this because someone asked to reset the password for this email at ${i.storeName}. If it was not you, ignore this email: your password stays the same.`,
		body: [
			paragraph(`Hi ${e(firstNameOf(i.name))},`),
			paragraph(
				`Use the button below to choose a new password for your ${e(i.storeName)} account.`
			),
			button(i.resetUrl, 'Choose a new password'),
			note('This link works once and expires in <strong>1 hour</strong>.'),
			divider(),
			linkFallback(i.resetUrl)
		].join('\n')
	});
	const text = [
		`Hi ${firstNameOf(i.name)},`,
		'',
		`Choose a new password for your ${i.storeName} account:`,
		i.resetUrl,
		'',
		'This link works once and expires in 1 hour. If you did not ask for this, ignore this email.'
	].join('\n');
	return {
		to: i.to,
		subject: `Reset your ${i.storeName} password`,
		html,
		text,
		tag: 'customer_password_reset',
		fromName: `${i.storeName} via SymphoKart`,
		replyTo: i.replyTo ?? undefined
	};
}

// ---------------------------------------------------------------------------
// Order operations (Phase 3): shipped, delivered, cancelled, refunds, returns
// ---------------------------------------------------------------------------

export type OrderUpdateInput = {
	storeName: string;
	storeUrl: string;
	replyTo: string | null;
	to: string;
	customerName: string;
	orderNumber: number;
	orderUrl: string;
	/** Short subject, e.g. "has shipped": "Order #1001 has shipped · Store". */
	subjectPart: string;
	heading: string;
	preheader: string;
	/** Plain-text paragraphs (escaped here). */
	paragraphs: string[];
	details?: { label: string; value: string; mono?: boolean }[];
	/** Main button, e.g. the courier's tracking page. Defaults to the order page. */
	action?: { url: string; label: string };
	/** A note from the merchant, shown quoted (e.g. return instructions). */
	merchantNote?: string;
	tag: string;
};

/** One template for every order update, so they all read alike. */
export function orderUpdateEmail(i: OrderUpdateInput): Email {
	const first = firstNameOf(i.customerName);
	const action = i.action ?? { url: i.orderUrl, label: 'View your order' };
	const html = emailLayout({
		homeUrl: i.storeUrl,
		storeName: i.storeName,
		preheader: i.preheader,
		heading: i.heading,
		footerReason: `You are receiving this about order #${i.orderNumber} at ${i.storeName}. Reply to this email to contact the store.`,
		body: [
			paragraph(`Hi ${e(first)},`),
			...i.paragraphs.map((p) => paragraph(e(p))),
			i.merchantNote
				? note(
						`<strong>From ${e(i.storeName)}:</strong> ${e(i.merchantNote).replace(/\n/g, '<br>')}`
					)
				: '',
			i.details?.length ? details(i.details) : '',
			button(action.url, action.label),
			action.url !== i.orderUrl
				? paragraph(`<a href="${e(i.orderUrl)}" style="color:${C.inkSoft}">View your order</a>`, {
						small: true
					})
				: '',
			divider(),
			linkFallback(action.url)
		].join('\n')
	});
	const text = [
		`Hi ${first},`,
		'',
		...i.paragraphs.flatMap((p) => [p, '']),
		i.merchantNote ? `From ${i.storeName}: ${i.merchantNote}\n` : '',
		...(i.details ?? []).map((d) => `${d.label}: ${d.value}`),
		i.details?.length ? '' : '',
		`${action.label}:`,
		action.url,
		action.url !== i.orderUrl ? `\nYour order: ${i.orderUrl}` : '',
		'',
		`${i.storeName} · Powered by SymphoKart`
	]
		.filter((l, n, a) => l !== '' || a[n - 1] !== '')
		.join('\n');
	return {
		to: i.to,
		subject: `Order #${i.orderNumber} ${i.subjectPart} · ${i.storeName}`,
		html,
		text,
		tag: i.tag,
		fromName: `${i.storeName} via SymphoKart`,
		replyTo: i.replyTo ?? undefined
	};
}

export type ReturnRequestedInput = Brand & {
	to: string;
	storeName: string;
	orderNumber: number;
	returnLabel: string;
	kind: 'return' | 'exchange';
	customerName: string;
	reason: string;
	items: { name: string; quantity: number }[];
	adminReturnUrl: string;
};

export function returnRequestedMerchantEmail(i: ReturnRequestedInput): Email {
	const what = i.kind === 'exchange' ? 'an exchange' : 'a return';
	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.customerName} asked for ${what} on order #${i.orderNumber}.`,
		heading: `${i.kind === 'exchange' ? 'Exchange' : 'Return'} request ${i.returnLabel}`,
		footerReason: `You are receiving this because you manage ${i.storeName} on SymphoKart.`,
		body: [
			paragraph(
				`${e(i.customerName)} asked for ${what} on order #${i.orderNumber}. Approve it with instructions for sending the items back, or decline it with a reason.`
			),
			details([
				{ label: 'Reason', value: i.reason },
				...i.items.map((it) => ({ label: `${it.quantity} ×`, value: it.name }))
			]),
			button(i.adminReturnUrl, 'Review the request'),
			linkFallback(i.adminReturnUrl)
		].join('\n')
	});
	const text = [
		`${i.customerName} asked for ${what} on order #${i.orderNumber} at ${i.storeName}.`,
		`Reason: ${i.reason}`,
		...i.items.map((it) => `${it.quantity} × ${it.name}`),
		'',
		'Review the request:',
		i.adminReturnUrl
	].join('\n');
	return {
		to: i.to,
		subject: `${i.kind === 'exchange' ? 'Exchange' : 'Return'} request on order #${i.orderNumber}`,
		html,
		text,
		tag: 'merchant_return_request'
	};
}
