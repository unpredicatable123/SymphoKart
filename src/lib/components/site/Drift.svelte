<script lang="ts">
	import { photo, smallPhoto, type SitePhoto } from '$lib/site-photos';
	import { scrollProgress } from '$lib/scroll-progress';

	/** A loose band of photos that drifts across the window as the page scrolls. */
	type Tile = { name?: SitePhoto; tone?: string; x: number; y: number; w: number; speed: number };
	const tiles: Tile[] = [
		{ name: 'harvest', x: -4, y: 34, w: 24, speed: 0.75 },
		{ name: 'textile', x: 17, y: 6, w: 13, speed: 1.15 },
		{ tone: 'var(--color-brand)', x: 25, y: 78, w: 2, speed: 1.4 },
		{ name: 'wheel', x: 33, y: 22, w: 21, speed: 0.95 },
		{ name: 'masala', x: 51, y: 62, w: 11, speed: 1.3 },
		{ tone: 'var(--color-warning)', x: 58, y: 12, w: 1.6, speed: 0.6 },
		{ name: 'powder', x: 66, y: 2, w: 18, speed: 0.8 },
		{ name: 'dyes', x: 79, y: 46, w: 26, speed: 1.05 },
		{ name: 'tea', x: 103, y: 8, w: 12, speed: 1.25 },
		{ tone: 'var(--color-brand-soft)', x: 112, y: 64, w: 2.2, speed: 0.9 }
	];
</script>

<div class="drift" use:scrollProgress={{ mode: 'pass' }} aria-hidden="true">
	{#each tiles as t, i (i)}
		{@const place = `--x: ${t.x}; --y: ${t.y}; --w: ${t.w}; --speed: ${t.speed}`}
		{#if t.name}
			<img
				src={t.w > 20 ? photo(t.name) : smallPhoto(t.name)}
				alt=""
				loading="lazy"
				style={place}
			/>
		{:else}
			<span class="chip" style="{place}; background: {t.tone}"></span>
		{/if}
	{/each}
</div>

<style>
	.drift {
		--k: 1vw;
		position: relative;
		height: 36vw;
		min-height: 17rem;
		overflow: clip;
	}
	.drift > * {
		position: absolute;
		left: calc(var(--x) * var(--k));
		top: calc(var(--y) * 1%);
		width: calc(var(--w) * var(--k));
		max-width: none;
		mix-blend-mode: multiply;
		transform: translateX(calc((0.55 - var(--p, 0.5)) * var(--speed) * 44 * var(--k)));
	}
	.chip {
		aspect-ratio: 1.15;
	}
	@media (max-width: 767px) {
		.drift {
			--k: 1.9vw;
		}
	}
</style>
