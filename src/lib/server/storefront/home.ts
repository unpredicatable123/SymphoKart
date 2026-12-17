/**
 * The storefront home page (Phase 5): the merchant's arrangement, and the
 * products each section shows. Every query is scoped by the store id from
 * the request's host.
 */
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories, products, storefrontHome } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { deleteObjects, publicUrl, putObject } from '$lib/server/storage/objects';
import { mainImages } from '$lib/server/commerce/images';
import { listStorefrontProducts, type ProductCard } from './catalog';
import {
	defaultHome,
	MAX_FEATURED,
	normaliseSections,
	type HomeContent,
	type SectionType
} from '$lib/storefront/home';
import type { ImageKind } from '$lib/commerce/images';

export async function getHome(storeId: string) {
	const [row] = await db
		.select()
		.from(storefrontHome)
		.where(eq(storefrontHome.storeId, storeId))
		.limit(1);
	if (!row) return { content: defaultHome(), heroImageUrl: null as string | null, saved: false };
	return {
		content: {
			announcement: row.announcement,
			heroTitle: row.heroTitle,
			heroSubtitle: row.heroSubtitle,
			heroButton: row.heroButton,
			sections: normaliseSections(row.sections)
		} satisfies HomeContent,
		heroImageUrl: row.heroImageKey ? publicUrl(row.heroImageKey) : null,
		saved: true
	};
}

/** Just the announcement bar text, for the storefront shell on every page. */
export async function homeAnnouncement(storeId: string): Promise<string | null> {
	const [row] = await db
		.select({ announcement: storefrontHome.announcement })
		.from(storefrontHome)
		.where(eq(storefrontHome.storeId, storeId))
		.limit(1);
	return row?.announcement ?? null;
}

export async function saveHome(storeId: string, actorId: string, content: HomeContent) {
	const values = {
		announcement: content.announcement,
		heroTitle: content.heroTitle,
		heroSubtitle: content.heroSubtitle,
		heroButton: content.heroButton,
		sections: content.sections,
		updatedAt: new Date()
	};
	await db.batch([
		db
			.insert(storefrontHome)
			.values({ storeId, ...values })
			.onConflictDoUpdate({ target: storefrontHome.storeId, set: values }),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'store.home_updated'
		})
	]);
}

/** Whether a product is in the home page's Featured products. */
export async function isFeatured(storeId: string, productId: string): Promise<boolean> {
	const { content } = await getHome(storeId);
	const featured = content.sections.find((sec) => sec.type === 'featured');
	return !!featured?.enabled && !!featured.productIds?.includes(productId);
}

/**
 * Ticks a product in or out of Featured products from the product form.
 * Featuring one switches the section on; the order stays as arranged in
 * Online store → Home page, with a new product added at the end.
 */
export async function setFeatured(
	storeId: string,
	actorId: string,
	productId: string,
	on: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
	const { content } = await getHome(storeId);
	const sections = content.sections.map((sec) => {
		if (sec.type !== 'featured') return sec;
		const ids = (sec.productIds ?? []).filter((id) => id !== productId);
		return on
			? { ...sec, enabled: true, productIds: [...ids, productId] }
			: { ...sec, productIds: ids };
	});
	const before = content.sections.find((sec) => sec.type === 'featured');
	const after = sections.find((sec) => sec.type === 'featured');
	const had = !!before?.enabled && !!before.productIds?.includes(productId);
	if (had === on && before?.productIds?.length === after?.productIds?.length) return { ok: true };
	if (on && (after?.productIds?.length ?? 0) > MAX_FEATURED)
		return {
			ok: false,
			error: `Featured products holds up to ${MAX_FEATURED}. Untick one first, or change them in Online store → Home page.`
		};
	await saveHome(storeId, actorId, { ...content, sections });
	return { ok: true };
}

async function currentHeroKey(storeId: string) {
	const [row] = await db
		.select({ key: storefrontHome.heroImageKey })
		.from(storefrontHome)
		.where(eq(storefrontHome.storeId, storeId))
		.limit(1);
	return row?.key ?? null;
}

/** Replaces the banner photo. The old file is deleted once the new one is saved. */
export async function setHeroImage(
	storeId: string,
	actorId: string,
	file: { bytes: Uint8Array<ArrayBuffer>; kind: ImageKind }
): Promise<{ ok: true } | { ok: false; error: string }> {
	const key = `stores/${storeId}/home/${crypto.randomUUID()}.${file.kind.ext}`;
	const old = await currentHeroKey(storeId);
	try {
		await putObject(key, file.bytes, file.kind.contentType);
		await db.batch([
			db
				.insert(storefrontHome)
				.values({ storeId, heroImageKey: key, sections: defaultHome().sections })
				.onConflictDoUpdate({
					target: storefrontHome.storeId,
					set: { heroImageKey: key, updatedAt: new Date() }
				}),
			auditInsert({ storeId, actorType: 'merchant', actorId, action: 'store.home_updated' })
		]);
	} catch (err) {
		await deleteObjects([key]);
		console.error(`[home] Banner upload for store ${storeId} failed:`, (err as Error).message);
		return { ok: false, error: 'The photo could not be uploaded. Please try again.' };
	}
	if (old) await deleteObjects([old]).catch(() => {});
	return { ok: true };
}

