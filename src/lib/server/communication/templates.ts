/**
 * The emails SymphoKart sends. Each returns subject, HTML and plain text.
 * Built from the blocks in ./layout so they all look like one product.
 * Add new emails here (order confirmation, GST invoice…) as phases land.
 */
import type { Email } from './email';
import { escapeHtml as e } from './html';
import { formatDate, formatINR } from '$lib/format';
import { percentText } from '$lib/plans';
import {
	C,
	button,
	buttonPair,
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
	/**
	 * Set on the first invite, sent when the payment is confirmed: the same
	 * email then carries the subscription invoice.
	 */
	invoice?: InvoiceSummary;
};

/** What an email shows of a subscription invoice. */
export type InvoiceSummary = {
	number: string;
	issuedOn: string;
	planName: string;
	period: string;
	/** Price before the discount, and the discount; taxable = price - discount. */
	discountPaise: number;
	taxablePaise: number;
	gstRateBp: number;
	cgstPaise: number;
	sgstPaise: number;
	igstPaise: number;
	totalPaise: number;
	paymentReference: string;
	upiTransactionId: string | null;
	/** Page with the full invoice, to view, print or save as PDF. */
	invoiceUrl: string;
};

function invoiceRows(i: InvoiceSummary) {
	const tax = i.igstPaise
		? [{ label: `IGST (${percentText(i.gstRateBp)}%)`, value: formatINR(i.igstPaise) }]
		: [
				{ label: `CGST (${percentText(i.gstRateBp / 2)}%)`, value: formatINR(i.cgstPaise) },
				{ label: `SGST (${percentText(i.gstRateBp / 2)}%)`, value: formatINR(i.sgstPaise) }
			];
	const discount = i.discountPaise
		? [
				{ label: 'Price', value: formatINR(i.taxablePaise + i.discountPaise) },
				{ label: 'Discount', value: `- ${formatINR(i.discountPaise)}` }
			]
		: [];
	return [
		{ label: 'Invoice no.', value: i.number, mono: true },
		{ label: 'Date', value: i.issuedOn },
		{ label: 'Plan', value: i.planName },
		{ label: 'Period', value: i.period },
		...discount,
		{ label: 'Taxable value', value: formatINR(i.taxablePaise) },
		...tax,
		{ label: 'Total paid', value: formatINR(i.totalPaise) },
		{
			label: 'Paid by',
			value: i.upiTransactionId
				? `UPI, transaction ${i.upiTransactionId}`
				: `UPI, reference ${i.paymentReference}`
		}
	];
}

