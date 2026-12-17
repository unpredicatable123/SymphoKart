/**
 * One question to Google's Gemini API, answered as JSON (Phase 6).
 *
 * The key travels in a header, never in the address, so it cannot end up in a
 * log of requests. Errors carry only Google's status and reason, never the request.
 */
import { env } from '$env/dynamic/private';

/**
 * Tried in this order. Any one of Google's models is now and then overloaded,
 * over its limit or retired, so the next one answers instead. All are stable
 * models that read photos; the quick ones come first. GEMINI_MODEL goes before them.
 */
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'];
/** The small models get facts mixed up unless they think first; the larger one is slow enough already. */
const thinking = (model: string) => (model.includes('lite') ? 'HIGH' : 'LOW');
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
/** Per model: three in a row still fit in the route's maxDuration. */
const TIMEOUT_MS = 28_000;

export const geminiReady = () => !!env.GEMINI_API_KEY;

export type GeminiImage = { mimeType: string; data: string };

export type GeminiAnswer = {
	/** `blocked`: a safety check declined. `cut`: stopped early for any other reason. */
	result: 'done' | 'blocked' | 'cut';
	reason: string;
	text: string;
	inputTokens: number;
	outputTokens: number;
};

export class GeminiError extends Error {
	constructor(
		readonly kind: 'key' | 'limit' | 'other',
		message: string
	) {
		super(message);
		this.name = 'GeminiError';
	}
}

/** Only the fields we read, from generativelanguage v1beta GenerateContentResponse. */
type GeminiResponse = {
	candidates?: {
		content?: { parts?: { text?: string; thought?: boolean }[] };
		finishReason?: string;
	}[];
	promptFeedback?: { blockReason?: string };
	usageMetadata?: {
		promptTokenCount?: number;
		candidatesTokenCount?: number;
		thoughtsTokenCount?: number;
	};
};
type ErrorBody = { error?: { status?: string; details?: { reason?: string }[] } };

const BLOCKED = ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'IMAGE_SAFETY'];

export async function askGemini(q: {
	system: string;
	prompt: string;
	image?: GeminiImage | null;
	schema: object;
}): Promise<GeminiAnswer> {
	const key = env.GEMINI_API_KEY;
	if (!key) throw new GeminiError('key', 'GEMINI_API_KEY is not set');
	const body = (model: string) =>
		JSON.stringify({
			systemInstruction: { parts: [{ text: q.system }] },
			contents: [
				{
					role: 'user',
					parts: [...(q.image ? [{ inlineData: q.image }] : []), { text: q.prompt }]
				}
			],
			generationConfig: {
				// Counts the model's thinking too, so it is well above the length of a draft.
				maxOutputTokens: 8000,
				thinkingConfig: { thinkingLevel: thinking(model) },
				responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: q.schema } }
			}
		});

	const res = await post(key, body);
	const r = (await res.json().catch(() => ({}))) as GeminiResponse;
	const candidate = r.candidates?.[0];
	const reason = r.promptFeedback?.blockReason ?? candidate?.finishReason ?? 'NO_ANSWER';
	return {
		result:
			r.promptFeedback?.blockReason || BLOCKED.includes(reason)
				? 'blocked'
				: reason === 'STOP'
					? 'done'
					: 'cut',
		reason,
		text: (candidate?.content?.parts ?? []).map((p) => (p.thought ? '' : (p.text ?? ''))).join(''),
		inputTokens: r.usageMetadata?.promptTokenCount ?? 0,
		// Thinking is billed as output.
		outputTokens:
			(r.usageMetadata?.candidatesTokenCount ?? 0) + (r.usageMetadata?.thoughtsTokenCount ?? 0)
	};
}

/** The first model that answers. A refused key or request would fail on every model, so it stops there. */
async function post(key: string, body: (model: string) => string): Promise<Response> {
	let failure = new GeminiError('other', 'no model to ask');
	const models = [env.GEMINI_MODEL, ...MODELS].filter((m): m is string => !!m);
	for (const model of new Set(models)) {
		try {
			const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
				method: 'POST',
				headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
				signal: AbortSignal.timeout(TIMEOUT_MS),
				body: body(model)
			});
			if (res.ok) return res;
			failure = await readError(res, model);
			if (![404, 429].includes(res.status) && res.status < 500) throw failure;
		} catch (err) {
			if (err instanceof GeminiError) throw err;
			failure = new GeminiError('other', `${model}: no answer, ${(err as Error).name}`);
		}
		console.warn(`[ai] ${failure.message}`);
	}
	throw failure;
}

async function readError(res: Response, model: string): Promise<GeminiError> {
	const { error } = (await res.json().catch(() => ({}))) as ErrorBody;
	const reason = error?.details?.find((d) => d.reason)?.reason;
	const what = [`${model}:`, res.status, error?.status, reason].filter(Boolean).join(' ');
	// A wrong key comes back as 400 API_KEY_INVALID, not 401.
	const key = res.status === 401 || res.status === 403 || reason?.startsWith('API_KEY');
	return new GeminiError(key ? 'key' : res.status === 429 ? 'limit' : 'other', what);
}
