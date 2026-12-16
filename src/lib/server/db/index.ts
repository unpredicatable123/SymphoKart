import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { neon, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { env } from '$env/dynamic/private';
import { retryingFetch } from './retry';
import * as schema from './schema';

/**
 * Neon over HTTP: one round trip per query, ideal for Vercel functions.
 * There are no interactive transactions on this driver; use `db.batch([...])`
 * for writes that must succeed or fail together (it runs as one transaction).
 */
function connect() {
	if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
	// Node gives each address 250 ms to answer, less than one round trip from
	// India to a US database, so it would drop every address but the last.
	setDefaultAutoSelectFamilyAttemptTimeout(1500);
	neonConfig.fetchFunction = retryingFetch();
	return drizzle(neon(env.DATABASE_URL), { schema });
}

type Db = ReturnType<typeof connect>;
let instance: Db | undefined;

/** Lazily connected, so pages that never touch the database work without one. */
export const db = new Proxy({} as Db, {
	get(_target, prop) {
		instance ??= connect();
		const value = Reflect.get(instance, prop, instance);
		return typeof value === 'function' ? value.bind(instance) : value;
	}
});

export { schema };

/** True if `err` (or its cause, as Drizzle wraps driver errors) is a unique
 *  violation, optionally of a named constraint. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
	for (
		let e = err as
			{ code?: string; constraint?: string; message?: string; cause?: unknown } | undefined;
		e;
		e = e.cause as typeof e
	) {
		if (
			e.code === '23505' &&
			(!constraint || e.constraint === constraint || e.message?.includes(constraint))
		) {
			return true;
		}
	}
	return false;
}