export async function removeHeroImage(storeId: string, actorId: string) {
	const old = await currentHeroKey(storeId);
	if (!old) return;
	await db.batch([
		db
			.update(storefrontHome)
			.set({ heroImageKey: null, updatedAt: new Date() })
			.where(eq(storefrontHome.storeId, storeId)),
		auditInsert({ storeId, actorType: 'merchant', actorId, action: 'store.home_updated' })
	]);
	await deleteObjects([old]).catch(() => {});
}

// ---------------------------------------------------------------------------
// What the storefront shows
// ---------------------------------------------------------------------------

export type CategoryTile = {
	id: string;
	name: string;
	slug: string;
	count: number;
	image: string | null;
};

/** Categories with active products, each with its newest product's photo. */
export async function categoryTiles(storeId: string, limit = 12): Promise<CategoryTile[]> {
	const rows = await db
		.select({
			id: categories.id,
			name: categories.name,
			slug: categories.slug,
			count: sql<number>`count(${products.id})::int`,
			coverProductId: sql<string>`(array_agg(${products.id} order by ${products.createdAt} desc))[1]`
		})
		.from(categories)
		.innerJoin(
			products,
			and(
				eq(products.storeId, categories.storeId),
				eq(products.categoryId, categories.id),
				eq(products.status, 'active')
			)
		)
		.where(eq(categories.storeId, storeId))
		.groupBy(categories.id)
		.orderBy(asc(categories.position), asc(categories.name))
		.limit(limit);
	const images = await mainImages(
		storeId,
		rows.map((r) => r.coverProductId)
	);
	return rows.map(({ coverProductId, ...r }) => ({
		...r,
		image: images.get(coverProductId) ?? null
	}));
}

/** Active products that sold in the last 90 days, most units first. */
async function bestSellerIds(storeId: string, limit: number): Promise<string[]> {
	const result = await db.execute(sql`
		select i.product_id
		from order_items i
		join orders o on o.store_id = i.store_id and o.id = i.order_id
		join products p on p.store_id = i.store_id and p.id = i.product_id and p.status = 'active'
		where i.store_id = ${storeId} and o.paid_at is not null
			and o.paid_at >= now() - interval '90 days'
		group by i.product_id
		having sum(i.quantity - i.refunded_quantity) > 0
		order by sum(i.quantity - i.refunded_quantity) desc
		limit ${limit}`);
	return (result.rows as { product_id: string }[]).map((r) => r.product_id);
}

export type RenderedSection =
	| {
			type: 'featured' | 'new' | 'bestsellers';
			title: string;
			products: ProductCard[];
			more: boolean;
	  }
	| { type: 'categories'; title: string; tiles: CategoryTile[] }
	| { type: 'about'; title: string; body: string };

/** The switched-on sections with their content; empty ones are left out. */
export async function renderHome(storeId: string, content: HomeContent, columns: number) {
	const rowSize = columns >= 5 ? 10 : columns === 3 ? 6 : 8;
	const out = await Promise.all(
		content.sections
			.filter((s) => s.enabled)
			.map(async (s): Promise<RenderedSection | null> => {
				const type: SectionType = s.type;
				if (type === 'categories') {
					const tiles = await categoryTiles(storeId);
					return tiles.length ? { type, title: s.title, tiles } : null;
				}
				if (type === 'about') return s.body ? { type, title: s.title, body: s.body } : null;
				if (type === 'featured') {
					const { cards } = await listStorefrontProducts(storeId, {
						productIds: s.productIds ?? [],
						limit: 12
					});
					return cards.length ? { type, title: s.title, products: cards, more: false } : null;
				}
				if (type === 'bestsellers') {
					const ids = await bestSellerIds(storeId, rowSize);
					if (!ids.length) return null;
					const { cards } = await listStorefrontProducts(storeId, {
						productIds: ids,
						limit: rowSize
					});
					return { type, title: s.title, products: cards, more: false };
				}
				const { cards, total } = await listStorefrontProducts(storeId, { limit: rowSize });
				return cards.length
					? { type, title: s.title, products: cards, more: total > cards.length }
					: null;
			})
	);
	return out.filter((s): s is RenderedSection => s !== null);
}

/** Active products for the Featured picker: name and main photo. */
export async function pickableProducts(storeId: string) {
	const rows = await db
		.select({ id: products.id, name: products.name, status: products.status })
		.from(products)
		.where(and(eq(products.storeId, storeId), sql`${products.status} <> 'archived'`))
		.orderBy(desc(products.createdAt))
		.limit(500);
	const images = await mainImages(
		storeId,
		rows.map((r) => r.id)
	);
	return rows.map((r) => ({ ...r, image: images.get(r.id) ?? null }));
}
