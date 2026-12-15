/**
 * What shoppers can see: active products of the store resolved from the
 * host. Drafts and archived products never appear, and every query is
 * scoped by store_id (core rule 1).
 */
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories, products, productVariants } from '$lib/server/db/schema-store';
import { listImages, mainImages } from '$lib/server/commerce/images';
import { getProfile } from '$lib/server/tenant/profile';

export const STOREFRONT_PAGE_SIZE = 24;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

export type ProductCard = {
	id: string;
	slug: string;
	name: string;
	image: string | null;
	minPrice: number;
	maxPrice: number;
	/** Highest MRP among variants priced at the minimum, to show a saving. */
	mrp: number | null;
	inStock: boolean;
};

/** Categories that have at least one product a shopper can buy. */
export async function storefrontCategories(storeId: string) {
	return db
		.select({ id: categories.id, name: categories.name, slug: categories.slug })
		.from(categories)
		.where(
			and(
				eq(categories.storeId, storeId),
				sql`exists (select 1 from ${products} p where p.store_id = ${categories.storeId} and p.category_id = ${categories.id} and p.status = 'active')`
			)
		)
		.orderBy(asc(categories.position), asc(categories.name));
}

export async function listStorefrontProducts(
	storeId: string,
	f: { q?: string; categoryId?: string | null; page?: number; limit?: number } = {}
) {
	const where: (SQL | undefined)[] = [eq(products.storeId, storeId), eq(products.status, 'active')];
	if (f.categoryId) where.push(eq(products.categoryId, f.categoryId));
	if (f.q) {
		const pattern = like(f.q);
		where.push(
			or(
				ilike(products.name, pattern),
				ilike(products.description, pattern),
				sql`${f.q.toLowerCase()} = any (select lower(t) from unnest(${products.tags}) t)`
			)
		);
	}
	const limit = f.limit ?? STOREFRONT_PAGE_SIZE;
	const page = Math.max(1, f.page ?? 1);

	const [rows, [total]] = await Promise.all([
		db
			.select({
				id: products.id,
				slug: products.slug,
				name: products.name,
				minPrice: sql<number>`min(${productVariants.pricePaise})`.mapWith(Number),
				maxPrice: sql<number>`max(${productVariants.pricePaise})`.mapWith(Number),
				mrp: sql<number | null>`max(${productVariants.mrpPaise})`.mapWith(Number),
				inStock: sql<boolean>`bool_or(not ${productVariants.trackInventory} or ${productVariants.stock} > 0)`
			})
			.from(products)
			.innerJoin(
				productVariants,
				and(
					eq(productVariants.storeId, products.storeId),
					eq(productVariants.productId, products.id)
				)
			)
			.where(and(...where))
			.groupBy(products.id)
			.orderBy(desc(products.createdAt))
			.limit(limit)
			.offset((page - 1) * limit),
		db
			.select({ n: count() })
			.from(products)
			.where(and(...where))
	]);

	const images = await mainImages(
		storeId,
		rows.map((r) => r.id)
	);
	const cards: ProductCard[] = rows.map((r) => ({
		...r,
		mrp: r.mrp && r.mrp > r.minPrice ? r.mrp : null,
		image: images.get(r.id) ?? null
	}));
	return { cards, total: total?.n ?? 0, page, pageSize: limit };
}

export async function findCategoryBySlug(storeId: string, slug: string) {
	const [row] = await db
		.select({ id: categories.id, name: categories.name, slug: categories.slug })
		.from(categories)
		.where(and(eq(categories.storeId, storeId), eq(categories.slug, slug)))
		.limit(1);
	return row ?? null;
}

export async function getStorefrontProduct(storeId: string, slug: string) {
	const [product] = await db
		.select({
			id: products.id,
			slug: products.slug,
			name: products.name,
			description: products.description,
			options: products.options,
			moq: products.moq,
			gstRateBp: products.gstRateBp,
			categoryName: categories.name,
			categorySlug: categories.slug
		})
		.from(products)
		.leftJoin(
			categories,
			and(eq(categories.storeId, products.storeId), eq(categories.id, products.categoryId))
		)
		.where(
			and(eq(products.storeId, storeId), eq(products.slug, slug), eq(products.status, 'active'))
		)
		.limit(1);
	if (!product) return null;

	const [variants, images] = await Promise.all([
		db
			.select({
				id: productVariants.id,
				optionValues: productVariants.optionValues,
				pricePaise: productVariants.pricePaise,
				mrpPaise: productVariants.mrpPaise,
				// Shoppers see only whether it can be bought, not the exact count.
				available: sql<boolean>`not ${productVariants.trackInventory} or ${productVariants.stock} > 0`,
				maxQuantity: sql<
					number | null
				>`case when ${productVariants.trackInventory} then ${productVariants.stock} end`
			})
			.from(productVariants)
			.where(and(eq(productVariants.storeId, storeId), eq(productVariants.productId, product.id)))
			.orderBy(asc(productVariants.position)),
		listImages(storeId, product.id)
	]);
	return { product, variants, images };
}

/** Store details for the storefront shell and pricing rules. Never includes secrets. */
export function settingsFromProfile(p: Awaited<ReturnType<typeof getProfile>>) {
	return {
		pricesIncludeGst: p?.pricesIncludeGst ?? true,
		gstRegistered: p?.gstRegistered ?? false,
		stateCode: p?.stateCode ?? null,
		shippingFeePaise: p?.shippingFeePaise ?? 0,
		freeShippingOverPaise: p?.freeShippingOverPaise ?? null,
		supportEmail: p?.supportEmail ?? null,
		phone: p?.phone ?? null,
		legalName: p?.legalName ?? null,
		city: p?.city ?? null,
		theme: p?.theme ?? 'lotus'
	};
}

export async function storefrontSettings(storeId: string) {
	return settingsFromProfile(await getProfile(storeId));
}

export type StorefrontSettings = Awaited<ReturnType<typeof storefrontSettings>>;
