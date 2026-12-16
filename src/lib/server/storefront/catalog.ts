/**
 * What shoppers can see: active products of the store resolved from the
 * host. Drafts and archived products never appear, and every query is
 * scoped by store_id (core rule 1).
 */
import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories, products, productVariants } from '$lib/server/db/schema-store';
import { cardImages, listImages } from '$lib/server/commerce/images';
import { getProfile } from '$lib/server/tenant/profile';
import { publicUrl } from '$lib/server/storage/objects';
import type { Sort } from '$lib/storefront/browse';

export const STOREFRONT_PAGE_SIZE = 24;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

export type ProductCard = {
	id: string;
	slug: string;
	name: string;
	image: string | null;
	/** The second photo, shown when the shopper hovers the card. */
	hoverImage: string | null;
	minPrice: number;
	maxPrice: number;
	/** Highest MRP among variants priced at the minimum, to show a saving. */
	mrp: number | null;
	inStock: boolean;
	/** Average of visible reviews, or null when there are none. */
	rating: number | null;
	reviewCount: number;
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

export type ListFilters = {
	q?: string;
	categoryId?: string | null;
	sort?: Sort;
	minPaise?: number | null;
	maxPaise?: number | null;
	inStock?: boolean;
	onSale?: boolean;
	/** Only these products, in this order (home page "Featured"). */
	productIds?: string[];
	page?: number;
	limit?: number;
};

/** Units sold in the last 90 days, after refunds, for "Best selling". */
const unitsSold = sql<number>`(
	select coalesce(sum(i.quantity - i.refunded_quantity), 0)
	from order_items i
	join orders o on o.store_id = i.store_id and o.id = i.order_id
	where i.store_id = "products"."store_id" and i.product_id = "products"."id"
		and o.paid_at is not null and o.paid_at >= now() - interval '90 days'
)`;

/** Visible reviews of the product, for cards and the "Top rated" sort. */
const reviewAverage = sql<number | null>`(
	select round(avg(r.rating)::numeric, 1)
	from product_reviews r
	where r.store_id = "products"."store_id" and r.product_id = "products"."id" and r.hidden_at is null
)`;
const reviewCount = sql<number>`(
	select count(*)
	from product_reviews r
	where r.store_id = "products"."store_id" and r.product_id = "products"."id" and r.hidden_at is null
)`;

export async function listStorefrontProducts(storeId: string, f: ListFilters = {}) {
	const where: (SQL | undefined)[] = [eq(products.storeId, storeId), eq(products.status, 'active')];
	if (f.categoryId) where.push(eq(products.categoryId, f.categoryId));
	if (f.productIds) {
		if (!f.productIds.length) return { cards: [], total: 0, page: 1, pageSize: 0 };
		where.push(inArray(products.id, f.productIds));
	}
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

	// Price, stock and sale are about a product's variants, so they filter the groups.
	const minPrice = sql<number>`min(${productVariants.pricePaise})`;
	const having: SQL[] = [];
	if (f.minPaise != null) having.push(sql`${minPrice} >= ${f.minPaise}`);
	if (f.maxPaise != null) having.push(sql`${minPrice} <= ${f.maxPaise}`);
	if (f.inStock)
		having.push(
			sql`bool_or(not ${productVariants.trackInventory} or ${productVariants.stock} > 0)`
		);
	if (f.onSale)
		having.push(
			sql`bool_or(${productVariants.mrpPaise} is not null and ${productVariants.mrpPaise} > ${productVariants.pricePaise})`
		);

	const order = {
		new: [desc(products.createdAt)],
		popular: [desc(unitsSold), desc(products.createdAt)],
		rating: [sql`${reviewAverage} desc nulls last`, desc(reviewCount), desc(products.createdAt)],
		'price-asc': [asc(minPrice), asc(products.name)],
		'price-desc': [desc(minPrice), asc(products.name)],
		name: [asc(sql`lower(${products.name})`)]
	}[f.sort ?? 'new'];

	const limit = f.limit ?? STOREFRONT_PAGE_SIZE;
	const page = Math.max(1, f.page ?? 1);

	const grouped = () =>
		db
			.select({
				id: products.id,
				slug: products.slug,
				name: products.name,
				minPrice: minPrice.mapWith(Number),
				maxPrice: sql<number>`max(${productVariants.pricePaise})`.mapWith(Number),
				mrp: sql<number | null>`max(${productVariants.mrpPaise})`.mapWith(Number),
				inStock: sql<boolean>`bool_or(not ${productVariants.trackInventory} or ${productVariants.stock} > 0)`,
				rating: reviewAverage.mapWith((v) => (v == null ? null : Number(v))),
				reviewCount: reviewCount.mapWith(Number)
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
			.having(having.length ? and(...having) : undefined);

	const [rows, [total]] = await Promise.all([
		grouped()
			.orderBy(...order)
			.limit(limit)
			.offset((page - 1) * limit),
		db.select({ n: count() }).from(grouped().as('matching'))
	]);

	// Featured products keep the merchant's order.
	if (f.productIds) {
		const at = new Map(f.productIds.map((id, i) => [id, i]));
		rows.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
	}

	const images = await cardImages(
		storeId,
		rows.map((r) => r.id)
	);
	const cards: ProductCard[] = rows.map((r) => ({
		...r,
		mrp: r.mrp && r.mrp > r.minPrice ? r.mrp : null,
		image: images.get(r.id)?.main ?? null,
		hoverImage: images.get(r.id)?.hover ?? null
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
			seoTitle: products.seoTitle,
			seoDescription: products.seoDescription,
			options: products.options,
			moq: products.moq,
			gstRateBp: products.gstRateBp,
			categoryId: products.categoryId,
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

/**
 * "You may also like" on a product page: other active products from the same
 * category, topped up with the newest products when the category is small.
 */
export async function relatedProducts(
	storeId: string,
	productId: string,
	categoryId: string | null,
	limit = 8
): Promise<ProductCard[]> {
	const sameCategory = categoryId
		? (await listStorefrontProducts(storeId, { categoryId, sort: 'popular', limit: limit + 1 }))
				.cards
		: [];
	let cards = sameCategory.filter((c) => c.id !== productId);
	if (cards.length < limit) {
		const newest = (await listStorefrontProducts(storeId, { sort: 'new', limit: limit + 1 })).cards;
		const have = new Set(cards.map((c) => c.id));
		cards = [...cards, ...newest.filter((c) => c.id !== productId && !have.has(c.id))];
	}
	return cards.slice(0, limit);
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
		returnWindowDays: p?.returnWindowDays ?? 7,
		theme: p?.theme ?? 'lotus',
		logoUrl: p?.logoKey ? publicUrl(p.logoKey) : null,
		logoWithName: p?.logoWithName ?? true
	};
}

export async function storefrontSettings(storeId: string) {
	return settingsFromProfile(await getProfile(storeId));
}

export type StorefrontSettings = Awaited<ReturnType<typeof storefrontSettings>>;
