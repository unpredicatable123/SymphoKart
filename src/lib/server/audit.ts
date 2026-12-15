import { db } from '$lib/server/db';
import { auditLog } from '$lib/server/db/schema';

export type AuditEntry = typeof auditLog.$inferInsert;

/**
 * Record who did what. Never put secrets, tokens, passwords or gateway keys
 * in metadata. Returns the insert so callers can include it in a db.batch().
 */
export function auditInsert(entry: AuditEntry) {
	return db.insert(auditLog).values(entry);
}

export async function audit(entry: AuditEntry) {
	await auditInsert(entry);
}
