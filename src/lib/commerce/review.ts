/**
 * Review rules shared by the browser and the server (Phase 5). Pure: no
 * database, so the same checks run in the form and in the action.
 */

export const REVIEW_LIMITS = { title: 100, body: 2000, reply: 1000, reason: 200 } as const;

export type ReviewInput = { rating: number; title: string; body: string };

const clean = (v: FormDataEntryValue | null, max: number) =>
	String(v ?? '')
		.replace(/\r\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim()
		.slice(0, max);

export function readReviewForm(form: FormData) {
	const rating = Number(form.get('rating'));
	const value: ReviewInput = {
		rating,
		title: clean(form.get('title'), REVIEW_LIMITS.title).replace(/\s+/g, ' '),
		body: clean(form.get('body'), REVIEW_LIMITS.body)
	};
	const errors: string[] = [];
	if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.push('Choose 1 to 5 stars.');
	return { value, errors, ok: errors.length === 0 };
}

export function readReplyForm(form: FormData) {
	return clean(form.get('reply'), REVIEW_LIMITS.reply);
}

export function readHideReason(form: FormData) {
	return clean(form.get('reason'), REVIEW_LIMITS.reason).replace(/\s+/g, ' ');
}

/** "asha rao" → "Asha R.", shown with the review so a buyer's full name stays private. */
export function reviewerName(name: string) {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (!parts.length) return 'Verified buyer';
	const cap = (w: string) => w.charAt(0).toLocaleUpperCase('en-IN') + w.slice(1);
	const first = cap(parts[0]!.slice(0, 30));
	const last = parts.length > 1 ? ` ${parts.at(-1)!.charAt(0).toLocaleUpperCase('en-IN')}.` : '';
	return first + last;
}

export type RatingSummary = {
	average: number;
	count: number;
	/** How many reviews gave 1, 2, 3, 4 and 5 stars (index 0 is one star). */
	stars: [number, number, number, number, number];
};

export function summarise(counts: { rating: number; n: number }[]): RatingSummary {
	const stars: RatingSummary['stars'] = [0, 0, 0, 0, 0];
	for (const c of counts)
		if (c.rating >= 1 && c.rating <= 5) stars[c.rating - 1] = (stars[c.rating - 1] ?? 0) + c.n;
	const count = stars.reduce((a, b) => a + b, 0);
	const total = stars.reduce((a, n, i) => a + n * (i + 1), 0);
	return { average: count ? Math.round((total / count) * 10) / 10 : 0, count, stars };
}
