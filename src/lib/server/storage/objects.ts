/**
 * File storage for uploads (product photos now, logos and invoices later).
 *
 * - R2_* set: Cloudflare R2 through its S3-compatible API, signed with
 *   aws4fetch. Files are served from R2_PUBLIC_URL (an r2.dev address or a
 *   custom domain such as images.symphokart.com).
 * - Not set, local dev: written to ./.uploads and served by the store host's
 *   /uploads route, so the admin works without a Cloudflare account.
 * - Not set, production: uploads are refused with a clear error.
 *
 * Keys always start with stores/{storeId}/ so every file belongs to one store.
 * The R2 secret is never logged or sent to the browser.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AwsClient } from 'aws4fetch';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';

export const LOCAL_DIR = path.resolve('.uploads');

type R2 = { client: AwsClient; endpoint: string; publicUrl: string };
let r2: R2 | null | undefined;

function r2Config(): R2 | null {
	if (r2 !== undefined) return r2;
	const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = env;
	r2 =
		R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET && R2_PUBLIC_URL
			? {
					client: new AwsClient({
						accessKeyId: R2_ACCESS_KEY_ID,
						secretAccessKey: R2_SECRET_ACCESS_KEY,
						service: 's3',
						region: 'auto'
					}),
					endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
					publicUrl: R2_PUBLIC_URL.replace(/\/+$/, '')
				}
			: null;
	return r2;
}

export type StorageMode = 'r2' | 'local' | 'off';

export function storageMode(): StorageMode {
	if (r2Config()) return 'r2';
	return dev ? 'local' : 'off';
}

/** Only safe characters, always inside a store's folder. */
function checkKey(key: string) {
	if (!/^stores\/[0-9a-f-]{36}\/[A-Za-z0-9/._-]+$/.test(key) || key.includes('..')) {
		throw new Error('Invalid storage key');
	}
}

const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/');

export async function putObject(key: string, body: Uint8Array<ArrayBuffer>, contentType: string) {
	checkKey(key);
	const cfg = r2Config();
	if (cfg) {
		const res = await cfg.client.fetch(`${cfg.endpoint}/${encodeKey(key)}`, {
			method: 'PUT',
			body,
			headers: {
				'Content-Type': contentType,
				// Every upload gets a new name, so it can be cached for good.
				'Cache-Control': 'public, max-age=31536000, immutable'
			},
			signal: AbortSignal.timeout(20_000)
		});
		if (!res.ok) throw new Error(`R2 upload failed (${res.status})`);
		return;
	}
	if (!dev) throw new Error('File storage is not configured: set the R2_* variables.');
	const file = path.join(LOCAL_DIR, key);
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, body);
}

/** A stored file's bytes, or null when it is missing or larger than `maxBytes`. */
export async function readObject(
	key: string,
	maxBytes: number
): Promise<Uint8Array<ArrayBuffer> | null> {
	checkKey(key);
	const cfg = r2Config();
	if (cfg) {
		const res = await cfg.client.fetch(`${cfg.endpoint}/${encodeKey(key)}`, {
			signal: AbortSignal.timeout(10_000)
		});
		if (!res.ok || Number(res.headers.get('content-length') ?? 0) > maxBytes) {
			await res.body?.cancel();
			return null;
		}
		const bytes = new Uint8Array(await res.arrayBuffer());
		return bytes.byteLength > maxBytes ? null : bytes;
	}
	if (!dev) return null;
	const bytes = new Uint8Array(await readFile(path.join(LOCAL_DIR, key)));
	return bytes.byteLength > maxBytes ? null : bytes;
}

/** Best effort: a file left behind costs a little storage, never a broken page. */
export async function deleteObjects(keys: string[]) {
	const cfg = r2Config();
	await Promise.all(
		keys.map(async (key) => {
			try {
				checkKey(key);
				if (cfg) {
					const res = await cfg.client.fetch(`${cfg.endpoint}/${encodeKey(key)}`, {
						method: 'DELETE',
						signal: AbortSignal.timeout(10_000)
					});
					if (!res.ok && res.status !== 404) throw new Error(`status ${res.status}`);
				} else if (dev) {
					await rm(path.join(LOCAL_DIR, key), { force: true });
				}
			} catch (err) {
				console.error(`[storage] Could not delete ${key}:`, (err as Error).message);
			}
		})
	);
}

/** Public address of a stored file. */
export function publicUrl(key: string): string {
	const cfg = r2Config();
	return cfg ? `${cfg.publicUrl}/${encodeKey(key)}` : `/uploads/${encodeKey(key)}`;
}
