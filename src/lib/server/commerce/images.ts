/**
 * Product photos for one store. Rows are always read and written together
 * with store_id from locals.store; files live under stores/{storeId}/.
 */
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { productImages, products } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { deleteObjects, publicUrl, putObject } from '$lib/server/storage/objects';
import { MAX_IMAGES_PER_PRODUCT, type ImageKind } from '$lib/commerce/images';

export type UploadFile = { bytes: Uint8Array<ArrayBuffer>; kind: ImageKind };

export async function listImages(storeId: string, productId: string) {
	const rows = await db
		.select({ id: productImages.id, storageKey: productImages.storageKey, alt: productImages.alt })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), eq(productImages.productId, productId)))
		.orderBy(asc(productImages.position), asc(productImages.createdAt));
	return rows.map((r) => ({ id: r.id, alt: r.alt, url: publicUrl(r.storageKey) }));
}

/** The main photo of each product, for lists. */
export async function mainImages(storeId: string, productIds: string[]) {
	if (!productIds.length) return new Map<string, string>();
	const rows = await db
		.selectDistinctOn([productImages.productId], {
			productId: productImages.productId,
			storageKey: productImages.storageKey
		})
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), inArray(productImages.productId, productIds)))
		.orderBy(productImages.productId, asc(productImages.position), asc(productImages.createdAt));
	return new Map(rows.map((r) => [r.productId, publicUrl(r.storageKey)]));
}

/** The first two photos of each product, for storefront cards (the second shows on hover). */
export async function cardImages(storeId: string, productIds: string[]) {
	const out = new Map<string, { main: string; hover: string | null }>();
	if (!productIds.length) return out;
	const rows = await db
		.select({ productId: productImages.productId, storageKey: productImages.storageKey })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), inArray(productImages.productId, productIds)))
		.orderBy(productImages.productId, asc(productImages.position), asc(productImages.createdAt));
	for (const r of rows) {
		const seen = out.get(r.productId);
		if (!seen) out.set(r.productId, { main: publicUrl(r.storageKey), hover: null });
		else if (!seen.hover) seen.hover = publicUrl(r.storageKey);
	}
	return out;
}

async function productExists(storeId: string, productId: string) {
	const [row] = await db
		.select({ id: products.id })
		.from(products)
		.where(and(eq(products.storeId, storeId), eq(products.id, productId)))
		.limit(1);
	return !!row;
}

export async function addImages(
	storeId: string,
	actorId: string,
	productId: string,
	files: UploadFile[]
): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
	if (!(await productExists(storeId, productId)))
		return { ok: false, error: 'This product no longer exists.' };

	const [existing] = await db
		.select({ n: count() })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), eq(productImages.productId, productId)));
	const have = existing?.n ?? 0;
	if (have + files.length > MAX_IMAGES_PER_PRODUCT) {
		return {
			ok: false,
			error: `A product can have up to ${MAX_IMAGES_PER_PRODUCT} photos. It has ${have}, so you can add ${Math.max(0, MAX_IMAGES_PER_PRODUCT - have)} more.`
		};
	}

	const rows = files.map((f, i) => ({
		storeId,
		productId,
		storageKey: `stores/${storeId}/products/${productId}/${crypto.randomUUID()}.${f.kind.ext}`,
		contentType: f.kind.contentType,
		sizeBytes: f.bytes.byteLength,
		position: have + i
	}));

	const uploaded: string[] = [];
	try {
		for (const [i, row] of rows.entries()) {
			await putObject(row.storageKey, files[i]!.bytes, row.contentType);
			uploaded.push(row.storageKey);
		}
		await db.batch([
			db.insert(productImages).values(rows),
			auditInsert({
				storeId,
				actorType: 'merchant',
				actorId,
				action: 'catalog.images_added',
				metadata: { productId, count: rows.length }
			})
		]);
	} catch (err) {
		await deleteObjects(uploaded);
		console.error(`[images] Upload for store ${storeId} failed:`, (err as Error).message);
		return { ok: false, error: 'The photos could not be uploaded. Please try again.' };
	}
	return { ok: true, added: rows.length };
}

/** Renumbers positions 0…n in the given order. */
function reorder(storeId: string, ids: string[]) {
	return ids.map((id, position) =>
		db
			.update(productImages)
			.set({ position })
			.where(and(eq(productImages.storeId, storeId), eq(productImages.id, id)))
	);
}

async function siblings(storeId: string, imageId: string) {
	const [img] = await db
		.select({ productId: productImages.productId, storageKey: productImages.storageKey })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), eq(productImages.id, imageId)))
		.limit(1);
	if (!img) return null;
	const all = await db
		.select({ id: productImages.id })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), eq(productImages.productId, img.productId)))
		.orderBy(asc(productImages.position), asc(productImages.createdAt));
	return { ...img, ids: all.map((r) => r.id) };
}

export async function makeMainImage(storeId: string, imageId: string) {
	const s = await siblings(storeId, imageId);
	if (!s) return;
	const order = [imageId, ...s.ids.filter((id) => id !== imageId)];
	const [first, ...rest] = reorder(storeId, order);
	if (first) await db.batch([first, ...rest]);
}

export async function setImageAlt(storeId: string, imageId: string, alt: string) {
	await db
		.update(productImages)
		.set({ alt })
		.where(and(eq(productImages.storeId, storeId), eq(productImages.id, imageId)));
}

export async function deleteImage(storeId: string, actorId: string, imageId: string) {
	const s = await siblings(storeId, imageId);
	if (!s) return;
	await db.batch([
		db
			.delete(productImages)
			.where(and(eq(productImages.storeId, storeId), eq(productImages.id, imageId))),
		...reorder(
			storeId,
			s.ids.filter((id) => id !== imageId)
		),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId,
			action: 'catalog.image_deleted',
			metadata: { productId: s.productId }
		})
	]);
	await deleteObjects([s.storageKey]);
}

/** Storage keys of a product's photos, to delete the files with the product. */
/** The main photo's storage key, for reading the file itself (the AI writer looks at it). */
export async function mainImageKey(storeId: string, productId: string): Promise<string | null> {
	const [row] = await db
		.select({ key: productImages.storageKey })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), eq(productImages.productId, productId)))
		.orderBy(asc(productImages.position), asc(productImages.createdAt))
		.limit(1);
	return row?.key ?? null;
}

export async function productImageKeys(storeId: string, productId: string) {
	const rows = await db
		.select({ key: productImages.storageKey })
		.from(productImages)
		.where(and(eq(productImages.storeId, storeId), eq(productImages.productId, productId)));
	return rows.map((r) => r.key);
}
