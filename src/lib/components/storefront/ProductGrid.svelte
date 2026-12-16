<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import ProductCard from './ProductCard.svelte';
	import { formatINR } from '$lib/format';
	import { reveal } from '$lib/storefront/motion';
	import type { Theme } from '$lib/storefront/themes';

	/**
	 * Products in rows that always fill the width: one or two products get a
	 * large spotlight card, fewer products than the theme's columns get wider
	 * columns, and `rail` (home page rows) shows exactly one full row with the
	 * rest a swipe or an arrow away.
	 */
	let {
		products,
		theme,
		rail = false,
		eager = 0
	}: {
		products: ComponentProps<typeof ProductCard>['product'][];
		theme: Theme;
		rail?: boolean;
		/** How many of the first photos load straight away (above the fold). */
		eager?: number;
	} = $props();

	const n = $derived(Math.min(products.length, theme.columns));
	const cols: Record<number, string> = {
		3: 'sm:grid-cols-3',
		4: 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
		5: 'sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
	};
	const gap = $derived(theme.columns === 5 ? 'gap-x-3 gap-y-7' : 'gap-x-5 gap-y-9');

	// Rail arrows: shown on wider screens while there is more to scroll to.
	let track = $state<HTMLUListElement>();
	let canPrev = $state(false);
	let canNext = $state(false);
	function measure() {
		if (!track) return;
		canPrev = track.scrollLeft > 4;
		canNext = track.scrollLeft + track.clientWidth < track.scrollWidth - 4;
	}
	function scrollRail(dir: number) {
		track?.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: 'smooth' });
	}
	$effect(() => {
		if (!track) return;
		void products.length;
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(track);
		return () => ro.disconnect();
	});
</script>

