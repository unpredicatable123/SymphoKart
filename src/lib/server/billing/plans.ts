/**
 * Plans merchants can buy (Billing → Plans). Editing a plan affects only new
 * payment requests: every subscription keeps its own copy of the plan's name,
 * length, price, discount and GST, so any plan can be deleted.
 */
import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import { plans, subscriptions } from '$lib/server/db/schema';
import { audit } from '$lib/server/platform-ops/audit';
import { MAX_DISCOUNT_BP, MAX_GST_RATE_BP, MAX_PLAN_MONTHS, type Plan } from '$lib/plans';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PlanError extends Error {}

/** Every plan, offered first, with how many subscriptions were sold from it. */
export async function listPlans() {
	return db
		.select({
			id: plans.id,
			name: plans.name,
			months: plans.months,
			pricePaise: plans.pricePaise,
			gstRateBp: plans.gstRateBp,
			discountBp: plans.discountBp,
			active: plans.active,
			updatedAt: plans.updatedAt,
			sold: count(subscriptions.id),
			running: sql<number>`count(*) filter (where ${subscriptions.status} = 'active')`.mapWith(
				Number
			)
		})
		.from(plans)
		.leftJoin(subscriptions, eq(subscriptions.planId, plans.id))
		.groupBy(plans.id)
		.orderBy(desc(plans.active), asc(plans.months), asc(plans.pricePaise));
}

const PLAN_COLUMNS = {
	id: plans.id,
	name: plans.name,
	months: plans.months,
	pricePaise: plans.pricePaise,
	gstRateBp: plans.gstRateBp,
	discountBp: plans.discountBp
};

/** The plans the onboarding form offers. */
export async function activePlans(): Promise<Plan[]> {
	return db
		.select(PLAN_COLUMNS)
		.from(plans)
		.where(eq(plans.active, true))
		.orderBy(asc(plans.months), asc(plans.pricePaise));
}

export async function findActivePlan(id: string): Promise<Plan | null> {
	if (!UUID.test(id)) return null;
	const [row] = await db
		.select(PLAN_COLUMNS)
		.from(plans)
		.where(and(eq(plans.id, id), eq(plans.active, true)))
		.limit(1);
	return row ?? null;
}

// ---------------------------------------------------------------------------
// The add / edit form
// ---------------------------------------------------------------------------

export type PlanInput = {
	name: string;
	months: number;
	pricePaise: number;
	gstRateBp: number;
	discountBp: number;
};
export type PlanValues = {
	name: string;
	length: string;
	unit: string;
	price: string;
	gst: string;
	discount: string;
};
export type PlanErrors = Partial<Record<keyof PlanValues, string>>;

/** Rupees as typed ("13,500" or "13500.50") → paise, or null. */
function rupeesToPaise(raw: string): number | null {
	const clean = raw.replace(/[,\s₹]/g, '');
	if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
	return Math.round(Number(clean) * 100);
}

/** A percentage as typed ("18", "12.5", "10%") → basis points, or null. */
function percentToBp(raw: string, max: number): number | null {
	const clean = raw.replace(/[%\s]/g, '') || '0';
	if (!/^\d{1,2}(\.\d{1,2})?$/.test(clean)) return null;
	const bp = Math.round(Number(clean) * 100);
	return bp <= max ? bp : null;
}

