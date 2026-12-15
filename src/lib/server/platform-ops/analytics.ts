/**
 * Sympho Admin → Analytics: SymphoKart's own revenue and its merchants'
 * subscriptions. Platform data only, never a store's orders or customers
 * (core rule 5). Revenue is the taxable value of subscription invoices
 * (before GST), counted in the IST month the invoice was issued.
 */
import { and, asc, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '$lib/server/db';
import { merchantUsers, stores, subscriptionInvoices, subscriptions } from '$lib/server/db/schema';
import { lastMonths, periodRange, type AnalyticsPeriod } from '$lib/analytics';

const inv = subscriptionInvoices;
const ts = (d: Date) => sql`${d.toISOString()}::timestamptz`;
const gst = sql`${inv.cgstPaise} + ${inv.sgstPaise} + ${inv.igstPaise}`;

export type RevenueTotal = { taxablePaise: number; gstPaise: number; invoices: number };

/** Revenue in this IST month, last month and this financial year. */
export async function revenueTotals(now: number) {
	const ranges = {
		thisMonth: periodRange('this_month', now),
		lastMonth: periodRange('last_month', now),
		thisFy: periodRange('this_fy', now)
	};
	const within = (r: { from: Date; to: Date }) =>
		sql`${inv.issuedAt} >= ${ts(r.from)} and ${inv.issuedAt} < ${ts(r.to)}`;
	const cols = (r: { from: Date; to: Date }) => ({
		taxablePaise:
			sql<number>`coalesce(sum(${inv.taxablePaise}) filter (where ${within(r)}), 0)`.mapWith(
				Number
			),
		gstPaise: sql<number>`coalesce(sum(${gst}) filter (where ${within(r)}), 0)`.mapWith(Number),
		invoices: sql<number>`count(*) filter (where ${within(r)})`.mapWith(Number)
	});
	const [row] = await db
		.select({
			...prefix('tm', cols(ranges.thisMonth)),
			...prefix('lm', cols(ranges.lastMonth)),
			...prefix('fy', cols(ranges.thisFy))
		})
		.from(inv);
	const pick = (p: string): RevenueTotal => ({
		taxablePaise: row?.[`${p}_taxablePaise`] ?? 0,
		gstPaise: row?.[`${p}_gstPaise`] ?? 0,
		invoices: row?.[`${p}_invoices`] ?? 0
	});
	return { thisMonth: pick('tm'), lastMonth: pick('lm'), thisFy: pick('fy') };
}

function prefix<T extends Record<string, unknown>>(p: string, o: T) {
	return Object.fromEntries(Object.entries(o).map(([k, v]) => [`${p}_${k}`, v])) as Record<
		string,
		T[keyof T]
	>;
}

export type MonthRevenue = { month: string } & RevenueTotal;

/** Revenue for each of the last 12 IST months, oldest first, empty months included. */
export async function monthlyRevenue(now: number): Promise<MonthRevenue[]> {
	const months = lastMonths(now, 12);
	const [y, m] = months[0]!.split('-').map(Number);
	const from = new Date(Date.UTC(y!, m! - 1, 1) - (5 * 60 + 30) * 60 * 1000);
	const monthOf = sql<string>`to_char(${inv.issuedAt} at time zone 'Asia/Kolkata', 'YYYY-MM')`;
	const rows = await db
		.select({
			month: monthOf,
			taxablePaise: sql<number>`sum(${inv.taxablePaise})`.mapWith(Number),
			gstPaise: sql<number>`sum(${gst})`.mapWith(Number),
			invoices: sql<number>`count(*)`.mapWith(Number)
		})
		.from(inv)
		.where(sql`${inv.issuedAt} >= ${ts(from)}`)
		.groupBy(monthOf);
	const byMonth = new Map(rows.map((r) => [r.month, r]));
	return months.map((month) => ({
		month,
		taxablePaise: byMonth.get(month)?.taxablePaise ?? 0,
		gstPaise: byMonth.get(month)?.gstPaise ?? 0,
		invoices: byMonth.get(month)?.invoices ?? 0
	}));
}

/** Plans sold (invoiced) in the period, best seller first. */
export async function revenueByPlan(period: AnalyticsPeriod, now: number) {
	const { from, to } = periodRange(period, now);
	return db
		.select({
			planName: subscriptions.planName,
			months: subscriptions.months,
			sold: sql<number>`count(*)`.mapWith(Number),
			taxablePaise: sql<number>`sum(${inv.taxablePaise})`.mapWith(Number)
		})
		.from(inv)
		.innerJoin(subscriptions, eq(subscriptions.id, inv.subscriptionId))
		.where(sql`${inv.issuedAt} >= ${ts(from)} and ${inv.issuedAt} < ${ts(to)}`)
		.groupBy(subscriptions.planName, subscriptions.months)
		.orderBy(desc(sql`sum(${inv.taxablePaise})`), asc(subscriptions.months));
}

// ---------------------------------------------------------------------------
// Subscriptions and renewals
// ---------------------------------------------------------------------------

/**
 * The store paid again after this subscription: it renewed. Written out in
 * full so the inner table is unambiguous; the outer query is always the
 * unaliased "subscriptions" table.
 */
const renewed = sql.raw(`exists (
	select 1 from "subscriptions" as "later_sub"
	where "later_sub"."store_id" = "subscriptions"."store_id"
		and "later_sub"."paid_at" is not null
		and "later_sub"."created_at" > "subscriptions"."created_at"
)`);

const owner = alias(merchantUsers, 'store_owner');

function withStoreAndOwner() {
	return db
		.select({
			subscriptionId: subscriptions.id,
			storeId: stores.id,
			storeName: stores.name,
			storeStatus: stores.status,
			planName: subscriptions.planName,
			months: subscriptions.months,
			totalPaise: subscriptions.totalPaise,
			endsAt: subscriptions.endsAt,
			ownerName: owner.name,
			ownerEmail: owner.email,
			ownerPhone: owner.phone
		})
		.from(subscriptions)
		.innerJoin(stores, eq(stores.id, subscriptions.storeId))
		.leftJoin(owner, and(eq(owner.storeId, stores.id), eq(owner.role, 'owner')))
		.$dynamic();
}

/** Paid subscriptions ending within `days`, from stores that have not paid again yet. */
export async function endingSoon(now: number, days = 30) {
	const until = new Date(now + days * 24 * 60 * 60 * 1000);
	return withStoreAndOwner()
		.where(
			and(
				isNotNull(subscriptions.paidAt),
				sql`${subscriptions.endsAt} > ${ts(new Date(now))}`,
				sql`${subscriptions.endsAt} <= ${ts(until)}`,
				sql`not ${renewed}`
			)
		)
		.orderBy(asc(subscriptions.endsAt))
		.limit(100);
}

/** Stores whose latest paid subscription has ended without a renewal, most recent first. */
export async function lapsed(now: number) {
	return withStoreAndOwner()
		.where(
			and(
				isNotNull(subscriptions.paidAt),
				sql`${subscriptions.endsAt} <= ${ts(new Date(now))}`,
				sql`not ${renewed}`
			)
		)
		.orderBy(desc(subscriptions.endsAt))
		.limit(100);
}

/** Headline subscription numbers; renewals counted over subscriptions that ended in the period. */
export async function subscriptionStats(period: AnalyticsPeriod, now: number) {
	const { from, to } = periodRange(period, now);
	const end = new Date(Math.min(to.getTime(), now));
	const endedInPeriod = sql`${subscriptions.endsAt} >= ${ts(from)} and ${subscriptions.endsAt} < ${ts(end)}`;
	const [row] = await db
		.select({
			activeStores:
				sql<number>`count(distinct ${subscriptions.storeId}) filter (where ${subscriptions.startsAt} <= ${ts(new Date(now))} and ${subscriptions.endsAt} > ${ts(new Date(now))})`.mapWith(
					Number
				),
			ended: sql<number>`count(*) filter (where ${endedInPeriod})`.mapWith(Number),
			renewed: sql<number>`count(*) filter (where ${endedInPeriod} and ${renewed})`.mapWith(Number)
		})
		.from(subscriptions)
		.where(isNotNull(subscriptions.paidAt));
	return {
		activeStores: row?.activeStores ?? 0,
		ended: row?.ended ?? 0,
		renewed: row?.renewed ?? 0
	};
}
