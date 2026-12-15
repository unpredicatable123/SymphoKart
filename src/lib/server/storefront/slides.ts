/**
 * Banner slides on the storefront home page (Phase 5). The merchant adds up
 * to five in Storefront → Home page; a store without any gets slides built
 * from its banner, products on sale and categories. Every query is scoped by
 * the store id from the request's host, and photos live under the store's own
 * folder in R2.
 */
import { and, asc, eq, inArray, max } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories, products, storefrontSlides } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { deleteObjects, publicUrl, putObject } from '$lib/server/storage/objects';
import { listStorefrontProducts } from './catalog';
import { categoryTiles } from './home';
import {
	MAX_SLIDES,
	parseSlideLink,
	type SlideFields,
	type StorefrontSlide
} from '$lib/storefront/slides';
import type { ImageKind } from '$lib/commerce/images';

type Photo = { bytes: Uint8Array<ArrayBuffer>; kind: ImageKind };
type Result = { ok: true } | { ok: false; error: string };

const audit = (storeId: string, actorId: string) =>
	auditInsert({ storeId, actorType: 'merchant', actorId, action: 'store.home_updated' });

/** The store's slides for the editor, in order. */
export async function listSlides(storeId: string) {
	const rows = await db
		.select()
		.from(storefrontSlides)
		.where(eq(storefrontSlides.storeId, storeId))
		.orderBy(asc(storefrontSlides.position), asc(storefrontSlides.createdAt));
	return rows.map((r) => ({
		id: r.id,
		image: publicUrl(r.imageKey),
		title: r.title,
		subtitle: r.subtitle,
		buttonLabel: r.buttonLabel,
		link: r.link
	}));
}

/** Where a slide's button may point: the store's categories and active products. */
export async function slideTargets(storeId: string) {
	const [cats, prods] = await Promise.all([
		db
			.select({ id: categories.id, name: categories.name })
			.from(categories)
			.where(eq(categories.storeId, storeId))
			.orderBy(asc(categories.position), asc(categories.name)),
		db
			.select({ id: products.id, name: products.name })
			.from(products)
			.where(and(eq(products.storeId, storeId), eq(products.status, 'active')))
			.orderBy(asc(products.name))
			.limit(500)
	]);
	return { categories: cats, products: prods };
}

/** A link to another store's row, or to one that is gone, becomes 'all'. */
async function ownLink(storeId: string, raw: string): Promise<string> {
	const link = parseSlideLink(raw);
	if (link.kind === 'category') {
		const [row] = await db
			.select({ id: categories.id })
			.from(categories)
			.where(and(eq(categories.storeId, storeId), eq(categories.id, link.id)))
			.limit(1);
		return row ? raw : 'all';
	}
	if (link.kind === 'product') {
		const [row] = await db
			.select({ id: products.id })
			.from(products)
			.where(and(eq(products.storeId, storeId), eq(products.id, link.id)))
			.limit(1);
		return row ? raw : 'all';
	}
	return link.kind;
}

async function slideCount(storeId: string) {
	const rows = await db
		.select({ id: storefrontSlides.id })
		.from(storefrontSlides)
		.where(eq(storefrontSlides.storeId, storeId));
	return rows.length;
}

export async function addSlide(
	storeId: string,
	actorId: string,
	fields: SlideFields,
	photo: Photo
): Promise<Result> {
	if ((await slideCount(storeId)) >= MAX_SLIDES)
		return { ok: false, error: `A store can have up to ${MAX_SLIDES} slides.` };
	const link = await ownLink(storeId, fields.link);
	const [last] = await db
		.select({ n: max(storefrontSlides.position) })
		.from(storefrontSlides)
		.where(eq(storefrontSlides.storeId, storeId));
	const key = `stores/${storeId}/slides/${crypto.randomUUID()}.${photo.kind.ext}`;
	try {
		await putObject(key, photo.bytes, photo.kind.contentType);
		await db.batch([
			db.insert(storefrontSlides).values({
				storeId,
				imageKey: key,
				title: fields.title,
				subtitle: fields.subtitle,
				buttonLabel: fields.buttonLabel,
				link,
				position: (last?.n ?? -1) + 1
			}),
			audit(storeId, actorId)
		]);
	} catch (err) {
		await deleteObjects([key]).catch(() => {});
		console.error(`[slides] Adding a slide for store ${storeId} failed:`, (err as Error).message);
		return { ok: false, error: 'The slide could not be saved. Please try again.' };
	}
	return { ok: true };
}