const invoiceRowsText = (i: InvoiceSummary) =>
	invoiceRows(i).map((r) => `${(r.label + ':').padEnd(16)}${r.value}`);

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

	const inv = i.invoice;
	const invoiceHtml = inv
		? [
				divider(),
				paragraph(`<strong style="color:#121614">Your invoice</strong>`),
				details(invoiceRows(inv)),
				paragraph(
					`<a href="${e(inv.invoiceUrl)}" style="color:${C.brand};font-weight:600">View or download invoice ${e(inv.number)}</a>`,
					{ small: true }
				)
			]
		: [];

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: inv
			? `Payment received. ${i.storeName} is ready: choose a password to open your store admin. Invoice ${inv.number} inside.`
			: `${i.storeName} is ready on SymphoKart. Choose a password to open your store admin.`,
		heading: inv ? 'Payment received: your store is ready' : 'Your store is ready to set up',
		footerReason:
			'You are receiving this because the SymphoKart team created a store for you. If this was not expected, you can ignore this email: nothing happens until the link is used.',
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				inv
					? `Thank you for your payment. Your online store <strong style="color:#121614">${e(i.storeName)}</strong> is ready. Choose a password to open your store admin and start setting it up. Your invoice is further down.`
					: `Welcome to SymphoKart. Your online store <strong style="color:#121614">${e(i.storeName)}</strong> has been created. Choose a password to open your store admin and start setting it up.`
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
			...invoiceHtml,
			divider(),
			linkFallback(i.inviteUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		inv
			? `Thank you for your payment. Your online store ${i.storeName} is ready. Your invoice is at the end of this email.`
			: `Welcome to SymphoKart. Your online store ${i.storeName} has been created.`,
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
		...(inv
			? ['Your invoice:', ...invoiceRowsText(inv), 'View or download it:', inv.invoiceUrl, '']
			: ['If this was not expected, you can ignore this email.']),
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: inv
			? `Payment received: ${i.storeName} is ready to set up (invoice ${inv.number})`
			: `${i.storeName} is ready to set up on SymphoKart`,
		html,
		text,
		tag: inv ? 'merchant_invite_with_invoice' : 'merchant_invite'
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
// Subscription payment request: sent when Sympho Admin onboards a merchant
// ---------------------------------------------------------------------------

export type PaymentRequestInput = Brand & {
	to: string;
	name: string;
	storeName: string;
	planLabel: string;
	/** Taxable value, after any discount. */
	pricePaise: number;
	discountPaise?: number;
	gstPaise: number;
	gstRatePercent: number;
	totalPaise: number;
	upiId: string;
	payeeName: string;
	reference: string;
	/** Page with the QR and a "Pay with a UPI app" button. */
	payUrl: string;
	/** PNG of the UPI QR code. */
	qrUrl: string;
};

/**
 * The one email that carries a remote image: the QR has to be scannable.
 * If the image is blocked, the payment page and the typed-out UPI ID and
 * reference still work.
 */
export function paymentRequestEmail(i: PaymentRequestInput): Email {
	const firstName = firstNameOf(i.name);
	const total = formatINR(i.totalPaise);

	const qr = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px"><tr><td align="center">
<img src="${e(i.qrUrl)}" width="220" height="220" alt="UPI QR code to pay ${e(total)} to ${e(i.payeeName)}" style="display:block;width:220px;height:220px;border:1px solid ${C.line};border-radius:12px;padding:10px;background:#ffffff">
<p style="margin:10px 0 0;font-size:13px;color:${C.inkMute}">Scan with GPay, PhonePe, Paytm or any UPI app</p>
</td></tr></table>`;

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `Pay ${total} to start your SymphoKart subscription for ${i.storeName}.`,
		heading: 'Complete your subscription payment',
		footerReason:
			'You are receiving this because the SymphoKart team is setting up a store for you. If this was not expected, ignore this email and do not pay.',
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`Your SymphoKart store <strong style="color:${C.ink}">${e(i.storeName)}</strong> is reserved. Pay the subscription below and we will email you a link to set up your store.`
			),
			details([
				{ label: 'Plan', value: i.planLabel },
				...(i.discountPaise
					? [
							{ label: 'Price', value: formatINR(i.pricePaise + i.discountPaise) },
							{ label: 'Discount', value: `− ${formatINR(i.discountPaise)}` },
							{ label: 'Price after discount', value: formatINR(i.pricePaise) }
						]
					: [{ label: 'Price', value: formatINR(i.pricePaise) }]),
				{ label: `GST (${i.gstRatePercent}%)`, value: formatINR(i.gstPaise) },
				{ label: 'Total to pay', value: total }
			]),
			qr,
			button(i.payUrl, 'Open payment page'),
			details([
				{ label: 'UPI ID', value: i.upiId, mono: true },
				{ label: 'Pay to', value: i.payeeName },
				{ label: 'Reference', value: i.reference, mono: true }
			]),
			note(
				`Pay exactly <strong>${e(total)}</strong> and keep the reference <strong>${e(i.reference)}</strong> in the payment note, so we can match your payment. Your subscription starts the day we confirm it, and the setup link follows by email.`
			),
			divider(),
			linkFallback(i.payUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		`Your SymphoKart store ${i.storeName} is reserved. Pay the subscription below and we will email you a link to set up your store.`,
		'',
		`Plan:          ${i.planLabel}`,
		...(i.discountPaise
			? [
					`Price:         ${formatINR(i.pricePaise + i.discountPaise)}`,
					`Discount:      − ${formatINR(i.discountPaise)}`,
					`After discount: ${formatINR(i.pricePaise)}`
				]
			: [`Price:         ${formatINR(i.pricePaise)}`]),
		`GST (${i.gstRatePercent}%):     ${formatINR(i.gstPaise)}`,
		`Total to pay:  ${total}`,
		'',
		`UPI ID:        ${i.upiId}`,
		`Pay to:        ${i.payeeName}`,
		`Reference:     ${i.reference}`,
		'',
		'Scan the QR code on the payment page:',
		i.payUrl,
		'',
		`Pay exactly ${total} and keep the reference ${i.reference} in the payment note.`,
		'Your subscription starts the day we confirm the payment, and the setup link follows by email.',
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: `Complete your SymphoKart subscription for ${i.storeName}`,
		html,
		text,
		tag: 'subscription_payment_request'
	};
}

// ---------------------------------------------------------------------------
// Subscription invoice: sent when the team confirms a merchant's payment
// ---------------------------------------------------------------------------

export type SubscriptionInvoiceInput = Brand &
	InvoiceSummary & {
		to: string;
		name: string;
		storeName: string;
	};

export function subscriptionInvoiceEmail(i: SubscriptionInvoiceInput): Email {
	const firstName = firstNameOf(i.name);

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `Invoice ${i.number} for ${formatINR(i.totalPaise)}: your SymphoKart subscription for ${i.storeName}.`,
		heading: `Invoice ${i.number}`,
		footerReason:
			'You are receiving this because you paid for a SymphoKart subscription. Keep it for your GST records.',
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`Here is your invoice for the SymphoKart subscription of <strong style="color:${C.ink}">${e(i.storeName)}</strong>.`
			),
			details(invoiceRows(i)),
			button(i.invoiceUrl, 'View or download invoice'),
			note(
				'If your business is registered for GST, add your GSTIN in your store’s Settings → Business details before your next payment, so it appears on your invoices and you can claim input tax credit.'
			),
			divider(),
			linkFallback(i.invoiceUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		`Here is your invoice for the SymphoKart subscription of ${i.storeName}.`,
		'',
		...invoiceRowsText(i),
		'',
		'View or download the invoice:',
		i.invoiceUrl,
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: `Your SymphoKart invoice ${i.number} for ${i.storeName}`,
		html,
		text,
		tag: 'subscription_invoice'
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

// ---------------------------------------------------------------------------
// Support access (core rule 5): sent to the store owner when the SymphoKart
// team asks to look inside their store
// ---------------------------------------------------------------------------

export type SupportRequestInput = Brand & {
	to: string;
	ownerName: string;
	storeName: string;
	requestedBy: string;
	reason: string;
	/** e.g. "4 hours" */
	duration: string;
	/** The owner's Support access page in their admin. */
	reviewUrl: string;
	/**
	 * Signed links to answer from the email itself, without signing in. Each
	 * opens a one-tap confirm page (mail scanners open links, so a link alone
	 * never approves). Left out when no signing key is set.
	 */
	answerUrls?: { approve: string; decline: string };
};

export function supportRequestEmail(i: SupportRequestInput): Email {
	const firstName = firstNameOf(i.ownerName);

	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.requestedBy} from SymphoKart asks to view ${i.storeName} read-only for ${i.duration}.`,
		heading: 'SymphoKart support asks to view your store',
		footerReason: `You are receiving this because you own ${i.storeName} on SymphoKart. Nobody from SymphoKart can see inside your store unless you approve.`,
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`${e(i.requestedBy)} from the SymphoKart team would like to look inside <strong style="color:${C.ink}">${e(i.storeName)}</strong> to help with the issue below.`
			),
			details([
				{ label: 'Who', value: `${i.requestedBy}, SymphoKart` },
				{ label: 'Why', value: i.reason },
				{ label: 'For', value: `${i.duration} after you approve` },
				{ label: 'Access', value: 'Read-only. Never your payment keys, staff or domain' }
			]),
			i.answerUrls
				? buttonPair(
						{ url: i.answerUrls.approve, label: 'Approve access' },
						{ url: i.answerUrls.decline, label: 'Decline' }
					)
				: button(i.reviewUrl, 'Review the request'),
			note(
				i.answerUrls
					? `No need to sign in: tap a button and confirm. You can end access early at any time, and every page they open is recorded in your admin. <a href="${e(i.reviewUrl)}" style="color:${C.brandStrong}">See the request in your admin</a>.`
					: 'You can approve or decline, and end access early at any time. Every page they open is recorded, and you can see the list in your admin.'
			),
			divider(),
			linkFallback(i.answerUrls?.approve ?? i.reviewUrl)
		].join('\n')
	});

	const text = [
		`Hi ${firstName},`,
		'',
		`${i.requestedBy} from the SymphoKart team would like to look inside ${i.storeName}.`,
		'',
		`Who:    ${i.requestedBy}, SymphoKart`,
		`Why:    ${i.reason}`,
		`For:    ${i.duration} after you approve`,
		'Access: Read-only. Never your payment keys, staff or domain',
		'',
		...(i.answerUrls
			? ['Approve access:', i.answerUrls.approve, '', 'Decline:', i.answerUrls.decline]
			: ['Approve or decline here:', i.reviewUrl]),
		'',
		'You can end access early at any time, and every page they open is recorded.',
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');

	return {
		to: i.to,
		subject: `Support access request for ${i.storeName}`,
		html,
		text,
		tag: 'support_access_request'
	};
}

