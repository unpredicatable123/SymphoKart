/**
 * Transactional email through Resend (https://resend.com).
 *
 * - RESEND_API_KEY set: sent through Resend's HTTP API. One request per
 *   email, which suits serverless functions better than an SMTP connection.
 * - No key, local dev: saved to ./.mail as a page you can open in a browser
 *   (plus a .txt copy), so invite links work without a mail account.
 * - No key, production: refuses, loudly.
 *
 * The API key is never logged or sent anywhere but Resend.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { escapeHtml } from './html';

export { escapeHtml };

export type Email = {
	to: string;
	subject: string;
	/** Plain-text version, for clients that do not show HTML. */
	text: string;
	html: string;
	/** Short ASCII category for Resend analytics, e.g. "merchant_invite". */
	tag?: string;
	/** Stops a retried request from sending the same email twice. */
	idempotencyKey?: string;
	/** Display name instead of MAIL_FROM's, e.g. "Acme via SymphoKart". The address stays the verified one. */
	fromName?: string;
	/** Where replies go instead of MAIL_REPLY_TO, e.g. the store's support email. */
	replyTo?: string;
};

/** How an email left the app: really sent, or saved to the local dev mailbox. */
export type Delivery = 'sent' | 'saved';

const RESEND_URL = 'https://api.resend.com/emails';

// A real-looking sender with a reply address does better than "no-reply@".
function from(name?: string) {
	const sender = env.MAIL_FROM || 'SymphoKart <team@symphokart.com>';
	if (!name) return sender;
	const address = sender.match(/<([^>]+)>/)?.[1] ?? sender;
	// Display names cannot carry quotes, angle brackets or line breaks.
	const clean = name
		.replace(/["<>\r\n\\]/g, '')
		.trim()
		.slice(0, 80);
	return clean ? `"${clean}" <${address}>` : sender;
}

export async function sendEmail(email: Email): Promise<Delivery> {
	if (env.RESEND_API_KEY) {
		await sendWithResend(email, env.RESEND_API_KEY);
		return 'sent';
	}
	if (!dev) throw new Error('RESEND_API_KEY is not set: cannot send email in production');
	await saveToDevMailbox(email);
	return 'saved';
}

async function sendWithResend(email: Email, apiKey: string) {
	const headers: Record<string, string> = {
		Authorization: `Bearer ${apiKey}`,
		'Content-Type': 'application/json'
	};
	if (email.idempotencyKey) headers['Idempotency-Key'] = email.idempotencyKey;

	const res = await fetch(RESEND_URL, {
		method: 'POST',
		headers,
		signal: AbortSignal.timeout(10_000),
		body: JSON.stringify({
			from: from(email.fromName),
			to: [email.to],
			subject: email.subject,
			html: email.html,
			text: email.text,
			reply_to: email.replyTo || env.MAIL_REPLY_TO || undefined,
			// A unique id per email stops Gmail folding a re-sent invite into the
			// old thread, where the expired link would show first.
			headers: { 'X-Entity-Ref-ID': crypto.randomUUID() },
			tags: email.tag ? [{ name: 'category', value: email.tag }] : undefined
		})
	});

	if (!res.ok) {
		const body = (await res.json().catch(() => ({}))) as { message?: string; name?: string };
		throw new Error(
			`Resend rejected the email (${res.status} ${body.name ?? res.statusText}): ${body.message ?? 'no details'}`
		);
	}
}

async function saveToDevMailbox(email: Email) {
	const dir = path.resolve('.mail');
	await mkdir(dir, { recursive: true });
	const base = path.join(dir, new Date().toISOString().replace(/[:.]/g, '-'));

	// A thin bar above the email says it was not sent and who it was for.
	const bar = `<div style="font:13px/1.5 -apple-system,'Segoe UI',Roboto,sans-serif;background:#232926;color:#eef2ee;padding:10px 16px">
<strong>Dev mailbox: not sent.</strong> From ${escapeHtml(from())} · To <strong>${escapeHtml(email.to)}</strong> · ${escapeHtml(email.subject)}</div>`;
	const preview = email.html.replace(/<body([^>]*)>/i, (m) => `${m}${bar}`);

	await writeFile(`${base}.html`, preview);
	await writeFile(`${base}.txt`, `To: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n`);
	console.info(
		`[email] Dev mailbox (not sent): "${email.subject}" to ${email.to}. Open ${path.relative('.', base)}.html in a browser.`
	);
}
