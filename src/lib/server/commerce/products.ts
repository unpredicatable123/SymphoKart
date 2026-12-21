/**
 * Products, variants and stock for one store. Every query is scoped by
 * store_id taken from locals.store (core rules 1 and 2); ids from the
 * browser are only ever used together with that store id.
 */
import {
	and,
	asc,
	count,
	desc,
	eq,
	ilike,
	inArray,
	notInArray,
	or,
	sql,
	type SQL
} from 'drizzle-orm';
import { db, isUniqueViolation } from '$lib/server/db';
import { categories, products, productVariants } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { deleteObjects } from '$lib/server/storage/objects';
import { productImageKeys } from './images';
import type { ProductClean, ProductErrors, ProductStatus } from '$lib/commerce/product-input';

export const LOW_STOCK = 5;
export const PAGE_SIZE = 25;

/** Escape % and _ so a search for "50%" means exactly that. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export type ProductFilter = {
	q?: string;
	status?: ProductStatus | null;
	categoryId?: string | null;
	page?: number;
};

export async function listProducts(storeId: string, f: ProductFilter = {}) {
	const where: (SQL | undefined)[] = [eq(products.storeId, storeId)];
	if (f.status) where.push(eq(products.status, f.status));
	if (f.categoryId) where.push(eq(products.categoryId, f.categoryId));
	if (f.q) {
		const pattern = like(f.q);
		where.push(
			or(
				ilike(products.name, pattern),
				sql`exists (select 1 from ${productVariants} sv where sv.store_id = ${products.storeId} and sv.product_id = ${products.id} and sv.sku ilike ${pattern})`
			)
		);
	}
	const page = Math.max(1, f.page ?? 1);

	const [rows, [total]] = await Promise.all([
		db
			.select({
				id: products.id,
				name: products.name,
				status: products.status,
				updatedAt: products.updatedAt,
				categoryName: categories.name,
				variantCount: count(productVariants.id),
				minPrice: sql<number | null>`min(${productVariants.pricePaise})`.mapWith(Number),
				maxPrice: sql<number | null>`max(${productVariants.pricePaise})`.mapWith(Number),
				stock:
					sql<number>`coalesce(sum(${productVariants.stock}) filter (where ${productVariants.trackInventory}), 0)`.mapWith(
						Number
					),
				untracked: sql<boolean>`coalesce(bool_or(not ${productVariants.trackInventory}), false)`
			})
			.from(products)
			.leftJoin(
				categories,
				and(eq(categories.storeId, products.storeId), eq(categories.id, products.categoryId))
			)
			.leftJoin(
				productVariants,
				and(
					eq(productVariants.storeId, products.storeId),
					eq(productVariants.productId, products.id)
				)
			)
			.where(and(...where))
			.groupBy(products.id, categories.name)
			.orderBy(desc(products.updatedAt))
			.limit(PAGE_SIZE)
			.offset((page - 1) * PAGE_SIZE),
		db
			.select({ n: count() })
			.from(products)
			.where(and(...where))
	]);

	return { rows, total: total?.n ?? 0, page, pageSize: PAGE_SIZE };
}

export async function getProduct(storeId: string, id: string) {
	const [product] = await db
		.select()
		.from(products)
		.where(and(eq(products.storeId, storeId), eq(products.id, id)))
		.limit(1);
	if (!product) return null;
	const variants = await db
		.select()
		.from(productVariants)
		.where(and(eq(productVariants.storeId, storeId), eq(productVariants.productId, id)))
		.orderBy(asc(productVariants.position));
	return { product, variants };
}

/** Counts for the merchant home page. */
export async function catalogSummary(storeId: string) {
	const [[p], [v]] = await Promise.all([
		db
			.select({
				total: count(),
				active: sql<number>`count(*) filter (where ${products.status} = 'active')`.mapWith(Number)
			})
			.from(products)
			.where(eq(products.storeId, storeId)),
		db
			.select({
				out: sql<number>`count(*) filter (where ${productVariants.trackInventory} and ${productVariants.stock} <= 0)`.mapWith(
					Number
				),
				low: sql<number>`count(*) filter (where ${productVariants.trackInventory} and ${productVariants.stock} between 1 and ${LOW_STOCK})`.mapWith(
					Number
				)
			})
			.from(productVariants)
			.innerJoin(
				products,
				and(
					eq(products.storeId, productVariants.storeId),
					eq(products.id, productVariants.productId)
				)
			)
			// Drafts and archived products are not on sale, so they cannot run out.
			.where(and(eq(productVariants.storeId, storeId), eq(products.status, 'active')))
	]);
	return {
		products: p?.total ?? 0,
		active: p?.active ?? 0,
		outOfStock: v?.out ?? 0,
		lowStock: v?.low ?? 0
	};
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

type SaveResult = { ok: true; id: string } | { ok: false; errors: ProductErrors };

async function categoryBelongs(storeId: string, categoryId: string) {
	const [row] = await db
		.select({ id: categories.id })
		.from(categories)
		.where(and(eq(categories.storeId, storeId), eq(categories.id, categoryId)))
		.limit(1);
	return !!row;
}

/** SKUs already used by another product in this store. */
async function skuClashes(storeId: string, skus: string[], productId: string | null) {
	if (!skus.length) return new Set<string>();
	const rows = await db
		.select({ sku: productVariants.sku })
		.from(productVariants)
		.where(
			and(
				eq(productVariants.storeId, storeId),
				inArray(
					sql`lower(${productVariants.sku})`,
					skus.map((s) => s.toLowerCase())
				),
				productId ? sql`${productVariants.productId} <> ${productId}` : undefined
			)
		);
	return new Set(rows.map((r) => r.sku.toLowerCase()));
}

/** The slug, or slug-2, slug-3… if another product in the store has it. */
async function freeSlug(storeId: string, slug: string, productId: string | null) {
	const rows = await db
		.select({ slug: products.slug })
		.from(products)
		.where(
			and(
				eq(products.storeId, storeId),
				or(eq(products.slug, slug), ilike(products.slug, `${like(slug).slice(1, -1)}-%`)),
				productId ? sql`${products.id} <> ${productId}` : undefined
			)
		);
	const taken = new Set(rows.map((r) => r.slug));
	if (!taken.has(slug)) return slug;
	for (let n = 2; ; n++) if (!taken.has(`${slug}-${n}`)) return `${slug}-${n}`;
}

export async function saveProduct(
	storeId: string,
	actorId: string,
	productId: string | null,
	p: ProductClean
): Promise<SaveResult> {
	if (p.categoryId && !(await categoryBelongs(storeId, p.categoryId))) {
		return { ok: false, errors: { categoryId: 'Choose a category from the list.' } };
	}

	const clashes = await skuClashes(
		storeId,
		p.variants.map((v) => v.sku),
		productId
	);
	if (clashes.size) {
		const variants: NonNullable<ProductErrors['variants']> = {};
		p.variants.forEach((v, i) => {
			if (clashes.has(v.sku.toLowerCase()))
				variants[i] = { sku: 'Another product already uses this SKU.' };
		});
		return { ok: false, errors: { variants } };
	}

	const slug = await freeSlug(storeId, p.slug, productId);
	const now = new Date();
	const fields = {
		name: p.name,
		slug,
		description: p.description,
		status: p.status,
		categoryId: p.categoryId,
		hsnSac: p.hsnSac,
		gstRateBp: p.gstRateBp,
		tags: p.tags,
		options: p.options,
		moq: p.moq,
		seoTitle: p.seoTitle,
		seoDescription: p.seoDescription,
		updatedAt: now
	};
	const variantFields = (v: ProductClean['variants'][number]) => ({
		sku: v.sku,
		optionValues: v.optionValues,
		pricePaise: v.pricePaise,
		mrpPaise: v.mrpPaise,
		stock: v.stock,
		trackInventory: v.trackInventory,
		position: v.position,
		updatedAt: now
	});

	try {
		if (!productId) {
			const id = crypto.randomUUID();
			await db.batch([
				db.insert(products).values({ id, storeId, ...fields }),
				db
					.insert(productVariants)
					.values(p.variants.map((v) => ({ storeId, productId: id, ...variantFields(v) }))),
				auditInsert({
					storeId,
					actorType: 'merchant',
					actorId,
					action: 'catalog.product_created',
					metadata: { productId: id, name: p.name }
				})
			]);
			return { ok: true, id };
		}

		const [found] = await db
			.select({ id: products.id })
			.from(products)
			.where(and(eq(products.storeId, storeId), eq(products.id, productId)))
			.limit(1);
		if (!found) return { ok: false, errors: { form: 'This product no longer exists.' } };

		// Existing variant ids of this product in this store: anything else is new.
		const existing = await db
			.select({ id: productVariants.id })
			.from(productVariants)
			.where(and(eq(productVariants.storeId, storeId), eq(productVariants.productId, productId)));
		const existingIds = new Set(existing.map((r) => r.id));
		const kept = p.variants.filter((v) => v.id && existingIds.has(v.id));
		const added = p.variants.filter((v) => !v.id || !existingIds.has(v.id));
		const keptIds = kept.map((v) => v.id!);

		// One transaction: the product and all its variants change together.
		await db.batch([
			db
				.update(products)
				.set(fields)
				.where(and(eq(products.storeId, storeId), eq(products.id, productId))),
			db
				.delete(productVariants)
				.where(
					and(
						eq(productVariants.storeId, storeId),
						eq(productVariants.productId, productId),
						keptIds.length ? notInArray(productVariants.id, keptIds) : undefined
					)
				),
			...kept.map((v) =>
				db
					.update(productVariants)
					.set(variantFields(v))
					.where(
						and(
							eq(productVariants.storeId, storeId),
							eq(productVariants.productId, productId),
							eq(productVariants.id, v.id!)
						)
					)
			),
			...(added.length
				? [
						db
							.insert(productVariants)
							.values(added.map((v) => ({ storeId, productId, ...variantFields(v) })))
					]
				: []),
			auditInsert({
				storeId,
				actorType: 'merchant',
				actorId,
				action: 'catalog.product_updated',
				metadata: { productId, name: p.name }
			})
		]);
		return { ok: true, id: productId };
	} catch (err) {
		if (isUniqueViolation(err, 'product_variants_store_sku_key')) {
			return {
				ok: false,
				errors: {
					form: 'Two variants ended up with the same SKU. Give each variant its own SKU and save again.'
				}
			};
		}
		throw err;
	}
}

export async function setProductStatus(
	storeId: string,
	actorId: string,
	id: string,
	status: ProductStatus
) {
	await db.batch([
		db
			.update(products)
			.set({ status, updatedAt: new Date() })
			.where(and(eq(products.storeId, storeId), eq(products.id, id))),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'catalog.product_status',
			metadata: { productId: id, status }
		})
	]);
}

