import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		watch: {
			// A production build fills .vercel with links to its own folders. Following
			// them means watching some 90,000 files, and the first page takes minutes.
			ignored: ['**/.vercel/**', '**/.uploads/**', '**/.mail/**']
		}
	},
	test: {
		include: ['src/**/*.{test,spec}.ts'],
		environment: 'node',
		expect: { requireAssertions: true }
	}
});
