import { describe, expect, it } from 'vitest';
import { imageFileProblem, MAX_IMAGE_BYTES, sniffImage } from './images';

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);

describe('sniffImage', () => {
	it('recognises JPEG, PNG and WebP by their first bytes', () => {
		expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.ext).toBe('jpg');
		expect(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.ext).toBe('png');
		const webp = bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50);
		expect(sniffImage(webp)?.contentType).toBe('image/webp');
	});

	it('rejects anything else, whatever its name', () => {
		expect(
			sniffImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">'))
		).toBeNull();
		expect(sniffImage(new TextEncoder().encode('GIF89a'))).toBeNull();
		expect(sniffImage(bytes(0x25, 0x50, 0x44, 0x46))).toBeNull(); // PDF
		// RIFF but not WebP (e.g. a WAV file)
		expect(
			sniffImage(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45))
		).toBeNull();
	});
});

describe('imageFileProblem', () => {
	const jpg = { contentType: 'image/jpeg' as const, ext: 'jpg' };
	it('checks type and size', () => {
		expect(imageFileProblem('a.jpg', 1000, jpg)).toBeNull();
		expect(imageFileProblem('a.svg', 1000, null)).toMatch(/not a JPEG/);
		expect(imageFileProblem('big.jpg', MAX_IMAGE_BYTES + 1, jpg)).toMatch(/4 MB/);
		expect(imageFileProblem('empty.jpg', 0, jpg)).toMatch(/empty/);
	});
});
