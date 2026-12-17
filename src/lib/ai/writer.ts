/**
 * The AI writer (Phase 6): what can be asked for and what comes back. Pure
 * and browser-safe. The merchant reads and edits every draft before saving;
 * nothing the AI writes is published on its own.
 */
export const AI_DRAFTS_PER_MONTH = 100;

export const AI_TONES = ['simple', 'warm', 'premium'] as const;
export type AiTone = (typeof AI_TONES)[number];
export const AI_TONE_LABEL: Record<AiTone, string> = {
	simple: 'Simple and clear',
	warm: 'Warm and friendly',
	premium: 'Premium'
};

/** `product`: description and search text. `search`: only the search text, from the description. */
export const AI_KINDS = ['product', 'search'] as const;
export type AiKind = (typeof AI_KINDS)[number];

/** Search engines cut titles at about 60 characters and descriptions at about 160. */
export const SEO = { title: 60, titleMax: 70, description: 160, descriptionMax: 200 } as const;

export type AiRequest = {
	kind: AiKind;
	tone: AiTone;
	productId: string | null;
	name: string;
	description: string;
	category: string;
	tags: string;
	options: { name: string; values: string[] }[];
	/** Facts and wishes the merchant typed for this draft. */
	notes: string;
};

export type AiDraft = {
	/** Null when only the search text was asked for. */
	description: string | null;
	seoTitle: string;
	seoDescription: string;
	/** Facts a shopper would want that the writer did not have, e.g. "Weight". */
	missing: string[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Read the editor's request. Never trusts its shape or size. */
export function readAiRequest(body: unknown): { value?: AiRequest; error?: string } {
	const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
	const value: AiRequest = {
		kind: b.kind === 'search' ? 'search' : 'product',
		tone: (AI_TONES as readonly unknown[]).includes(b.tone) ? (b.tone as AiTone) : 'simple',
		productId: typeof b.productId === 'string' && UUID.test(b.productId) ? b.productId : null,
		name: text(b.name, 120),
		description: text(b.description, 5000),
		category: text(b.category, 80),
		tags: text(b.tags, 600),
		options: (Array.isArray(b.options) ? b.options : []).slice(0, 3).map((o) => {
			const r = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>;
			return {
				name: text(r.name, 30),
				values: (Array.isArray(r.values) ? r.values : []).slice(0, 50).map((v) => text(v, 30))
			};
		}),
		notes: text(b.notes, 600)
	};
	if (value.name.length < 2) return { error: 'Enter the product name first.' };
	if (value.kind === 'search' && !value.description)
		return { error: 'Write a description first. The search text is made from it.' };
	return { value };
}

/** Cut at a word, for the odd answer that runs past a limit. */
export function clip(s: string, max: number): string {
	const t = s.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	const cut = t.slice(0, max + 1);
	const space = cut.lastIndexOf(' ');
	return cut.slice(0, space > max * 0.6 ? space : max).replace(/[\s,;:–-]+$/, '');
}

/** The storefront shows descriptions as plain text, so stray markdown would be printed as is. */
function plain(s: string): string {
	return s
		.replace(/\r\n/g, '\n')
		.replace(/^#{1,6}[ \t]+/gm, '')
		.replace(/\*\*(.+?)\*\*/g, '$1')
		.replace(/^[ \t]*[*•][ \t]+/gm, '- ')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

/** Check the model's answer before it reaches the form. Null when it cannot be used. */
export function readAiDraft(kind: AiKind, json: string): AiDraft | null {
	let raw: unknown;
	try {
		raw = JSON.parse(json);
	} catch {
		return null;
	}
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as Record<string, unknown>;
	const str = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : '');
	// The writer gives the opening and the facts apart, so each fact always gets its own line.
	const points = (Array.isArray(r.points) ? r.points : [])
		.filter((p): p is string => typeof p === 'string')
		.map((p) =>
			p
				.replace(/\s+/g, ' ')
				.replace(/^ ?[-*•] /, '')
				.trim()
		)
		.filter(Boolean)
		.slice(0, 12);
	const description =
		kind === 'product'
			? plain([str('intro'), points.map((p) => `- ${p}`).join('\n')].join('\n\n')).slice(0, 5000)
			: null;
	const seoTitle = clip(str('seoTitle'), SEO.titleMax);
	const seoDescription = clip(str('seoDescription'), SEO.descriptionMax);
	if (description === '' || !seoTitle || !seoDescription) return null;
	const missing = (Array.isArray(r.missing) ? r.missing : [])
		.filter((m): m is string => typeof m === 'string' && !!m.trim())
		.map((m) => clip(m, 60))
		.slice(0, 5);
	return { description, seoTitle, seoDescription, missing };
}
