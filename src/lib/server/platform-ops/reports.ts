/**
 * Sympho Admin → Reports: tables (viewed on the page, downloaded as CSV) of SymphoKart's own billing data for the
 * accountant and the team. Platform data only: stores, owners, subscriptions
 * and SymphoKart's invoices, never anything from inside a store (core rule 1).
 */
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '$lib/server/db';
import { merchantUsers, stores, subscriptionInvoices, subscriptions } from '$lib/server/db/schema';
import { rupees, type CsvValue } from '$lib/csv';
import { durationLabel } from '$lib/plans';
import { stateName } from '$lib/tenant/gst';
import { formatPhone } from '$lib/phone';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import type { ReportKey, ReportPeriod } from '$lib/reports';

/** A report's header and rows: shown on the Reports page and written to CSV. */
export type ReportTable = { header: string[]; rows: CsvValue[][] };
const table = (header: string[], rows: CsvValue[][]): ReportTable => ({ header, rows });

const ts = (d: Date) => sql`${d.toISOString()}::timestamptz`;
const within = (col: unknown, p: ReportPeriod) =>
	sql`${col} >= ${ts(p.from)} and ${col} < ${ts(p.to)}`;

/** The IST calendar date, as YYYY-MM-DD so spreadsheets sort it. */
function istDate(d: Date | string | null | undefined): string {
	if (!d) return '';
	return new Date(new Date(d).getTime() + (5 * 60 + 30) * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * "91 9080182378": a leading + makes spreadsheets read the cell as a formula,
 * so the country code is written without it.
 */
const phone = (p: string | null) => (p ? formatPhone(p).replace(/^\+/, '') : '');

const owner = alias(merchantUsers, 'store_owner');
const ownerJoin = and(eq(owner.storeId, stores.id), eq(owner.role, 'owner'));

/** The store paid again after this subscription. */
const paidAgain = sql.raw(`exists (
	select 1 from "subscriptions" as "later_sub"
	where "later_sub"."store_id" = "subscriptions"."store_id"
		and "later_sub"."paid_at" is not null
		and "later_sub"."created_at" > "subscriptions"."created_at"
)`);

/** A paid subscription came before this one: it is a renewal. */
const renewal = sql.raw(`exists (
	select 1 from "subscriptions" as "earlier_sub"
	where "earlier_sub"."store_id" = "subscriptions"."store_id"
		and "earlier_sub"."paid_at" is not null
		and "earlier_sub"."created_at" < "subscriptions"."created_at"
)`);

/** Every SymphoKart invoice in the period, as the GST returns need them (GSTR-1). */
async function gstSales(p: ReportPeriod) {
	const rows = await db
		.select()
		.from(subscriptionInvoices)
		.where(within(subscriptionInvoices.issuedAt, p))
		.orderBy(asc(subscriptionInvoices.issuedAt), asc(subscriptionInvoices.number));
	return table(
		[
			'Invoice number',
			'Invoice date',
			'Type',
			'Buyer name',
			'Buyer GSTIN',
			'Store',
			'Place of supply',
			'SAC',
			'GST rate %',
			'Price',
			'Discount',
			'Taxable value',
			'CGST',
			'SGST',
			'IGST',
			'Invoice total'
		],
		rows.map((r) => [
			r.number,
			istDate(r.issuedAt),
			r.buyer.gstin ? 'B2B' : 'B2C',
			r.buyer.name,
			r.buyer.gstin,
			r.buyer.storeName,
			r.placeOfSupply ? `${r.placeOfSupply}-${stateName(r.placeOfSupply)}` : '',
			r.sacCode,
			r.gstRateBp / 100,
			rupees(r.taxablePaise + r.discountPaise),
			rupees(r.discountPaise),
			rupees(r.taxablePaise),
			rupees(r.cgstPaise),
			rupees(r.sgstPaise),
			rupees(r.igstPaise),
			rupees(r.totalPaise)
		])
	);
}

/** Every payment the team confirmed in the period, to match with the bank statement. */
async function payments(p: ReportPeriod) {
	const rows = await db
		.select({
			paidAt: subscriptions.paidAt,
			storeName: stores.name,
			slug: stores.slug,
			planName: subscriptions.planName,
			months: subscriptions.months,
			reference: subscriptions.paymentReference,
			utr: subscriptions.upiTransactionId,
			totalPaise: subscriptions.totalPaise,
			startsAt: subscriptions.startsAt,
			endsAt: subscriptions.endsAt,
			invoice: subscriptionInvoices.number,
			renewal: sql<boolean>`${renewal}`
		})
		.from(subscriptions)
		.innerJoin(stores, eq(stores.id, subscriptions.storeId))
		.leftJoin(subscriptionInvoices, eq(subscriptionInvoices.subscriptionId, subscriptions.id))
		.where(and(isNotNull(subscriptions.paidAt), within(subscriptions.paidAt, p)))
		.orderBy(asc(subscriptions.paidAt));
	return table(
		[
			'Paid on',
			'Store',
			'Store address',
			'Type',
			'Plan',
			'Payment reference',
			'UPI transaction ID',
			'Amount',
			'Invoice number',
			'Plan starts',
			'Plan ends'
		],
		rows.map((r) => [
			istDate(r.paidAt),
			r.storeName,
			storeDisplayHost(r.slug),
			r.renewal ? 'Renewal' : 'New',
			r.planName ?? durationLabel(r.months),
			r.reference,
			r.utr,
			rupees(r.totalPaise),
			r.invoice ?? 'Not issued',
			istDate(r.startsAt),
			istDate(r.endsAt)
		])
	);
}

const STORE_STATUS: Record<string, string> = {
	awaiting_payment: 'Awaiting payment',
	setup: 'Setting up',
	live: 'Live',
	suspended: 'Offline'
};

/** Every store with its owner and the plan it is paid up to. */
async function storeList() {
	// The paid plan that ends last, per store.
	const latest = db
		.selectDistinctOn([subscriptions.storeId], {
			storeId: subscriptions.storeId,
			planName: subscriptions.planName,
			months: subscriptions.months,
			startsAt: subscriptions.startsAt,
			endsAt: subscriptions.endsAt
		})
		.from(subscriptions)
		.where(isNotNull(subscriptions.paidAt))
		.orderBy(subscriptions.storeId, sql`${subscriptions.endsAt} desc`)
		.as('latest');
	const rows = await db
		.select({
			name: stores.name,
			slug: stores.slug,
			status: stores.status,
			createdAt: stores.createdAt,
			ownerName: owner.name,
			ownerEmail: owner.email,
			ownerPhone: owner.phone,
			ownerStatus: owner.status,
			planName: latest.planName,
			months: latest.months,
			startsAt: latest.startsAt,
			endsAt: latest.endsAt
		})
		.from(stores)
		.leftJoin(owner, ownerJoin)
		.leftJoin(latest, eq(latest.storeId, stores.id))
		.orderBy(asc(stores.name));
	return table(
		[
			'Store',
			'Store address',
			'Status',
			'Owner',
			'Owner email',
			'Owner phone',
			'Owner joined',
			'Plan',
			'Plan starts',
			'Plan ends',
			'Onboarded on'
		],
		rows.map((r) => [
			r.name,
			storeDisplayHost(r.slug),
			STORE_STATUS[r.status] ?? r.status,
			r.ownerName,
			r.ownerEmail,
			phone(r.ownerPhone),
			r.ownerStatus === 'invited' ? 'No' : r.ownerStatus ? 'Yes' : '',
			r.months ? (r.planName ?? durationLabel(r.months)) : '',
			istDate(r.startsAt),
			istDate(r.endsAt),
			istDate(r.createdAt)
		])
	);
}

/** Paid plans ending in the period, and whether each store has renewed: a calling list. */
async function renewals(p: ReportPeriod, now: number) {
	const rows = await db
		.select({
			storeName: stores.name,
			slug: stores.slug,
			ownerName: owner.name,
			ownerEmail: owner.email,
			ownerPhone: owner.phone,
			planName: subscriptions.planName,
			months: subscriptions.months,
			totalPaise: subscriptions.totalPaise,
			endsAt: subscriptions.endsAt,
			renewed: sql<boolean>`${paidAgain}`
		})
		.from(subscriptions)
		.innerJoin(stores, eq(stores.id, subscriptions.storeId))
		.leftJoin(owner, ownerJoin)
		.where(and(isNotNull(subscriptions.paidAt), within(subscriptions.endsAt, p)))
		.orderBy(asc(subscriptions.endsAt));
	return table(
		[
			'Store',
			'Store address',
			'Owner',
			'Owner email',
			'Owner phone',
			'Plan',
			'Paid',
			'Plan ends',
			'Status'
		],
		rows.map((r) => [
			r.storeName,
			storeDisplayHost(r.slug),
			r.ownerName,
			r.ownerEmail,
			phone(r.ownerPhone),
			r.planName ?? durationLabel(r.months),
			rupees(r.totalPaise),
			istDate(r.endsAt),
			r.renewed
				? 'Renewed'
				: r.endsAt && new Date(r.endsAt).getTime() <= now
					? 'Not renewed'
					: 'Due'
		])
	);
}

/** One report's table. `period` is required for every report except stores. */
export function buildReport(
	report: ReportKey,
	period: ReportPeriod | null,
	now: number
): Promise<ReportTable> {
	switch (report) {
		case 'gst':
			return gstSales(period!);
		case 'payments':
			return payments(period!);
		case 'stores':
			return storeList();
		case 'renewals':
			return renewals(period!, now);
	}
}
