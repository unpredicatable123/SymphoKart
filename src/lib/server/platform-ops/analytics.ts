/**
 * Sympho Admin → Analytics: SymphoKart's own subscription revenue and each
 * merchant's subscription. Platform data only, never a store's orders or
 * customers. Revenue is what subscription invoices total (including GST),
 * counted in the IST month or financial year the invoice was issued.
 */
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '$lib/server/db';
import { merchantUsers, stores, subscriptionInvoices, subscriptions } from '$lib/server/db/schema';
import { durationLabel } from '$lib/plans';
import type { ReportPeriod } from '$lib/reports';

const inv = subscriptionInvoices;
const ts = (d: Date) => sql`${d.toISOString()}::timestamptz`;

/** Invoices and their total per plan in one month or financial year, biggest first. */
export async function revenueByPlan(p: ReportPeriod) {
	const rows = await db
		.select({
			planName: subscriptions.planName,
			months: subscriptions.months,
			invoices: sql<number>`count(*)`.mapWith(Number),
			totalPaise: sql<number>`sum(${inv.totalPaise})`.mapWith(Number)
		})
		.from(inv)
		.innerJoin(subscriptions, eq(subscriptions.id, inv.subscriptionId))
		.where(sql`${inv.issuedAt} >= ${ts(p.from)} and ${inv.issuedAt} < ${ts(p.to)}`)
		.groupBy(subscriptions.planName, subscriptions.months)
		.orderBy(sql`sum(${inv.totalPaise}) desc`, asc(subscriptions.months));
	return rows.map((r) => ({
		plan: r.planName ?? durationLabel(r.months),
		invoices: r.invoices,
		totalPaise: r.totalPaise
	}));
}

// ---------------------------------------------------------------------------
// Merchants' subscriptions
// ---------------------------------------------------------------------------

/** first: on its first plan · renewed: paid again, plan running · lapsed: last plan ended. */
export const SUBSCRIPTION_STATUSES = ['first', 'renewed', 'lapsed'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

const owner = alias(merchantUsers, 'store_owner');

/** Every store that has paid at least once, with the latest plan it paid for. */
export async function merchantSubscriptions(now: number) {
	const latest = db
		.selectDistinctOn([subscriptions.storeId], {
			storeId: subscriptions.storeId,
			planName: subscriptions.planName,
			months: subscriptions.months,
			endsAt: subscriptions.endsAt,
			paidCount: sql<number>`(
				select count(*) from "subscriptions" as "paid_sub"
				where "paid_sub"."store_id" = "subscriptions"."store_id" and "paid_sub"."paid_at" is not null
			)`
				.mapWith(Number)
				.as('paid_count')
		})
		.from(subscriptions)
		.where(isNotNull(subscriptions.paidAt))
		.orderBy(subscriptions.storeId, sql`${subscriptions.endsAt} desc nulls last`)
		.as('latest');
	const rows = await db
		.select({
			storeId: stores.id,
			storeName: stores.name,
			ownerName: owner.name,
			ownerPhone: owner.phone,
			planName: latest.planName,
			months: latest.months,
			endsAt: latest.endsAt,
			paidCount: latest.paidCount
		})
		.from(latest)
		.innerJoin(stores, eq(stores.id, latest.storeId))
		.leftJoin(owner, and(eq(owner.storeId, stores.id), eq(owner.role, 'owner')))
		.orderBy(asc(stores.name));
	return rows.map((r) => {
		const running = !!r.endsAt && new Date(r.endsAt).getTime() > now;
		const status: SubscriptionStatus = !running
			? 'lapsed'
			: Number(r.paidCount) > 1
				? 'renewed'
				: 'first';
		return {
			storeId: r.storeId,
			storeName: r.storeName,
			ownerName: r.ownerName,
			ownerPhone: r.ownerPhone,
			plan: r.planName ?? durationLabel(r.months),
			months: r.months,
			status
		};
	});
}
