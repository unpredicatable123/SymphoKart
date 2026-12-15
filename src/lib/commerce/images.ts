/**
 * Rules for product photos, shared by the server and the upload UI.
 * The file type is read from the file's first bytes, never trusted from the
 * browser or the file name.
 */

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request limit
export const MAX_IMAGES_PER_PRODUCT = 10;
export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp';

export type ImageKind = { contentType: 'image/jpeg' | 'image/png' | 'image/webp'; ext: string };

const starts = (b: Uint8Array, bytes: number[], at = 0) => bytes.every((x, i) => b[at + i] === x);

/** JPEG, PNG or WebP by magic number; null for anything else. */
export function sniffImage(b: Uint8Array): ImageKind | null {
	if (starts(b, [0xff, 0xd8, 0xff])) return { contentType: 'image/jpeg', ext: 'jpg' };
	if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
		return { contentType: 'image/png', ext: 'png' };
	// "RIFF" ···· "WEBP"
	if (starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8))
		return { contentType: 'image/webp', ext: 'webp' };
	return null;
}

export function imageFileProblem(
	name: string,
	size: number,
	kind: ImageKind | null
): string | null {
	if (!kind) return `${name} is not a JPEG, PNG or WebP image.`;
	if (size > MAX_IMAGE_BYTES) return `${name} is larger than 4 MB.`;
	if (size === 0) return `${name} is empty.`;
	return null;
}
