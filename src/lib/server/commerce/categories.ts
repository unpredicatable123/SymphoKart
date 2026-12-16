/**
 * Product categories for one store. Every query is scoped by store_id,
 * taken from locals.store (core rules 1 and 2).
 */
import { and, asc, count, eq, ne } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories, products } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { slugify } from '$lib/tenant/host';

export async function listCategories(storeId: string) {
	return db
		.select({
			id: categories.id,
			name: categories.name,
			slug: categories.slug,
			productCount: count(products.id)
		})
		.from(categories)
		.leftJoin(
			products,
			and(eq(products.storeId, categories.storeId), eq(products.categoryId, categories.id))
		)
		.where(eq(categories.storeId, storeId))
		.groupBy(categories.id)
		.orderBy(asc(categories.position), asc(categories.name));
}

/** Just id and name, for pickers. */
export async function categoryOptions(storeId: string) {
	return db
		.select({ id: categories.id, name: categories.name })
		.from(categories)
		.where(eq(categories.storeId, storeId))
		.orderBy(asc(categories.position), asc(categories.name));
}

export function categoryNameProblem(name: string): string | null {
	if (name.length < 2) return 'Enter a category name.';
	if (name.length > 60) return 'Keep it under 60 characters.';
	if (!slugify(name)) return 'Use letters or numbers in the name.';
	return null;
}

async function slugTaken(storeId: string, slug: string, exceptId?: string) {
	const [row] = await db
		.select({ id: categories.id })
		.from(categories)
		.where(
			and(
				eq(categories.storeId, storeId),
				eq(categories.slug, slug),
				exceptId ? ne(categories.id, exceptId) : undefined
			)
		)
		.limit(1);
	return !!row;
}

export async function createCategory(storeId: string, actorId: string, name: string) {
	const slug = slugify(name);
	if (await slugTaken(storeId, slug))
		return { ok: false as const, error: 'You already have a category with this name.' };
	const id = crypto.randomUUID();
	await db.batch([
		db.insert(categories).values({ id, storeId, name, slug }),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'catalog.category_created',
			metadata: { name }
		})
	]);
	return { ok: true as const, id };
}

export async function renameCategory(storeId: string, actorId: string, id: string, name: string) {
	const slug = slugify(name);
	if (await slugTaken(storeId, slug, id))
		return { ok: false as const, error: 'You already have a category with this name.' };
	const updated = await db
		.update(categories)
		.set({ name, slug })
		.where(and(eq(categories.storeId, storeId), eq(categories.id, id)))
		.returning({ id: categories.id });
	if (!updated.length) return { ok: false as const, error: 'That category no longer exists.' };
	await auditInsert({
		storeId,
		actorType: 'merchant',
		actorId,
		action: 'catalog.category_renamed',
		metadata: { name }
	});
	return { ok: true as const };
}

/** Deletes the category; its products stay, without a category. */
export async function deleteCategory(storeId: string, actorId: string, id: string) {
	await db.batch([
		db
			.update(products)
			.set({ categoryId: null })
			.where(and(eq(products.storeId, storeId), eq(products.categoryId, id))),
		db.delete(categories).where(and(eq(categories.storeId, storeId), eq(categories.id, id))),
		auditInsert({ storeId, actorType: 'merchant', actorId, action: 'catalog.category_deleted' })
	]);
}
