import { error } from '@sveltejs/kit';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { dev } from '$app/environment';
import { LOCAL_DIR, storageMode } from '$lib/server/storage/objects';
import type { RequestHandler } from './$types';

const TYPES: Record<string, string> = {
	jpg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp'
};

/**
 * Local dev only: serves files saved to ./.uploads when R2 is not set up.
 * A store host only serves its own store's files (core rule 1).
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!dev || storageMode() !== 'local' || !locals.store) error(404, 'Not found');

	const key = params.key;
	if (!key.startsWith(`stores/${locals.store.id}/`) || key.includes('..')) error(404, 'Not found');
	const type = TYPES[key.split('.').pop() ?? ''];
	if (!type) error(404, 'Not found');

	const file = path.join(LOCAL_DIR, key);
	if (!file.startsWith(LOCAL_DIR + path.sep)) error(404, 'Not found');
	try {
		return new Response(await readFile(file), {
			headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=60' }
		});
	} catch {
		error(404, 'Not found');
	}
};