export type SupportExtendedInput = Brand & {
	to: string;
	ownerName: string;
	storeName: string;
	extendedBy: string;
	/** e.g. "4 hours" */
	added: string;
	/** Already formatted in India time. */
	until: string;
	ref: string;
	subject: string;
	/** The ticket in the owner's admin, where access can be ended. */
	ticketUrl: string;
};

/** The team added time to access the owner already approved: they are told, and can end it. */
export function supportExtendedEmail(i: SupportExtendedInput): Email {
	const firstName = firstNameOf(i.ownerName);
	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `SymphoKart's access to ${i.storeName} now lasts until ${i.until}.`,
		heading: 'Support access extended',
		footerReason: `You are receiving this because you own ${i.storeName} on SymphoKart and approved support access.`,
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`${e(i.extendedBy)} from SymphoKart needs more time to finish working on your ticket <strong style="color:${C.ink}">${e(i.subject)}</strong>, so the access you approved has been extended.`
			),
			details([
				{ label: 'Ticket', value: i.ref },
				{ label: 'Added', value: i.added },
				{ label: 'Open until', value: i.until },
				{ label: 'Access', value: 'Read-only, as before. Never your payment keys, staff or domain' }
			]),
			button(i.ticketUrl, 'Open ticket'),
			note(
				'You can end access at any time from the ticket. Every page they open is recorded in your admin.'
			)
		].join('\n')
	});
	const text = [
		`Hi ${firstName},`,
		'',
		`${i.extendedBy} from SymphoKart needs more time to finish working on your ticket "${i.subject}" (${i.ref}), so the access you approved has been extended.`,
		'',
		`Added:      ${i.added}`,
		`Open until: ${i.until}`,
		'Access:     Read-only, as before. Never your payment keys, staff or domain',
		'',
		'Open the ticket (you can end access there at any time):',
		i.ticketUrl,
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');
	return {
		to: i.to,
		subject: `[${i.ref}] Support access extended until ${i.until}`,
		html,
		text,
		tag: 'support_access_extended'
	};
}