{#snippet spotlight(p: (typeof products)[number], wide: boolean)}
	{@const off = p.mrp ? Math.floor(((p.mrp - p.minPrice) / p.mrp) * 100) : 0}
	<a
		href="/products/{p.slug}"
		class="group grid h-full overflow-hidden rounded-[var(--sf-radius)] bg-surface transition-[transform,box-shadow] {theme.id ===
		'bazaar'
			? 'border-2 border-ink'
			: 'border border-line'} duration-300 ease-(--ease-spring) hover:-translate-y-1 hover:shadow-[0_24px_50px_-24px_rgb(18_22_20/0.3)] {wide
			? 'md:grid-cols-2'
			: 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'}"
	>
		<div
			class="relative aspect-square overflow-hidden bg-surface-2 {wide ? 'md:aspect-[5/4]' : ''}"
		>
			{#if p.image}
				<img
					src={p.image}
					alt={p.name}
					class="absolute inset-0 size-full object-cover transition-transform duration-700 ease-(--ease-spring) group-hover:scale-[1.05]"
				/>
			{:else}
				<div class="grid size-full place-items-center text-ink-faint">
					<Icon name="image" size={40} />
				</div>
			{/if}
			{#if !p.inStock}
				<span
					class="absolute top-3 left-3 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="absolute top-3 left-3 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white"
				>
					{off}% off
				</span>
			{/if}
		</div>
		<div class="flex flex-col justify-center gap-3 p-6 {wide ? 'sm:p-10 lg:p-14' : 'sm:p-7'}">
			<p class="text-xs font-semibold tracking-[0.08em] text-brand-strong uppercase">
				{p.inStock ? 'In stock now' : 'Back soon'}
			</p>
			<h3
				class="font-[family-name:var(--sf-display)] leading-tight text-ink {theme.id === 'mahal'
					? 'tracking-[0.01em]'
					: 'font-semibold tracking-[-0.025em]'} {wide
					? 'text-[clamp(1.5rem,3vw,2.25rem)]'
					: 'text-xl'}"
			>
				{p.name}
			</h3>
			{#if p.rating && p.reviewCount}
				<p class="flex items-center gap-1 text-sm text-ink-mute">
					<Icon name="star" size={16} filled class="text-warning" />
					<span class="font-medium text-ink-soft tabular-nums">{p.rating.toFixed(1)}</span>
					<span class="tabular-nums">({p.reviewCount} reviews)</span>
				</p>
			{/if}
			<p class="flex flex-wrap items-baseline gap-x-2.5 tabular-nums">
				<span class="font-semibold text-ink {wide ? 'text-2xl' : 'text-lg'}">
					{p.minPrice !== p.maxPrice ? 'From ' : ''}{formatINR(p.minPrice)}
				</span>
				{#if p.mrp}<s class="text-sm text-ink-mute">{formatINR(p.mrp)}</s>{/if}
			</p>
			<span
				class="mt-2 inline-flex h-11 w-fit items-center gap-2 rounded-[var(--sf-button)] bg-brand px-5 text-sm font-semibold text-white transition-colors group-hover:bg-brand-mid"
			>
				Shop now
				<Icon
					name="arrow_forward"
					size={18}
					class="transition-transform duration-300 group-hover:translate-x-1"
				/>
			</span>
		</div>
	</a>
{/snippet}

{#if products.length === 1}
	<div use:reveal>{@render spotlight(products[0]!, true)}</div>
{:else if products.length === 2}
	<ul class="grid gap-5 lg:grid-cols-2">
		{#each products as p, i (p.slug)}
			<li use:reveal={i * 90}>{@render spotlight(p, false)}</li>
		{/each}
	</ul>
{:else if rail}
	<div class="relative">
		<ul
			bind:this={track}
			onscroll={measure}
			data-n={n}
			class="sf-rail -mx-4 -my-3 flex snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 py-3 sm:mx-0 sm:scroll-px-0 sm:px-0"
			style:--gap={theme.columns === 5 ? '0.75rem' : '1.25rem'}
		>
			{#each products as p, i (p.slug)}
				<li class="snap-start" use:reveal={Math.min(i, n) * 70}>
					<ProductCard product={p} {theme} eager={i < eager} />
				</li>
			{/each}
		</ul>
		{#if canPrev || canNext}
			{#each [{ dir: -1, on: canPrev, icon: 'chevron_left', label: 'Previous products', side: 'left-0 -translate-x-1/2' }, { dir: 1, on: canNext, icon: 'chevron_right', label: 'Next products', side: 'right-0 translate-x-1/2' }] as a (a.dir)}
				<button
					type="button"
					class="absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-ink shadow-[0_8px_24px_-8px_rgb(0_0_0/0.25)] transition-all duration-300 hover:scale-105 disabled:pointer-events-none disabled:opacity-0 sm:grid {a.side}"
					disabled={!a.on}
					onclick={() => scrollRail(a.dir)}
					aria-label={a.label}
				>
					<Icon name={a.icon} />
				</button>
			{/each}
		{/if}
	</div>
{:else}
	<ul class="grid grid-cols-2 {gap} {cols[n] ?? 'sm:grid-cols-2 lg:grid-cols-3'}">
		{#each products as p, i (p.slug)}
			<li use:reveal={(i % n) * 70}>
				<ProductCard product={p} {theme} eager={i < eager} />
			</li>
		{/each}
	</ul>
{/if}

<style>
	/* A rail shows exactly n cards per row at each width, so it never leaves a
	   half-empty row; extra cards scroll sideways. */
	.sf-rail {
		gap: var(--gap);
		scrollbar-width: none;
	}
	.sf-rail::-webkit-scrollbar {
		display: none;
	}
	.sf-rail > li {
		flex: 0 0 64%;
		min-width: 0;
	}
	@media (min-width: 640px) {
		.sf-rail[data-n='3'] > li,
		.sf-rail[data-n='5'] > li {
			flex-basis: calc((100% - 2 * var(--gap)) / 3);
		}
		.sf-rail[data-n='4'] > li {
			flex-basis: calc((100% - var(--gap)) / 2);
		}
	}
	@media (min-width: 768px) {
		.sf-rail[data-n='4'] > li {
			flex-basis: calc((100% - 2 * var(--gap)) / 3);
		}
	}
	@media (min-width: 1024px) {
		.sf-rail[data-n='4'] > li,
		.sf-rail[data-n='5'] > li {
			flex-basis: calc((100% - 3 * var(--gap)) / 4);
		}
	}
	@media (min-width: 1280px) {
		.sf-rail[data-n='5'] > li {
			flex-basis: calc((100% - 4 * var(--gap)) / 5);
		}
	}
</style>