async function slideKey(storeId: string, id: string) {
	const [row] = await db
		.select({ key: storefrontSlides.imageKey })
		.from(storefrontSlides)
		.where(and(eq(storefrontSlides.storeId, storeId), eq(storefrontSlides.id, id)))
		.limit(1);
	return row?.key ?? null;
}

/** Changes a slide's words and link, and its photo if a new one is given. */
export async function updateSlide(
	storeId: string,
	actorId: string,
	id: string,
	fields: SlideFields,
	photo: Photo | null
): Promise<Result> {
	const old = await slideKey(storeId, id);
	if (!old) return { ok: false, error: 'That slide no longer exists.' };
	const link = await ownLink(storeId, fields.link);
	const key = photo ? `stores/${storeId}/slides/${crypto.randomUUID()}.${photo.kind.ext}` : old;
	try {
		if (photo) await putObject(key, photo.bytes, photo.kind.contentType);
		await db.batch([
			db
				.update(storefrontSlides)
				.set({
					imageKey: key,
					title: fields.title,
					subtitle: fields.subtitle,
					buttonLabel: fields.buttonLabel,
					link,
					updatedAt: new Date()
				})
				.where(and(eq(storefrontSlides.storeId, storeId), eq(storefrontSlides.id, id))),
			audit(storeId, actorId)
		]);
	} catch (err) {
		if (photo) await deleteObjects([key]).catch(() => {});
		console.error(`[slides] Updating a slide for store ${storeId} failed:`, (err as Error).message);
		return { ok: false, error: 'The slide could not be saved. Please try again.' };
	}
	if (photo) await deleteObjects([old]).catch(() => {});
	return { ok: true };
}

export async function deleteSlide(storeId: string, actorId: string, id: string) {
	const key = await slideKey(storeId, id);
	if (!key) return;
	await db.batch([
		db
			.delete(storefrontSlides)
			.where(and(eq(storefrontSlides.storeId, storeId), eq(storefrontSlides.id, id))),
		audit(storeId, actorId)
	]);
	await deleteObjects([key]).catch(() => {});
}

/** Moves a slide one place earlier (-1) or later (1). */
export async function moveSlide(storeId: string, actorId: string, id: string, dir: -1 | 1) {
	const ids = (await listSlides(storeId)).map((s) => s.id);
	const i = ids.indexOf(id);
	const j = i + dir;
	if (i < 0 || j < 0 || j >= ids.length) return;
	[ids[i], ids[j]] = [ids[j]!, ids[i]!];
	await db.batch([
		...ids.map((sid, position) =>
			db
				.update(storefrontSlides)
				.set({ position })
				.where(and(eq(storefrontSlides.storeId, storeId), eq(storefrontSlides.id, sid)))
		),
		audit(storeId, actorId)
	] as unknown as Parameters<typeof db.batch>[0]);
}

// ---------------------------------------------------------------------------
// What the storefront shows
// ---------------------------------------------------------------------------

