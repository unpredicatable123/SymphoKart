/**
 * Support tickets: merchants ask the SymphoKart team for help. Pure rules,
 * shared by the merchant admin, Sympho Admin and the server.
 */

export const TICKET_CATEGORIES = [
	'orders',
	'payments',
	'products',
	'storefront',
	'billing',
	'account',
	'other'
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<TicketCategory, string> = {
	orders: 'Orders and shipping',
	payments: 'Payments and Razorpay',
	products: 'Products and stock',
	storefront: 'Storefront and domain',
	billing: 'SymphoKart subscription',
	account: 'Login and staff',
	other: 'Something else'
};

export const TICKET_STATUSES = ['open', 'answered', 'resolved'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** Sympho Admin wording: who has to act next. */
export const STATUS_LABEL_TEAM: Record<TicketStatus, string> = {
	open: 'Needs reply',
	answered: 'Waiting on merchant',
	resolved: 'Resolved'
};

/** Merchant wording. */
export const STATUS_LABEL_MERCHANT: Record<TicketStatus, string> = {
	open: 'Waiting for SymphoKart',
	answered: 'SymphoKart replied',
	resolved: 'Resolved'
};

export const STATUS_TONE: Record<TicketStatus, 'warning' | 'info' | 'neutral'> = {
	open: 'warning',
	answered: 'info',
	resolved: 'neutral'
};

export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
	low: 'Low',
	normal: 'Normal',
	high: 'High',
	urgent: 'Urgent'
};

export const PRIORITY_TONE: Record<TicketPriority, 'neutral' | 'info' | 'warning' | 'danger'> = {
	low: 'neutral',
	normal: 'info',
	high: 'warning',
	urgent: 'danger'
};

export const ticketRef = (n: number) => `T-${n}`;

export const SUBJECT_MIN = 5;
export const SUBJECT_MAX = 120;
export const MESSAGE_MAX = 5000;

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
	typeof v === 'string' && (list as readonly string[]).includes(v);

export const isTicketStatus = (v: unknown): v is TicketStatus => isOneOf(TICKET_STATUSES, v);
export const isTicketPriority = (v: unknown): v is TicketPriority => isOneOf(TICKET_PRIORITIES, v);
export const isTicketCategory = (v: unknown): v is TicketCategory => isOneOf(TICKET_CATEGORIES, v);

/** Keep line breaks (people write steps), drop trailing spaces and runs of blank lines. */
export function cleanMessage(raw: unknown): string {
	return String(raw ?? '')
		.replace(/\r\n?/g, '\n')
		.replace(/[ \t]+\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

export function parseReply(
	form: FormData
): { ok: true; body: string } | { ok: false; error: string; body: string } {
	const body = cleanMessage(form.get('body'));
	if (!body) return { ok: false, error: 'Write a message first.', body };
	if (body.length > MESSAGE_MAX)
		return { ok: false, error: `Keep it under ${MESSAGE_MAX} characters.`, body };
	return { ok: true, body };
}

export function parseNewTicket(
	form: FormData
):
	| { ok: true; value: { subject: string; category: TicketCategory; body: string } }
	| { ok: false; errors: Record<string, string>; values: Record<string, string> } {
	const subject = String(form.get('subject') ?? '')
		.replace(/\s+/g, ' ')
		.trim();
	const category = String(form.get('category') ?? '');
	const body = cleanMessage(form.get('body'));
	const errors: Record<string, string> = {};

	if (subject.length < SUBJECT_MIN) errors.subject = 'Give the problem a short title.';
	else if (subject.length > SUBJECT_MAX)
		errors.subject = `Keep the title under ${SUBJECT_MAX} characters.`;
	if (!isTicketCategory(category)) errors.category = 'Choose what this is about.';
	if (body.length < 10)
		errors.body = 'Describe the problem: what you did, what happened and any order number.';
	else if (body.length > MESSAGE_MAX) errors.body = `Keep it under ${MESSAGE_MAX} characters.`;

	if (Object.keys(errors).length) return { ok: false, errors, values: { subject, category, body } };
	return { ok: true, value: { subject, category: category as TicketCategory, body } };
}
