import type { Email } from './index';
import { escapeHtml } from './index';

/**
 * Email layout in the SymphoZen language: quiet, white card, one green button.
 * Inline styles only: email clients ignore stylesheets.
 */
function layout(title: string, bodyHtml: string): string {
	return `<!doctype html>
<html lang="en-IN"><body style="margin:0;background:#f6f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#121614">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 16px;font-size:18px;font-weight:600;letter-spacing:-0.02em">Sympho<span style="color:#2a6f3f">Kart</span></td></tr>
<tr><td style="background:#ffffff;border:1px solid #e6e8e5;border-radius:14px;padding:28px">
<h1 style="margin:0 0 12px;font-size:20px;font-weight:600;letter-spacing:-0.02em">${title}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:16px 4px;font-size:12px;color:#69716c">You are receiving this because the SymphoKart team set up a store for you. If this was not expected, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
	return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#2f7b45;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:10px">${escapeHtml(label)}</a>`;
}

export function merchantInviteEmail(input: {
	to: string;
	name: string;
	storeName: string;
	storeUrl: string;
	inviteUrl: string;
	expiresInDays: number;
}): Email {
	const firstName = input.name.split(/\s+/)[0] || input.name;
	const p = 'margin:0 0 16px;font-size:14px;line-height:1.6;color:#3b433e';

	return {
		to: input.to,
		subject: `Your SymphoKart store ${input.storeName} is ready to set up`,
		text: [
			`Hi ${firstName},`,
			``,
			`Your store ${input.storeName} has been created on SymphoKart at ${input.storeUrl}.`,
			``,
			`Choose a password to open your store admin:`,
			input.inviteUrl,
			``,
			`This link works once and expires in ${input.expiresInDays} days.`,
			``,
			`SymphoKart`
		].join('\n'),
		html: layout(
			`Your store is ready to set up`,
			`<p style="${p}">Hi ${escapeHtml(firstName)},</p>
<p style="${p}">Your store <strong>${escapeHtml(input.storeName)}</strong> has been created on SymphoKart at <a href="${escapeHtml(input.storeUrl)}" style="color:#2a6f3f">${escapeHtml(input.storeUrl.replace(/^https?:\/\//, ''))}</a>.</p>
<p style="${p}">Choose a password to open your store admin. From there you can add your business details, GST information and products.</p>
<p style="margin:24px 0">${button(input.inviteUrl, 'Set up my store')}</p>
<p style="margin:0;font-size:12.5px;color:#69716c">This link works once and expires in ${input.expiresInDays} days.</p>`
		)
	};
}