/** The merchant's slides with their links looked up, in order. */
async function merchantSlides(storeId: string): Promise<StorefrontSlide[]> {
	const rows = await db
		.select()
		.from(storefrontSlides)
		.where(eq(storefrontSlides.storeId, storeId))
		.orderBy(asc(storefrontSlides.position), asc(storefrontSlides.createdAt))
		.limit(MAX_SLIDES);
	if (!rows.length) return [];

	const links = rows.map((r) => parseSlideLink(r.link));
	const catIds = links.flatMap((l) => (l.kind === 'category' ? [l.id] : []));
	const prodIds = links.flatMap((l) => (l.kind === 'product' ? [l.id] : []));
	const [cats, prods] = await Promise.all([
		catIds.length
			? db
					.select({ id: categories.id, slug: categories.slug })
					.from(categories)
					.where(and(eq(categories.storeId, storeId), inArray(categories.id, catIds)))
			: [],
		prodIds.length
			? db
					.select({ id: products.id, slug: products.slug })
					.from(products)
					.where(
						and(
							eq(products.storeId, storeId),
							inArray(products.id, prodIds),
							eq(products.status, 'active')
						)
					)
			: []
	]);
	const catSlug = new Map(cats.map((c) => [c.id, c.slug]));
	const prodSlug = new Map(prods.map((p) => [p.id, p.slug]));

	return rows.map((r, i) => {
		const l = links[i]!;
		const cat = l.kind === 'category' ? catSlug.get(l.id) : undefined;
		const prod = l.kind === 'product' ? prodSlug.get(l.id) : undefined;
		const href =
			l.kind === 'sale'
				? '/products?sale=1'
				: cat
					? `/products?category=${encodeURIComponent(cat)}`
					: prod
						? `/products/${encodeURIComponent(prod)}`
						: '/products';
		return {
			id: r.id,
			image: publicUrl(r.imageKey),
			title: r.title,
			subtitle: r.subtitle,
			button: r.buttonLabel || 'Shop now',
			href
		};
	});
}

type Hero = { title: string; subtitle: string | null; button: string; image: string | null };

/**
 * Slides for a store that has not added its own: its banner, its products on
 * sale and its categories, each with a different photo. Fewer than two means
 * no slider; the theme's hero shows instead.
 */
async function builtSlides(storeId: string, storeName: string, hero: Hero) {
	const [sale, tiles, newest] = await Promise.all([
		listStorefrontProducts(storeId, { onSale: true, inStock: true, sort: 'popular', limit: 12 }),
		categoryTiles(storeId, 4),
		listStorefrontProducts(storeId, { limit: 1 })
	]);
	const out: StorefrontSlide[] = [];
	const used = new Set<string>();
	const push = (s: StorefrontSlide) => {
		if (used.has(s.image)) return;
		used.add(s.image);
		out.push(s);
	};

	const heroImage = hero.image ?? newest.cards[0]?.image ?? null;
	if (heroImage)
		push({
			id: 'welcome',
			image: heroImage,
			layout: hero.image ? 'cover' : 'product',
			eyebrow: `Welcome to ${storeName}`,
			title: hero.title,
			subtitle: hero.subtitle ?? 'Browse our products and order online in a few taps.',
			button: hero.button,
			href: '/products'
		});

	const saleCards = sale.cards.filter((c) => c.image && c.mrp && c.mrp > c.minPrice);
	if (saleCards.length) {
		const best = Math.max(
			...saleCards.map((c) => Math.floor(((c.mrp! - c.minPrice) / c.mrp!) * 100))
		);
		const image = saleCards.find((c) => !used.has(c.image!))?.image ?? saleCards[0]!.image!;
		push({
			id: 'sale',
			image,
			layout: 'product',
			eyebrow: 'Offers',
			title: best >= 5 ? `Save up to ${best}%` : 'On sale now',
			subtitle: `${sale.total} product${sale.total === 1 ? '' : 's'} at a lower price than usual.`,
			button: 'Shop the sale',
			href: '/products?sale=1'
		});
	}

	for (const t of tiles) {
		if (out.length >= 4) break;
		if (!t.image) continue;
		push({
			id: `category-${t.id}`,
			image: t.image,
			layout: 'product',
			eyebrow: 'Collection',
			title: t.name,
			subtitle: `${t.count} product${t.count === 1 ? '' : 's'} to explore.`,
			button: `Shop ${t.name}`,
			href: `/products?category=${encodeURIComponent(t.slug)}`
		});
	}
	return out.length >= 2 ? out : [];
}

export async function renderSlides(storeId: string, storeName: string, hero: Hero) {
	const own = await merchantSlides(storeId);
	return {
		slides: own.length ? own : await builtSlides(storeId, storeName, hero),
		own: !!own.length
	};
}
