import { listActivity } from '$lib/server/platform-ops/activity';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const raw = Number(url.searchParams.get('before'));
	const before = Number.isSafeInteger(raw) && raw > 0 ? raw : undefined;
	const { entries, hasMore } = await listActivity({ before, limit: 50 });
	return {
		entries,
		before: before ?? null,
		olderCursor: hasMore ? (entries.at(-1)?.id ?? null) : null
	};
};
