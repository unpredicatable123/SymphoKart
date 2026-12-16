import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readAiRequest } from '$lib/ai/writer';

const env = vi.hoisted(() => ({ GEMINI_API_KEY: 'test-key' }) as Record<string, string>);
const usage = vi.hoisted(() => ({
	takeDraft: vi.fn(),
	returnDraft: vi.fn(),
	addTokens: vi.fn(),
	draftsLeft: vi.fn()
}));
const photo = vi.hoisted(() => ({ mainImageKey: vi.fn(), readObject: vi.fn() }));
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('./usage', () => usage);
vi.mock('$lib/server/commerce/images', () => ({ mainImageKey: photo.mainImageKey }));
vi.mock('$lib/server/storage/objects', () => ({ readObject: photo.readObject }));

const { aiWriterStatus, writeProductText } = await import('./writer');

const STORE = 'store-1';
const PRODUCT = '11111111-1111-4111-8111-111111111111';
const ask = (more: object = {}) => readAiRequest({ name: 'Hand-thrown bowl', ...more }).value!;
const ANSWER = {
	intro: 'A wide bowl.',
	points: ['24 cm wide'],
	seoTitle: 'Serving bowl',
	seoDescription: 'A wide serving bowl.',
	missing: ['Diameter']
};
const DRAFT = {
	description: 'A wide bowl.\n\n- 24 cm wide',
	seoTitle: ANSWER.seoTitle,
	seoDescription: ANSWER.seoDescription,
	missing: ANSWER.missing
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const answer = (text: string, finishReason = 'STOP') =>
	reply({
		candidates: [
			{ content: { parts: [{ text: 'thinking', thought: true }, { text }] }, finishReason }
		],
		usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 200, thoughtsTokenCount: 50 }
	});
const google = vi.fn<typeof fetch>();
const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});
const models = () => google.mock.calls.map(([url]) => /models\/(.+):/.exec(String(url))![1]);

beforeEach(() => {
	vi.clearAllMocks();
	google.mockReset();
	vi.stubGlobal('fetch', google);
	env.GEMINI_API_KEY = 'test-key';
	delete env.GEMINI_MODEL;
	usage.takeDraft.mockResolvedValue({ month: '2026-12', left: 41 });
	usage.returnDraft.mockResolvedValue(undefined);
	photo.mainImageKey.mockResolvedValue(null);
});

