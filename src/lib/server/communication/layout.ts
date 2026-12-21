/**
 * Email layout and building blocks in the SymphoZen language: a calm canvas,
 * one white card, hairline borders, one green button.
 *
 * Email clients are not browsers: everything is tables and inline styles,
 * there are no stylesheets or web fonts to rely on, and Outlook ignores
 * border-radius. These blocks are written for that. Use them for every email
 * so they all look like one product.
 */
import { escapeHtml as e } from './html';

/** Fixed light palette: email clients are unreliable with dark mode. */
export const C = {
	canvas: '#f6f7f5',
	surface: '#ffffff',
	surface2: '#f3f4f2',
	line: '#e6e8e5',
	ink: '#121614',
	inkSoft: '#3b433e',
	inkMute: '#69716c',
	brand: '#2f7b45',
	brandStrong: '#2a6f3f',
	brandSoft: '#e7f2e9',
	brandInk: '#163d22'
} as const;

const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif`;
const MONO = `ui-monospace,'SF Mono',Menlo,Consolas,monospace`;

/*
 * Deliverability (keep emails in the inbox, not Spam or Promotions):
 * - Text wordmark, no remote images: image-heavy layouts and images that fail
 *   to load push mail towards Promotions or Spam.
 * - No hidden padding characters, no tracking pixels, no link rewriting.
 * - One clear link per email, always with a plain-text part.
 * - Plain, factual subjects: no emoji, capitals or sales words.
 */

export type Brand = {
	/** Where the wordmark links to (the platform home page). */
	homeUrl: string;
};

export type LayoutInput = Brand & {
	/** Shown in the inbox list next to the subject. Never shown in the email itself. */
	preheader: string;
	heading: string;
	/** HTML built from the blocks below. */
	body: string;
	/** Why the recipient is getting this email. */
	footerReason: string;
	/** Emails to a store's customers show the store's name instead of the SymphoKart wordmark. */
	storeName?: string;
};

/** The whole document: canvas, logo, card, footer. */
export function emailLayout(i: LayoutInput): string {
	return `<!doctype html>
<html lang="en-IN" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${e(i.heading)}</title>
<style>
  @media (max-width:600px){ .card{padding:24px 20px !important} .h1{font-size:21px !important} }
  a{color:${C.brandStrong}}
</style>
</head>
<body style="margin:0;padding:0;background:${C.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${e(i.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.canvas}">
<tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
    <tr><td style="padding:0 4px 20px;font-family:${FONT};font-size:20px;font-weight:700;letter-spacing:-0.02em">
      <a href="${e(i.homeUrl)}" style="text-decoration:none;color:${C.ink}">${i.storeName ? e(i.storeName) : `Sympho<span style="color:${C.brand}">Kart</span>`}</a>
    </td></tr>
    <tr><td class="card" style="background:${C.surface};border:1px solid ${C.line};border-radius:14px;padding:32px;font-family:${FONT};color:${C.ink}">
      <h1 class="h1" style="margin:0 0 16px;font-size:23px;line-height:1.3;font-weight:600;letter-spacing:-0.02em;color:${C.ink}">${e(i.heading)}</h1>
      ${i.body}
    </td></tr>
    <tr><td style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${C.inkMute}">
      ${e(i.footerReason)}<br>
      <span style="color:${C.inkMute}">${i.storeName ? `${e(i.storeName)} · Powered by Sympho<span style="color:${C.brandStrong};font-weight:600">Kart</span>` : `Sympho<span style="color:${C.brandStrong};font-weight:600">Kart</span> · Online stores for Indian businesses`}</span>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

/** A paragraph. Pass already-escaped HTML (use `e()` for values). */
export function paragraph(html: string, opts: { muted?: boolean; small?: boolean } = {}): string {
	const size = opts.small ? '13px' : '15px';
	const color = opts.muted ? C.inkMute : C.inkSoft;
	return `<p style="margin:0 0 16px;font-size:${size};line-height:1.6;color:${color}">${html}</p>`;
}

/** The one green call-to-action button. Table-based so it works in Outlook. */
export function button(url: string, label: string): string {
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>
<td align="center" bgcolor="${C.brand}" style="border-radius:10px;background:${C.brand}">
<a href="${e(url)}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px">${e(label)}</a>
</td></tr></table>`;
}

/**
 * Two answers side by side: the green main one and a quiet outlined one,
 * e.g. Approve and Decline. Table-based so it works in Outlook.
 */
export function buttonPair(
	main: { url: string; label: string },
	other: { url: string; label: string }
): string {
	const link = (url: string, label: string, color: string) =>
		`<a href="${e(url)}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:${color};text-decoration:none;border-radius:10px">${e(label)}</a>`;
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>
<td align="center" bgcolor="${C.brand}" style="border-radius:10px;background:${C.brand}">${link(main.url, main.label, '#ffffff')}</td>
<td width="10" style="font-size:1px;line-height:1px">&nbsp;</td>
<td align="center" style="border-radius:10px;border:1px solid ${C.line}">${link(other.url, other.label, C.ink)}</td>
</tr></table>`;
}

/** A numbered list of steps, each with a title and one line of detail. */
export function steps(items: { title: string; detail: string }[]): string {
	const rows = items
		.map(
			(s, i) => `<tr>
<td width="36" valign="top" style="padding:0 0 14px">
  <div style="width:24px;height:24px;border-radius:12px;background:${C.brandSoft};color:${C.brandInk};font:600 12px/24px ${FONT};text-align:center">${i + 1}</div>
</td>
<td valign="top" style="padding:2px 0 14px;font-family:${FONT}">
  <div style="font-size:14px;font-weight:600;color:${C.ink}">${e(s.title)}</div>
  <div style="font-size:13px;line-height:1.5;color:${C.inkMute}">${e(s.detail)}</div>
</td></tr>`
		)
		.join('');
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px">${rows}</table>`;
}

/** A label/value list, e.g. store name and address. */
export function details(rows: { label: string; value: string; mono?: boolean }[]): string {
	const body = rows
		.map(
			(r) => `<tr>
<td style="padding:10px 14px;border-top:1px solid ${C.line};font-size:13px;color:${C.inkMute};white-space:nowrap">${e(r.label)}</td>
<td style="padding:10px 14px;border-top:1px solid ${C.line};font-size:13px;color:${C.ink};font-weight:600;${r.mono ? `font-family:${MONO};font-weight:500;` : ''}text-align:right">${e(r.value)}</td>
</tr>`
		)
		.join('')
		.replace(/border-top:1px solid [^;]+;/, ''); // no line above the first row
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${C.line};border-radius:10px;border-collapse:separate;font-family:${FONT}">${body}</table>`;
}

/** A quiet grey box for notes such as expiry times. */
export function note(html: string): string {
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr>
<td style="background:${C.surface2};border-radius:10px;padding:12px 14px;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.inkSoft}">${html}</td>
</tr></table>`;
}

/** "Button not working?" with the full link, for clients that block buttons. */
export function linkFallback(url: string): string {
	return `<p style="margin:0 0 4px;font-size:12px;line-height:1.5;color:${C.inkMute}">If the button does not work, paste this link into your browser:</p>
<p style="margin:0;font-family:${MONO};font-size:12px;line-height:1.5;word-break:break-all"><a href="${e(url)}" style="color:${C.brandStrong}">${e(url)}</a></p>`;
}

/** A hairline divider. */
export function divider(): string {
	return `<div style="height:1px;background:${C.line};margin:8px 0 20px;line-height:1px;font-size:1px">&nbsp;</div>`;
}
