/**
 * Plans merchants can buy (Billing → Plans). Editing a plan affects only new
 * payment requests: every subscription keeps its own copy of the plan's name,
 * length and price. A plan that has been sold can be retired but not deleted.
 */
import { and, asc, count, desc, eq, notExists, sql } from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import { plans, subscriptions } from '$lib/server/db/schema';
import { audit } from '$lib/server/platform-ops/audit';
import { MAX_PLAN_MONTHS, type Plan } from '$lib/plans';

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

/** The plans the onboarding form offers. */
export async function activePlans(): Promise<Plan[]> {
	return db
		.select({ id: plans.id, name: plans.name, months: plans.months, pricePaise: plans.pricePaise })
		.from(plans)
		.where(eq(plans.active, true))
		.orderBy(asc(plans.months), asc(plans.pricePaise));
}

export async function findActivePlan(id: string): Promise<Plan | null> {
	if (!UUID.test(id)) return null;
	const [row] = await db
		.select({ id: plans.id, name: plans.name, months: plans.months, pricePaise: plans.pricePaise })
		.from(plans)
		.where(and(eq(plans.id, id), eq(plans.active, true)))
		.limit(1);
	return row ?? null;
}

// ---------------------------------------------------------------------------
// The add / edit form
// ---------------------------------------------------------------------------

export type PlanInput = { name: string; months: number; pricePaise: number };
export type PlanValues = { name: string; months: string; price: string };
export type PlanErrors = Partial<Record<keyof PlanValues, string>>;

/** Rupees as typed ("13,500" or "13500.50") → paise, or null. */
function rupeesToPaise(raw: string): number | null {
	const clean = raw.replace(/[,\s₹]/g, '');
	if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
	return Math.round(Number(clean) * 100);
}

export function parsePlanForm(form: FormData) {
	const values: PlanValues = {
		name: String(form.get('name') ?? '').trim(),
		months: String(form.get('months') ?? '').trim(),
		price: String(form.get('price') ?? '').trim()
	};
	const errors: PlanErrors = {};
	if (values.name.length < 2 || values.name.length > 40)
		errors.name = 'Give the plan a name of 2–40 characters.';
	const months = Number(values.months);
	if (!Number.isInteger(months) || months < 1 || months > MAX_PLAN_MONTHS)
		errors.months = `Enter a whole number of months, 1 to ${MAX_PLAN_MONTHS}.`;
	const pricePaise = rupeesToPaise(values.price);
	if (!pricePaise) errors.price = 'Enter the price in rupees, before GST.';
	const input: PlanInput | null =
		Object.keys(errors).length || !pricePaise ? null : { name: values.name, months, pricePaise };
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
			before: { name: before.name, months: before.months, pricePaise: before.pricePaise },
			after: { ...input }
		}
	});
}

async function activeCount() {
	const [row] = await db.select({ n: count() }).from(plans).where(eq(plans.active, true));
	return row?.n ?? 0;
}

/** Retire (stop offering) or offer again. Keeps at least one plan on offer. */
export async function setPlanActive(id: string, active: boolean, actorId: string) {
	if (!UUID.test(id)) throw new PlanError('That plan no longer exists.');
	if (!active && (await activeCount()) <= 1)
		throw new PlanError('Keep at least one plan on offer, or no store can be onboarded.');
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

/** Only for a plan nothing was ever sold from; others are retired instead. */
export async function deletePlan(id: string, actorId: string) {
	if (!UUID.test(id)) throw new PlanError('That plan no longer exists.');
	const [plan] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
	if (!plan) return;
	if (plan.active && (await activeCount()) <= 1)
		throw new PlanError('Keep at least one plan on offer, or no store can be onboarded.');
	const [row] = await db
		.delete(plans)
		.where(
			and(
				eq(plans.id, id),
				notExists(
					db
						.select({ x: sql`1` })
						.from(subscriptions)
						.where(eq(subscriptions.planId, plans.id))
				)
			)
		)
		.returning({ name: plans.name });
	if (!row)
		throw new PlanError(
			'This plan has been sold, so it cannot be deleted. Use Stop offering instead.'
		);
	await audit({
		actorType: 'platform',
		actorId,
		action: 'plan.deleted',
		metadata: { name: row.name, months: plan.months, pricePaise: plan.pricePaise }
	});
}
