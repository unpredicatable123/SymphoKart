<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { formatINR } from '$lib/format';
	import type { Theme } from '$lib/storefront/themes';

	/**
	 * A product in a grid or row, in the theme's own style. Lotus: soft rounded
	 * photo, serif name, centred. Studio: square-cornered portrait photo,
	 * capitals, a black bar that rises on hover. Bazaar: a chunky outlined card
	 * with a hard shadow on hover and a marigold discount sticker. Volt: a tile
	 * with a cut corner that fills blue from the bottom. Mahal: a portrait in a
	 * gold frame that draws itself on hover. Every theme
	 * swaps to the second photo on hover and rounds discounts down.
	 */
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
	const price = $derived(
		`${product.minPrice !== product.maxPrice ? 'From ' : ''}${formatINR(product.minPrice)}`
	);
	const ratio = $derived(theme.imageRatio === 'portrait' ? 'aspect-[4/5]' : 'aspect-square');
</script>

{#snippet photos(extra = '')}
	{#if product.image}
		<img
			src={product.image}
			alt={product.name}
			loading={eager ? 'eager' : 'lazy'}
			decoding="async"
			class="absolute inset-0 size-full object-cover transition-[transform,opacity] duration-700 ease-(--ease-spring) group-hover:scale-[1.06] {product.hoverImage
				? 'group-hover:opacity-0'
				: ''} {extra}"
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
{/snippet}

{#snippet stars(cls: string)}
	{#if product.rating && product.reviewCount}
		<p class="flex items-center gap-1 text-xs text-ink-mute {cls}">
			<Icon name="star" size={14} filled class="text-warning" />
			<span class="font-medium text-ink-soft tabular-nums">{product.rating.toFixed(1)}</span>
			<span class="tabular-nums">({product.reviewCount})</span>
			<span class="sr-only">reviews</span>
		</p>
	{/if}
{/snippet}

{#if theme.id === 'lotus'}
	<a href="/products/{product.slug}" class="group flex h-full flex-col text-center">
		<div
			class="relative overflow-hidden rounded-[var(--sf-radius)] bg-surface-2 transition-[border-radius] duration-700 ease-(--ease-spring) group-hover:rounded-[calc(var(--sf-radius)*2.2)] {ratio}"
		>
			{@render photos()}
			{#if !product.inStock}
				<span
					class="absolute top-3 left-3 rounded-full bg-surface/90 px-3 py-1 text-[11px] font-medium text-ink-soft backdrop-blur"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="absolute top-3 left-3 rounded-full bg-brand-soft px-3 py-1 font-[family-name:var(--sf-display)] text-[13px] text-brand-ink italic"
				>
					{off}% off
				</span>
			{/if}
			<span
				class="absolute right-3 bottom-3 grid size-11 translate-y-2 place-items-center rounded-full bg-surface text-ink opacity-0 shadow-md transition-all duration-500 ease-(--ease-spring) group-hover:translate-y-0 group-hover:opacity-100"
				aria-hidden="true"
			>
				<Icon name="north_east" size={19} />
			</span>
		</div>
		<h3
			class="mt-4 line-clamp-2 font-[family-name:var(--sf-display)] text-[1.15rem] leading-snug text-ink transition-colors group-hover:text-brand-strong"
		>
			{product.name}
		</h3>
		{@render stars('mt-1 justify-center')}
		<p class="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-2 text-sm tabular-nums">
			<span class="font-medium text-ink">{price}</span>
			{#if product.mrp}<s class="text-xs text-ink-mute">{formatINR(product.mrp)}</s>{/if}
		</p>
	</a>
{:else if theme.id === 'studio'}
	<a href="/products/{product.slug}" class="group flex h-full flex-col">
		<div class="relative overflow-hidden bg-surface {ratio}">
			{@render photos()}
			{#if !product.inStock}
				<span
					class="absolute top-0 left-0 bg-surface px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.18em] text-ink uppercase"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="absolute top-0 left-0 bg-ink px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.14em] text-white tabular-nums"
				>
					−{off}%
				</span>
			{/if}
			<span
				class="absolute inset-x-0 bottom-0 flex h-11 translate-y-full items-center justify-between bg-ink px-4 text-[10.5px] font-semibold tracking-[0.2em] text-white uppercase transition-transform duration-500 ease-(--ease-spring) group-hover:translate-y-0"
				aria-hidden="true"
			>
				{product.inStock ? 'View product' : 'See product'}
				<Icon name="north_east" size={16} />
			</span>
		</div>
		<div class="mt-3 flex items-start justify-between gap-3">
			<h3
				class="line-clamp-2 text-[12.5px] leading-snug font-semibold tracking-[0.06em] text-ink uppercase"
			>
				{product.name}
			</h3>
			<p class="shrink-0 text-right text-[12.5px] tabular-nums">
				<span class="font-semibold text-ink">{price}</span>
				{#if product.mrp}<s class="block text-[11px] text-ink-mute">
						{formatINR(product.mrp)}
					</s>{/if}
			</p>
		</div>
		{@render stars('mt-1')}
	</a>
{:else if theme.id === 'volt'}
	<a href="/products/{product.slug}" class="volt-card group flex h-full flex-col">
		<div class="relative overflow-hidden bg-surface {ratio}">
			{@render photos()}
			{#if !product.inStock}
				<span
					class="absolute top-0 left-0 bg-ink px-2.5 py-1.5 font-[family-name:var(--sf-display)] text-[13px] leading-none font-semibold text-white"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="absolute top-0 left-0 bg-[var(--sf-spark)] px-2.5 py-1.5 font-[family-name:var(--sf-display)] text-[15px] leading-none font-bold text-ink tabular-nums"
				>
					{off}% off
				</span>
			{/if}
		</div>
		<div class="volt-info flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
			<h3
				class="line-clamp-2 font-[family-name:var(--sf-display)] text-[15px] leading-tight font-semibold sm:text-[17px]"
			>
				{product.name}
			</h3>
			{@render stars('volt-stars')}
			<div class="mt-auto flex items-center justify-between gap-2 pt-1.5">
				<p class="flex flex-wrap items-baseline gap-x-2 tabular-nums">
					<span class="text-base font-semibold sm:text-lg">{price}</span>
					{#if product.mrp}<s class="volt-mrp text-xs">{formatINR(product.mrp)}</s>{/if}
				</p>
				<Icon
					name="arrow_forward"
					size={20}
					class="shrink-0 transition-transform duration-300 group-hover:translate-x-1"
				/>
			</div>
		</div>
	</a>
{:else if theme.id === 'mahal'}
	<a href="/products/{product.slug}" class="group flex h-full flex-col text-center">
		<div class="relative overflow-hidden bg-surface-2 {ratio}">
			{@render photos()}
			<span class="mahal-frame" aria-hidden="true"></span>
			{#if !product.inStock}
				<span
					class="absolute bottom-0 left-1/2 -translate-x-1/2 bg-surface px-4 pt-1.5 pb-1 font-[family-name:var(--sf-display)] text-[13px] tracking-[0.04em] whitespace-nowrap text-ink"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="mahal-ribbon absolute top-0 right-4 bg-brand px-2 pt-2.5 pb-4 font-[family-name:var(--sf-display)] text-[15px] leading-[1.05] text-white tabular-nums"
				>
					{off}%<br />off
				</span>
			{/if}
		</div>
		<h3
			class="mt-4 line-clamp-2 font-[family-name:var(--sf-display)] text-[1.08rem] leading-snug tracking-[0.02em] text-ink transition-colors group-hover:text-brand"
		>
			{product.name}
		</h3>
		{@render stars('mt-1 justify-center')}
		<p class="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-2 text-sm tabular-nums">
			<span class="font-semibold text-brand">{price}</span>
			{#if product.mrp}<s class="text-xs text-ink-mute">{formatINR(product.mrp)}</s>{/if}
		</p>
	</a>
{:else}
	<a
		href="/products/{product.slug}"
		class="group flex h-full flex-col overflow-hidden rounded-[var(--sf-radius)] border-2 border-ink bg-surface transition-[translate,box-shadow] duration-200 hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[6px_6px_0_0_var(--color-ink)]"
	>
		<div class="relative overflow-hidden border-b-2 border-ink bg-surface-2 {ratio}">
			{@render photos()}
			{#if !product.inStock}
				<span
					class="absolute top-2.5 left-2.5 rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-white"
				>
					Sold out
				</span>
			{:else if off >= 5}
				<span
					class="absolute top-2 right-2 grid size-14 rotate-12 place-items-center rounded-full border-2 border-ink bg-[var(--sf-marigold)] text-center font-[family-name:var(--sf-display)] text-[13px] leading-[0.9] font-extrabold text-ink transition-transform duration-500 ease-(--ease-spring) group-hover:scale-110 group-hover:rotate-[-8deg]"
				>
					{off}%<br />OFF
				</span>
			{/if}
		</div>
		<div class="flex flex-1 flex-col gap-1 p-3">
			<h3 class="line-clamp-2 text-[14px] leading-snug font-semibold text-ink">{product.name}</h3>
			{@render stars('')}
			<div class="mt-auto flex items-end justify-between gap-2 pt-1">
				<p class="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
					<span
						class="font-[family-name:var(--sf-display)] text-lg leading-none font-extrabold text-ink"
					>
						{price}
					</span>
					{#if product.mrp}<s class="text-xs text-ink-mute">{formatINR(product.mrp)}</s>{/if}
				</p>
				<span
					class="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white transition-transform duration-300 group-hover:rotate-[-45deg]"
					aria-hidden="true"
				>
					<Icon name="arrow_forward" size={17} />
				</span>
			</div>
		</div>
	</a>
{/if}

<style>
	/* Volt: the card's corner is cut, and its foot fills blue from below. */
	.volt-card {
		background: var(--color-surface);
		clip-path: polygon(0 0, 100% 0, 100% calc(100% - 1.4rem), calc(100% - 1.4rem) 100%, 0 100%);
	}
	.volt-card:focus-visible {
		outline: 3px solid var(--color-brand);
		outline-offset: -3px;
	}
	.volt-info {
		background: linear-gradient(var(--color-brand) 0 0) bottom / 100% 0 no-repeat;
		border-top: 2px solid var(--color-canvas);
		color: var(--color-ink);
		transition:
			background-size 0.45s var(--ease-spring),
			color 0.25s;
	}
	.volt-mrp {
		color: var(--color-ink-mute);
		transition: color 0.25s;
	}
	@media (hover: hover) {
		.volt-card:hover .volt-info {
			background-size: 100% 100%;
			color: #fff;
		}
		.volt-card:hover .volt-mrp,
		.volt-card:hover :global(.volt-stars),
		.volt-card:hover :global(.volt-stars span) {
			color: #fff;
		}
	}

	/* Mahal: two gold lines that meet around the photo on hover. */
	.mahal-frame::before,
	.mahal-frame::after {
		content: '';
		position: absolute;
		inset: 0.7rem;
		border: 1px solid var(--sf-gilt);
		opacity: 0;
		transition:
			scale 0.7s var(--ease-spring),
			opacity 0.4s;
	}
	.mahal-frame::before {
		border-inline: 0;
		scale: 0 1;
	}
	.mahal-frame::after {
		border-block: 0;
		scale: 1 0;
	}
	.group:hover .mahal-frame::before,
	.group:hover .mahal-frame::after,
	.group:focus-visible .mahal-frame::before,
	.group:focus-visible .mahal-frame::after {
		scale: 1;
		opacity: 1;
	}
	.mahal-ribbon {
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 0.6rem), 0 100%);
	}
</style>
