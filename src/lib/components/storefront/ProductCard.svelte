<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { formatINR } from '$lib/format';
	import type { Theme } from '$lib/storefront/themes';

	type Card = {
		slug: string;
		name: string;
		image: string | null;
		hoverImage?: string | null;
		minPrice: number;
		maxPrice: number;
		mrp: number | null;
		inStock: boolean;
		rating?: number | null;
		reviewCount?: number;
	};
	let {
		product,
		theme,
		eager = false
	}: { product: Card; theme: Theme; eager?: boolean } = $props();

	const off = $derived(
		product.mrp ? Math.floor(((product.mrp - product.minPrice) / product.mrp) * 100) : 0
	);
	const bordered = $derived(theme.card === 'bordered');
</script>

<a
	href="/products/{product.slug}"
	class="sf-card group flex h-full flex-col overflow-hidden rounded-[var(--sf-radius)] transition-[transform,box-shadow,border-color] duration-300 ease-(--ease-spring) {bordered
		? 'border border-line bg-surface hover:-translate-y-1 hover:border-line-2 hover:shadow-[0_18px_40px_-20px_rgb(18_22_20/0.28)]'
		: ''}"
>
	<div
		class="relative overflow-hidden bg-surface-2 {theme.imageRatio === 'portrait'
			? 'aspect-[4/5]'
			: 'aspect-square'} {bordered ? '' : 'rounded-[var(--sf-radius)]'}"
	>
		{#if product.image}
			<img
				src={product.image}
				alt={product.name}
				loading={eager ? 'eager' : 'lazy'}
				decoding="async"
				class="absolute inset-0 size-full object-cover transition-[transform,opacity] duration-700 ease-(--ease-spring) group-hover:scale-[1.06] {product.hoverImage
					? 'group-hover:opacity-0'
					: ''}"
			/>
			{#if product.hoverImage}
				<img
					src={product.hoverImage}
					alt=""
					loading="lazy"
					decoding="async"
					class="absolute inset-0 size-full scale-[1.04] object-cover opacity-0 transition-[transform,opacity] duration-700 ease-(--ease-spring) group-hover:scale-100 group-hover:opacity-100"
				/>
			{/if}
		{:else}
			<div class="grid size-full place-items-center text-ink-faint">
				<Icon name="image" size={32} />
			</div>
		{/if}

		<div class="absolute top-2.5 left-2.5 flex flex-col items-start gap-1">
			{#if !product.inStock}
				<span
					class="rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="rounded-full bg-brand px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
				>
					{off}% off
				</span>
			{/if}
		</div>

		<!-- Slides up on hover (pointer devices). -->
		<div
			class="pointer-events-none absolute inset-x-2.5 bottom-2.5 hidden translate-y-3 opacity-0 transition-all duration-300 ease-(--ease-spring) group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:hover)]:block"
		>
			<span
				class="flex h-10 items-center justify-center gap-1.5 rounded-[var(--sf-radius-sm)] bg-surface/95 text-sm font-semibold text-ink shadow-md backdrop-blur"
			>
				{product.inStock ? 'View details' : 'See product'}
				<Icon name="arrow_forward" size={17} />
			</span>
		</div>
	</div>

	<div class="flex flex-1 flex-col gap-1 {bordered ? 'p-3.5' : 'px-0.5 pt-3.5'}">
		<h3
			class="line-clamp-2 leading-snug font-medium text-ink transition-colors group-hover:text-brand-strong {theme.columns ===
			5
				? 'text-[13.5px]'
				: 'text-[15px]'}"
		>
			{product.name}
		</h3>
		{#if product.rating && product.reviewCount}
			<p class="flex items-center gap-1 text-xs text-ink-mute">
				<Icon name="star" size={14} filled class="text-warning" />
				<span class="font-medium text-ink-soft tabular-nums">{product.rating.toFixed(1)}</span>
				<span class="tabular-nums">({product.reviewCount})</span>
				<span class="sr-only">reviews</span>
			</p>
		{/if}
		<p class="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1 tabular-nums">
			<span class="font-semibold text-ink">
				{product.minPrice !== product.maxPrice ? 'From ' : ''}{formatINR(product.minPrice)}
			</span>
			{#if product.mrp}
				<s class="text-xs text-ink-mute">{formatINR(product.mrp)}</s>
			{/if}
		</p>
	</div>
</a>
