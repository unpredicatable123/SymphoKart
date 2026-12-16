/**
 * The monthly number of AI drafts per store. SymphoKart pays for the AI, so
 * each store has a limit (AI_DRAFTS_PER_MONTH), counted by India's calendar month.
 */
import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { aiUsage } from '$lib/server/db/schema-store';
import { AI_DRAFTS_PER_MONTH } from '$lib/ai/writer';
import { istDay } from '$lib/commerce/sales-period';

const thisMonth = () => istDay(Date.now()).slice(0, 7);
const mine = (storeId: string, month: string) =>
	and(eq(aiUsage.storeId, storeId), eq(aiUsage.month, month));

export async function draftsLeft(storeId: string): Promise<number> {
	const [row] = await db
		.select({ drafts: aiUsage.drafts })
		.from(aiUsage)
		.where(mine(storeId, thisMonth()))
		.limit(1);
	return Math.max(0, AI_DRAFTS_PER_MONTH - (row?.drafts ?? 0));
}

/**
 * Take one draft before calling the AI. One statement, so two people pressing
 * the button together cannot both take the last one. Null when none are left.
 */
export async function takeDraft(storeId: string): Promise<{ month: string; left: number } | null> {
	const month = thisMonth();
	const [row] = await db
		.insert(aiUsage)
		.values({ storeId, month, drafts: 1 })
		.onConflictDoUpdate({
			target: [aiUsage.storeId, aiUsage.month],
			set: { drafts: sql`${aiUsage.drafts} + 1`, updatedAt: new Date() },
			setWhere: sql`${aiUsage.drafts} < ${AI_DRAFTS_PER_MONTH}`
		})
		.returning({ drafts: aiUsage.drafts });
	return row ? { month, left: Math.max(0, AI_DRAFTS_PER_MONTH - row.drafts) } : null;
}

/** The AI gave nothing usable: the merchant gets the draft back. */
export async function returnDraft(storeId: string, month: string) {
	await db
		.update(aiUsage)
		.set({ drafts: sql`greatest(${aiUsage.drafts} - 1, 0)`, updatedAt: new Date() })
		.where(mine(storeId, month));
}

export async function addTokens(storeId: string, month: string, input: number, output: number) {
	await db
		.update(aiUsage)
		.set({
			inputTokens: sql`${aiUsage.inputTokens} + ${input}`,
			outputTokens: sql`${aiUsage.outputTokens} + ${output}`
		})
		.where(mine(storeId, month));
}
