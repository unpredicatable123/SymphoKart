/**
 * Transactional email. One function, one transport:
 * - SMTP_URL set: sent over SMTP (any provider: SES, Postmark, Resend, Zoho…)
 * - SMTP_URL empty, local dev: written as an .eml file to ./.mail, so links
 *   can be opened without a mail account. Nothing secret goes to the console.
 * - SMTP_URL empty, production: refuses, loudly.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';

export type Email = {
	to: string;
	subject: string;
	text: string;
	html: string;
};

let transport: Transporter | undefined;

function from() {
	return env.MAIL_FROM || 'SymphoKart <no-reply@symphokart.com>';
}

export async function sendEmail(email: Email): Promise<void> {
	if (env.SMTP_URL) {
		transport ??= nodemailer.createTransport(env.SMTP_URL);
		await transport.sendMail({ from: from(), ...email });
		return;
	}

	if (!dev) throw new Error('SMTP_URL is not set: cannot send email in production');

	const raw = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
	const info = await raw.sendMail({ from: from(), ...email });
	const dir = path.resolve('.mail');
	await mkdir(dir, { recursive: true });
	const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.eml`);
	await writeFile(file, info.message as Buffer);
	console.info(`[email] Dev mailbox: "${email.subject}" written to ${path.relative('.', file)}`);
}

/** Minimal escaping for values placed into email HTML. */
export function escapeHtml(s: string): string {
	return s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}