describe('AI writer on Gemini', () => {
	it('returns the draft, without the thinking, and counts every billed token', async () => {
		google.mockResolvedValueOnce(answer(JSON.stringify(ANSWER)));
		expect(await writeProductText(STORE, ask())).toEqual({ ok: true, draft: DRAFT, left: 41 });
		expect(usage.addTokens).toHaveBeenCalledWith(STORE, '2026-12', 900, 250);
		expect(usage.returnDraft).not.toHaveBeenCalled();
	});

	it('sends the key in a header only, with the photo of this store’s product', async () => {
		photo.mainImageKey.mockResolvedValue('stores/store-1/a.png');
		photo.readObject.mockResolvedValue(
			new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0])
		);
		google.mockResolvedValueOnce(answer(JSON.stringify(ANSWER)));
		await writeProductText(STORE, ask({ productId: PRODUCT }));
		expect(photo.mainImageKey).toHaveBeenCalledWith(STORE, PRODUCT);
		const [url, init] = google.mock.calls[0]!;
		expect(url).toBe(
			'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
		);
		expect(new Headers(init!.headers).get('x-goog-api-key')).toBe('test-key');
		expect(String(init!.body)).not.toContain('test-key');
		const body = JSON.parse(String(init!.body));
		expect(body.contents[0].parts[0].inlineData.mimeType).toBe('image/png');
		expect(body.contents[0].parts[1].text).toContain('Hand-thrown bowl');
	});

	it('asks only for the search text when that is all that is wanted', async () => {
		google.mockResolvedValueOnce(
			answer(JSON.stringify({ ...ANSWER, intro: undefined, points: undefined }))
		);
		const r = await writeProductText(STORE, ask({ kind: 'search', description: 'A bowl.' }));
		expect(r).toMatchObject({ ok: true, draft: { description: null } });
		const body = JSON.parse(String(google.mock.calls[0]![1]!.body));
		expect(Object.keys(body.generationConfig.responseFormat.text.schema.properties)).toEqual([
			'seoTitle',
			'seoDescription',
			'missing'
		]);
	});

	it.each([
		['a blocked prompt', () => reply({ promptFeedback: { blockReason: 'SAFETY' } }), 422],
		['a blocked answer', () => answer('', 'PROHIBITED_CONTENT'), 422],
		['an answer cut short', () => answer('{"description":"A wi', 'MAX_TOKENS'), 502],
		['an answer that is not a draft', () => answer('{"nope":1}'), 502],
		['an empty answer', () => reply({}), 502]
	])('gives the draft back after %s', async (_, response, status) => {
		google.mockResolvedValueOnce(response());
		expect(await writeProductText(STORE, ask())).toMatchObject({ ok: false, status });
		expect(usage.returnDraft).toHaveBeenCalledWith(STORE, '2026-12');
	});

	it('names a wrong key in the log, which Google reports as a 400, but not its value', async () => {
		google.mockResolvedValueOnce(
			reply(
				{ error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } },
				400
			)
		);
		expect(await writeProductText(STORE, ask())).toMatchObject({ ok: false, status: 502 });
		expect(google).toHaveBeenCalledTimes(1);
		expect(usage.returnDraft).toHaveBeenCalledOnce();
		const line = logged.mock.calls.flat().join(' ');
		expect(line).toContain('refused GEMINI_API_KEY');
		expect(line).not.toContain('test-key');
	});

	it('says it is busy at Google’s limit', async () => {
		google.mockImplementation(async () => reply({ error: { status: 'RESOURCE_EXHAUSTED' } }, 429));
		expect(await writeProductText(STORE, ask())).toMatchObject({
			ok: false,
			error: expect.stringContaining('busy')
		});
		expect(usage.returnDraft).toHaveBeenCalledOnce();
	});

	it('asks the next model when one is overloaded, unreachable or retired', async () => {
		google.mockResolvedValueOnce(reply({ error: { status: 'UNAVAILABLE' } }, 503));
		google.mockRejectedValueOnce(new TypeError('fetch failed'));
		google.mockResolvedValueOnce(answer(JSON.stringify(ANSWER)));
		expect(await writeProductText(STORE, ask())).toMatchObject({ ok: true });
		expect(models()).toEqual([
			'gemini-3.5-flash-lite',
			'gemini-3.1-flash-lite',
			'gemini-3.6-flash'
		]);
		expect(usage.returnDraft).not.toHaveBeenCalled();
	});

	it('puts GEMINI_MODEL first and gives the draft back when no model answers', async () => {
		env.GEMINI_MODEL = 'gemini-3.6-flash';
		google.mockImplementation(async () => reply({ error: { status: 'NOT_FOUND' } }, 404));
		expect(await writeProductText(STORE, ask())).toMatchObject({ ok: false, status: 502 });
		expect(models()).toEqual([
			'gemini-3.6-flash',
			'gemini-3.5-flash-lite',
			'gemini-3.1-flash-lite'
		]);
		expect(usage.returnDraft).toHaveBeenCalledOnce();
	});

	it('never calls Google without a key or with no drafts left', async () => {
		usage.takeDraft.mockResolvedValue(null);
		expect(await writeProductText(STORE, ask())).toMatchObject({ ok: false, status: 429 });
		env.GEMINI_API_KEY = '';
		expect(await writeProductText(STORE, ask())).toMatchObject({ ok: false, status: 503 });
		expect(await aiWriterStatus(STORE)).toBeNull();
		expect(google).not.toHaveBeenCalled();
	});
});
