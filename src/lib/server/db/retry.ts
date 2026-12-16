/**
 * Retries for database requests that never got out of this machine: the name
 * did not resolve or the connection was never made. Those are safe to repeat,
 * even for writes, because the database has not seen them. Anything that fails
 * after connecting (a reset, a timeout while waiting for the answer) is not
 * retried, as the write may already have happened.
 */
const NEVER_SENT = new Set([
	'UND_ERR_CONNECT_TIMEOUT',
	'ENOTFOUND',
	'EAI_AGAIN',
	'ECONNREFUSED',
	'ENETUNREACH',
	'EHOSTUNREACH'
]);

type NetError = { code?: string; syscall?: string; cause?: unknown; errors?: unknown[] };

export function neverSent(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	const e = error as NetError;
	if (e.code && NEVER_SENT.has(e.code)) return true;
	if (e.code === 'ETIMEDOUT' && e.syscall === 'connect') return true;
	// Several addresses tried: each one has to have failed before connecting.
	if (e.errors?.length) return e.errors.every(neverSent);
	return neverSent(e.cause);
}

const WAITS_MS = [250, 1000];

/** `fetch` that tries again, twice at most, when no connection could be made. */
export function retryingFetch(
	send: typeof fetch = fetch,
	waits: readonly number[] = WAITS_MS
): typeof fetch {
	return async (input, init) => {
		for (let attempt = 0; ; attempt++) {
			try {
				return await send(input, init);
			} catch (error) {
				const wait = waits[attempt];
				if (wait === undefined || !neverSent(error)) throw error;
				await new Promise((done) => setTimeout(done, wait));
			}
		}
	};
}