// ---------------------------------------------------------------------------
// Support tickets: an alert to the SymphoKart team (PLATFORM_ALERT_EMAIL) when
// a merchant writes, and the team's reply to the merchant
// ---------------------------------------------------------------------------

/** A message as paragraphs, keeping the writer's line breaks. */
function messageHtml(body: string): string {
	return body
		.split(/\n{2,}/)
		.map((p) => paragraph(e(p).replace(/\n/g, '<br>')))
		.join('\n');
}

export type TicketAlertInput = Brand & {
	to: string;
	kind: 'new' | 'reply';
	ref: string;
	subject: string;
	storeName: string;
	from: string;
	body: string;
	ticketUrl: string;
};

export function ticketAlertEmail(i: TicketAlertInput): Email {
	const what = i.kind === 'new' ? 'New ticket' : 'New reply';
	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.storeName}: ${i.subject}`,
		heading: `${what} ${i.ref} from ${i.storeName}`,
		footerReason:
			'You are receiving this because this address is set as PLATFORM_ALERT_EMAIL for SymphoKart.',
		body: [
			details([
				{ label: 'Ticket', value: `${i.ref}: ${i.subject}` },
				{ label: 'Store', value: i.storeName },
				{ label: 'From', value: i.from }
			]),
			messageHtml(i.body),
			button(i.ticketUrl, 'Open the ticket')
		].join('\n')
	});
	const text = [
		`${what} ${i.ref} from ${i.storeName}`,
		'',
		`Ticket: ${i.ref}: ${i.subject}`,
		`From:   ${i.from}`,
		'',
		i.body,
		'',
		i.ticketUrl
	].join('\n');
	return {
		to: i.to,
		subject: `[${i.ref}] ${i.subject} (${i.storeName})`,
		html,
		text,
		tag: 'ticket_alert'
	};
}

export type SignupAlertInput = Brand & {
	to: string;
	storeName: string;
	address: string;
	ownerName: string;
	ownerEmail: string;
	ownerPhone: string;
	planLabel: string;
	totalPaise: number;
	reference: string;
	storePageUrl: string;
};

/** To PLATFORM_ALERT_EMAIL: a merchant signed up on symphokart.com. */
export function signupAlertEmail(i: SignupAlertInput): Email {
	const rows = [
		{ label: 'Store', value: `${i.storeName} (${i.address})` },
		{ label: 'Owner', value: i.ownerName },
		{ label: 'Email', value: i.ownerEmail },
		{ label: 'Mobile', value: i.ownerPhone },
		{ label: 'Plan', value: `${i.planLabel}, ${formatINR(i.totalPaise)} with GST` },
		{ label: 'Reference', value: i.reference }
	];
	const next =
		'They have the UPI payment request. When the money arrives, mark the store as paid and their invite goes out.';
	return {
		to: i.to,
		subject: `New signup: ${i.storeName}`,
		html: emailLayout({
			homeUrl: i.homeUrl,
			preheader: `${i.ownerName} signed up on the website`,
			heading: `${i.storeName} signed up`,
			footerReason:
				'You are receiving this because this address is set as PLATFORM_ALERT_EMAIL for SymphoKart.',
			body: [details(rows), paragraph(next), button(i.storePageUrl, 'Open the store')].join('\n')
		}),
		text: [
			`${i.storeName} signed up`,
			'',
			...rows.map((r) => `${r.label}: ${r.value}`),
			'',
			next,
			'',
			i.storePageUrl
		].join('\n'),
		tag: 'signup_alert'
	};
}

export type TicketReplyInput = Brand & {
	to: string;
	name: string;
	ref: string;
	subject: string;
	storeName: string;
	repliedBy: string;
	body: string;
	ticketUrl: string;
};

export function ticketReplyEmail(i: TicketReplyInput): Email {
	const firstName = firstNameOf(i.name);
	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.repliedBy} from SymphoKart replied to ${i.ref}.`,
		heading: `Reply to your ticket ${i.ref}`,
		footerReason: `You are receiving this because you raised a support ticket for ${i.storeName} on SymphoKart.`,
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`${e(i.repliedBy)} from SymphoKart replied to <strong style="color:${C.ink}">${e(i.subject)}</strong>:`
			),
			messageHtml(i.body),
			button(i.ticketUrl, 'View and reply'),
			note(
				'Reply from Help in your store admin. Replies to this email are not added to the ticket.'
			)
		].join('\n')
	});
	const text = [
		`Hi ${firstName},`,
		'',
		`${i.repliedBy} from SymphoKart replied to "${i.subject}" (${i.ref}):`,
		'',
		i.body,
		'',
		'View and reply:',
		i.ticketUrl,
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');
	return {
		to: i.to,
		subject: `[${i.ref}] ${i.subject}`,
		html,
		text,
		tag: 'ticket_reply'
	};
}

