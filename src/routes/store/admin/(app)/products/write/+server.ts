import { error, json } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { writeProductText } from '$lib/server/ai/writer';
import { readAiRequest } from '$lib/ai/writer';
import type { RequestHandler } from './$types';

/** The AI takes longer than an ordinary page. */
export const config = { maxDuration: 100 };

/**
 * A draft for the product form (Phase 6). Saves nothing: the text goes back
 * into the form for the merchant to check. Staff roles and the read-only
 * rule for support are enforced in hooks.server.ts, like every admin route.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { store } = requireMerchant(locals);
	// JSON only: other websites cannot send it from a visitor's browser.
	if (!request.headers.get('content-type')?.startsWith('application/json'))
		error(415, 'Send JSON.');
	const { value, error: problem } = readAiRequest(await request.json().catch(() => null));
	if (!value) return json({ error: problem }, { status: 400 });

	const result = await writeProductText(store.id, value);
	return result.ok
		? json({ draft: result.draft, left: result.left })
		: json({ error: result.error }, { status: result.status });
};
