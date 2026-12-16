/**
 * The store's logo, shown in the storefront header, menu and footer. The file
 * lives under stores/{storeId}/logo/ and its key on the store's own profile
 * row, so every query is scoped by the store id from the request's host.
 */
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { storeProfiles } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { deleteObjects, putObject } from '$lib/server/storage/objects';
import { getProfile } from '$lib/server/tenant/profile';
import type { ImageKind } from '$lib/commerce/images';

const audit = (storeId: string, actorId: string, change: 'uploaded' | 'removed' | 'name') =>
	auditInsert({
		storeId,
		actorType: 'merchant',
		actorId,
		action: 'store.logo_updated',
		metadata: { change }
	});

/** Replaces the logo. The old file is deleted once the new one is saved. */
export async function setLogo(
	storeId: string,
	actorId: string,
	file: { bytes: Uint8Array<ArrayBuffer>; kind: ImageKind }
): Promise<{ ok: true } | { ok: false; error: string }> {
	const profile = await getProfile(storeId);
	if (!profile) return { ok: false, error: 'Add your business details first.' };
	const key = `stores/${storeId}/logo/${crypto.randomUUID()}.${file.kind.ext}`;
	try {
		await putObject(key, file.bytes, file.kind.contentType);
		await db.batch([
			db
				.update(storeProfiles)
				.set({ logoKey: key, updatedAt: new Date() })
				.where(eq(storeProfiles.storeId, storeId)),
			audit(storeId, actorId, 'uploaded')
		]);
	} catch (err) {
		await deleteObjects([key]);
		console.error(`[logo] Upload for store ${storeId} failed:`, (err as Error).message);
		return { ok: false, error: 'The logo could not be uploaded. Please try again.' };
	}
	if (profile.logoKey) await deleteObjects([profile.logoKey]);
	return { ok: true };
}

export async function removeLogo(storeId: string, actorId: string) {
	const old = (await getProfile(storeId))?.logoKey;
	if (!old) return;
	await db.batch([
		db
			.update(storeProfiles)
			.set({ logoKey: null, updatedAt: new Date() })
			.where(eq(storeProfiles.storeId, storeId)),
		audit(storeId, actorId, 'removed')
	]);
	await deleteObjects([old]);
}

/** Whether the store's name is shown beside the logo. */
export async function setLogoWithName(storeId: string, actorId: string, withName: boolean) {
	await db.batch([
		db
			.update(storeProfiles)
			.set({ logoWithName: withName, updatedAt: new Date() })
			.where(eq(storeProfiles.storeId, storeId)),
		audit(storeId, actorId, 'name')
	]);
}