// ---------------------------------------------------------------------------
// Ticket resolved by the SymphoKart team
// ---------------------------------------------------------------------------

export type TicketResolvedInput = Brand & {
	to: string;
	name: string;
	ref: string;
	subject: string;
	storeName: string;
	resolvedBy: string;
	/** The problem as the merchant described it when raising the ticket. */
	problem: string;
	/** What was fixed, as the team wrote it. */
	note: string;
	/** Support access on the ticket ended with it. */
	accessEnded: boolean;
	ticketUrl: string;
};

export function ticketResolvedEmail(i: TicketResolvedInput): Email {
	const firstName = firstNameOf(i.name);
	const html = emailLayout({
		homeUrl: i.homeUrl,
		preheader: `${i.ref} is resolved: ${i.subject}`,
		heading: `${i.ref} is resolved`,
		footerReason: `You are receiving this because of a support ticket for ${i.storeName} on SymphoKart.`,
		body: [
			paragraph(`Hi ${e(firstName)},`),
			paragraph(
				`${e(i.resolvedBy)} from SymphoKart has resolved your ticket <strong style="color:${C.ink}">${e(i.subject)}</strong>.`
			),
			...(i.problem
				? [
						paragraph(`<strong style="color:${C.ink}">Your problem:</strong>`),
						messageHtml(i.problem)
					]
				: []),
			paragraph(`<strong style="color:${C.ink}">What we did:</strong>`),
			messageHtml(i.note),
			...(i.accessEnded ? [paragraph('SymphoKart’s access to your store has ended.')] : []),
			button(i.ticketUrl, 'Open ticket'),
			note(
				'Still not working? Open the ticket and choose Reopen, or reply, and it goes back to our team.'
			)
		].join('\n')
	});
	const text = [
		`Hi ${firstName},`,
		'',
		`${i.resolvedBy} from SymphoKart has resolved your ticket "${i.subject}" (${i.ref}).`,
		'',
		...(i.problem ? ['Your problem:', i.problem, ''] : []),
		'What we did:',
		i.note,
		'',
		...(i.accessEnded ? ['SymphoKart’s access to your store has ended.', ''] : []),
		'Open the ticket:',
		i.ticketUrl,
		'',
		'Still not working? Open the ticket and choose Reopen, or reply, and it goes back to our team.',
		'',
		'SymphoKart · Online stores for Indian businesses'
	].join('\n');
	return {
		to: i.to,
		subject: `[${i.ref}] Resolved: ${i.subject}`,
		html,
		text,
		tag: 'ticket_resolved'
	};
}