export function parsePlanForm(form: FormData) {
	const field = (k: string) => String(form.get(k) ?? '').trim();
	const values: PlanValues = {
		name: field('name'),
		length: field('length'),
		unit: field('unit') === 'years' ? 'years' : 'months',
		price: field('price'),
		gst: field('gst'),
		discount: field('discount')
	};
	const errors: PlanErrors = {};
	if (values.name.length < 2 || values.name.length > 40)
		errors.name = 'Give the plan a name of 2–40 characters.';
	const length = Number(values.length);
	const months = values.unit === 'years' ? length * 12 : length;
	if (!Number.isInteger(length) || length < 1 || months > MAX_PLAN_MONTHS)
		errors.length = `Enter a whole number, up to ${MAX_PLAN_MONTHS} months (${MAX_PLAN_MONTHS / 12} years).`;
	const pricePaise = rupeesToPaise(values.price);
	if (!pricePaise) errors.price = 'Enter the price in rupees, before GST.';
	const gstRateBp = percentToBp(values.gst, MAX_GST_RATE_BP);
	if (gstRateBp === null) errors.gst = `Enter GST from 0 to ${MAX_GST_RATE_BP / 100}%.`;
	const discountBp = percentToBp(values.discount, MAX_DISCOUNT_BP);
	if (discountBp === null)
		errors.discount = `Enter a discount from 0 to ${MAX_DISCOUNT_BP / 100}%.`;
	const input: PlanInput | null =
		Object.keys(errors).length || !pricePaise || gstRateBp === null || discountBp === null
			? null
			: { name: values.name, months, pricePaise, gstRateBp, discountBp };
	return { values, errors, input };
}

const NAME_TAKEN = 'Another plan already has this name.';

export async function createPlan(input: PlanInput, actorId: string) {
	try {
		const [row] = await db.insert(plans).values(input).returning({ id: plans.id });
		await audit({
			actorType: 'platform',
			actorId,
			action: 'plan.created',
			metadata: { ...input }
		});
		return row!;
	} catch (err) {
		if (isUniqueViolation(err, 'plans_name_key')) throw new PlanError(NAME_TAKEN);
		throw err;
	}
}

export async function updatePlan(id: string, input: PlanInput, actorId: string) {
	if (!UUID.test(id)) throw new PlanError('That plan no longer exists.');
	const [before] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
	if (!before) throw new PlanError('That plan no longer exists.');
	try {
		await db
			.update(plans)
			.set({ ...input, updatedAt: new Date() })
			.where(eq(plans.id, id));
	} catch (err) {
		if (isUniqueViolation(err, 'plans_name_key')) throw new PlanError(NAME_TAKEN);
		throw err;
	}
	await audit({
		actorType: 'platform',
		actorId,
		action: 'plan.updated',
		metadata: {
			planId: id,
			before: {
				name: before.name,
				months: before.months,
				pricePaise: before.pricePaise,
				gstRateBp: before.gstRateBp,
				discountBp: before.discountBp
			},
			after: { ...input }
		}
	});
}

async function activeCount() {
	const [row] = await db.select({ n: count() }).from(plans).where(eq(plans.active, true));
	return row?.n ?? 0;
}

/**
 * Suspends a plan (no longer offered at signup, onboarding or renewal) or
 * activates it again. Stores already on it keep their subscription. One plan
 * always stays active, or no store could be onboarded.
 */
export async function setPlanActive(id: string, active: boolean, actorId: string) {
	if (!UUID.test(id)) throw new PlanError('That plan no longer exists.');
	if (!active && (await activeCount()) <= 1)
		throw new PlanError(
			'This is the only plan switched on. Add a plan or switch another on first.'
		);
	const [row] = await db
		.update(plans)
		.set({ active, updatedAt: new Date() })
		.where(and(eq(plans.id, id), eq(plans.active, !active)))
		.returning({ name: plans.name });
	if (!row) return;
	await audit({
		actorType: 'platform',
		actorId,
		action: active ? 'plan.restored' : 'plan.retired',
		metadata: { planId: id, name: row.name }
	});
}

/**
 * Deletes any plan. Subscriptions sold from it keep their own copy of its
 * name, length and price (their plan link becomes empty). The last plan on
 * offer stays, or no store could be onboarded.
 */
export async function deletePlan(id: string, actorId: string) {
	if (!UUID.test(id)) throw new PlanError('That plan no longer exists.');
	const [plan] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
	if (!plan) return;
	if (plan.active && (await activeCount()) <= 1)
		throw new PlanError('This is the only plan on offer. Add another plan before deleting it.');
	const [row] = await db.delete(plans).where(eq(plans.id, id)).returning({ name: plans.name });
	if (!row) return;
	await audit({
		actorType: 'platform',
		actorId,
		action: 'plan.deleted',
		metadata: { name: row.name, months: plan.months, pricePaise: plan.pricePaise }
	});
}