export async function deleteProduct(storeId: string, actorId: string, id: string) {
	const [row] = await db
		.select({ name: products.name })
		.from(products)
		.where(and(eq(products.storeId, storeId), eq(products.id, id)))
		.limit(1);
	if (!row) return;
	const imageKeys = await productImageKeys(storeId, id);
	await db.batch([
		// Variants and image rows go with it (composite foreign keys, on delete cascade).
		db.delete(products).where(and(eq(products.storeId, storeId), eq(products.id, id))),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'catalog.product_deleted',
			metadata: { name: row.name }
		})
	]);
	await deleteObjects(imageKeys);
}

// ---------------------------------------------------------------------------
// Inventory: stock per variant
// ---------------------------------------------------------------------------

export type StockFilter = 'all' | 'low' | 'out';

export async function listInventory(
	storeId: string,
	f: { q?: string; filter?: StockFilter; page?: number }
) {
	const where: (SQL | undefined)[] = [
		eq(productVariants.storeId, storeId),
		sql`${products.status} <> 'archived'`
	];
	if (f.filter === 'low')
		where.push(
			sql`${productVariants.trackInventory} and ${productVariants.stock} between 1 and ${LOW_STOCK}`
		);
	if (f.filter === 'out')
		where.push(sql`${productVariants.trackInventory} and ${productVariants.stock} <= 0`);
	if (f.q) {
		const pattern = like(f.q);
		where.push(or(ilike(products.name, pattern), ilike(productVariants.sku, pattern)));
	}
	const page = Math.max(1, f.page ?? 1);
	const join = and(
		eq(products.storeId, productVariants.storeId),
		eq(products.id, productVariants.productId)
	);

	const [rows, [total]] = await Promise.all([
		db
			.select({
				id: productVariants.id,
				productId: products.id,
				productName: products.name,
				options: products.options,
				optionValues: productVariants.optionValues,
				sku: productVariants.sku,
				stock: productVariants.stock,
				trackInventory: productVariants.trackInventory
			})
			.from(productVariants)
			.innerJoin(products, join)
			.where(and(...where))
			.orderBy(asc(products.name), asc(productVariants.position))
			.limit(PAGE_SIZE)
			.offset((page - 1) * PAGE_SIZE),
		db
			.select({ n: count() })
			.from(productVariants)
			.innerJoin(products, join)
			.where(and(...where))
	]);
	return { rows, total: total?.n ?? 0, page, pageSize: PAGE_SIZE };
}