// ---------------------------------------------------------------------------
// Referral reward (Phase 5): a coupon earned when a friend's order arrives
// ---------------------------------------------------------------------------

export type ReferralRewardInput = {
	storeName: string;
	storeUrl: string;
	replyTo: string | null;
	to: string;
	customerName: string;
	friendName: string;
	/** Already formatted, e.g. "₹100". */
	amount: string;
	minimum: string;
	code: string;
	endsAt: Date;
	accountUrl: string;
};

export function referralRewardEmail(i: ReferralRewardInput): Email {
	const first = firstNameOf(i.customerName);
	const until = formatDate(i.endsAt);
	const intro = `${i.friendName}'s order from ${i.storeName} has been delivered. Thank you for inviting them: here is your ${i.amount} coupon.`;
	const rows = [
		{ label: 'Coupon code', value: i.code, mono: true },
		{ label: 'Worth', value: `${i.amount} off` },
		{ label: 'Smallest order', value: i.minimum },
		{ label: 'Use it by', value: until }
	];
	const how = 'Enter the code in your cart or at checkout, with this email address.';
	const html = emailLayout({
		homeUrl: i.storeUrl,
		storeName: i.storeName,
		preheader: `Your coupon ${i.code} is worth ${i.amount}, until ${until}.`,
		heading: `You earned ${i.amount} off`,
		footerReason: `You are receiving this because a friend ordered from ${i.storeName} with your invite code. Reply to this email to contact the store.`,
		body: [
			paragraph(`Hi ${e(first)},`),
			paragraph(e(intro)),
			details(rows),
			paragraph(e(how)),
			button(i.accountUrl, 'See your coupons'),
			divider(),
			linkFallback(i.accountUrl)
		].join('\n')
	});
	const text = [
		`Hi ${first},`,
		'',
		intro,
		'',
		...rows.map((r) => `${r.label}: ${r.value}`),
		'',
		how,
		'',
		'See your coupons:',
		i.accountUrl,
		'',
		`${i.storeName} · Powered by SymphoKart`
	].join('\n');
	return {
		to: i.to,
		subject: `Your ${i.amount} coupon from ${i.storeName}`,
		html,
		text,
		tag: 'referral_reward',
		fromName: `${i.storeName} via SymphoKart`,
		replyTo: i.replyTo ?? undefined
	};
}
