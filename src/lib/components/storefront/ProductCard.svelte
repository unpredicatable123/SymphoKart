<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { formatINR } from '$lib/format';
	import type { Theme } from '$lib/storefront/themes';

	type Card = {
		slug: string;
		name: string;
		image: string | null;
		minPrice: number;
		maxPrice: number;
		mrp: number | null;
		inStock: boolean;
		rating?: number | null;
		reviewCount?: number;
	};
	let { product, theme }: { product: Card; theme: Theme } = $props();

	const off = $derived(
		product.mrp ? Math.round(((product.mrp - product.minPrice) / product.mrp) * 100) : 0
	);
	const bordered = $derived(theme.card === 'bordered');
</script>

<a
	href="/products/{product.slug}"
	class="group flex flex-col overflow-hidden {bordered
		? 'rounded-2xl border border-line bg-surface shadow-sm hover:border-line-2 hover:shadow-md'
		: ''}"
>
	<div
		class="relative overflow-hidden bg-surface-2 {theme.imageRatio === 'portrait'
			? 'aspect-[4/5]'
			: 'aspect-square'} {bordered ? '' : 'rounded-2xl'}"
	>
		{#if product.image}
			<img
				src={product.image}
				alt=""
				loading="lazy"
				class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
			/>
		{:else}
			<div class="grid size-full place-items-center text-ink-faint">
				<Icon name="image" size={32} />
			</div>
		{/if}
		{#if !product.inStock}
			<span
				class="absolute top-2 left-2 rounded-full bg-surface/95 px-2 py-0.5 text-[11px] font-medium text-ink-soft"
			>
				Sold out
			</span>
		{:else if off >= 5}
			<span
				class="absolute top-2 left-2 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white"
			>
				{off}% off
			</span>
		{/if}
	</div>
	<div class="flex flex-1 flex-col gap-1 {bordered ? 'p-3' : 'px-0.5 pt-3'}">
		<h3 class="line-clamp-2 text-sm leading-snug font-medium text-ink">{product.name}</h3>
		{#if product.rating && product.reviewCount}
			<p class="flex items-center gap-1 text-xs text-ink-mute">
				<Icon name="star" size={14} filled class="text-warning" />
				<span class="font-medium text-ink-soft tabular-nums">{product.rating.toFixed(1)}</span>
				<span class="tabular-nums">({product.reviewCount})</span>
				<span class="sr-only">reviews</span>
			</p>
		{/if}
		<p class="mt-auto flex flex-wrap items-baseline gap-x-1.5 text-sm tabular-nums">
			<span class="font-semibold text-ink">
				{product.minPrice !== product.maxPrice ? 'From ' : ''}{formatINR(product.minPrice)}
			</span>
			{#if product.mrp}
				<s class="text-xs text-ink-mute">{formatINR(product.mrp)}</s>
			{/if}
		</p>
	</div>
</a>