/** Sets stock for several variants at once. Ids not in this store are ignored. */
export async function setStock(
	storeId: string,
	actorId: string,
	updates: { id: string; stock: number }[]
) {
	if (!updates.length) return;
	const now = new Date();
	await db.batch([
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'catalog.stock_updated',
			metadata: { variants: updates.length }
		}),
		...updates.map((u) =>
			db
				.update(productVariants)
				.set({ stock: u.stock, updatedAt: now })
				.where(and(eq(productVariants.storeId, storeId), eq(productVariants.id, u.id)))
		)
	]);
}

/**
 * The HSN/SAC codes this store already uses: the GST rate of each (its latest
 * product wins), so a new product with the same code gets the same rate, and
 * the codes in each category, to suggest for a new product in it.
 */
export async function hsnInUse(storeId: string): Promise<{
	rates: Record<string, number>;
	byCategory: Record<string, string[]>;
}> {
	const rows = await db
		.select({
			code: products.hsnSac,
			rateBp: products.gstRateBp,
			categoryId: products.categoryId
		})
		.from(products)
		.where(eq(products.storeId, storeId))
		.orderBy(desc(products.updatedAt))
		.limit(2000);
	const rates: Record<string, number> = {};
	const byCategory: Record<string, string[]> = {};
	for (const r of rows) {
		if (!r.code) continue;
		if (!(r.code in rates)) rates[r.code] = r.rateBp;
		if (r.categoryId) {
			const list = (byCategory[r.categoryId] ??= []);
			if (!list.includes(r.code) && list.length < 3) list.push(r.code);
		}
	}
	return { rates, byCategory };
}
