<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { reveal } from '$lib/storefront/motion';
	import { pad2 } from '$lib/storefront/autoplay.svelte';
	import type { Theme } from '$lib/storefront/themes';

	/**
	 * The store's categories in the theme's own form. Lotus: tall capsules.
	 * Studio: a large type index, with the category's photo following the
	 * pointer. Bazaar: round "story" bubbles with a festive ring.
	 */
	type Tile = { id: string; name: string; slug: string; count: number; image: string | null };
	let { theme, tiles }: { theme: Theme; tiles: Tile[] } = $props();

	const n = $derived(tiles.length);

	// Studio: the hovered row's photo follows the pointer.
	let hovered = $state<Tile | null>(null);
	let px = $state(0);
	let py = $state(0);
	function track(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		px = e.clientX;
		py = e.clientY;
	}
</script>

{#if theme.id === 'lotus'}
	<ul
		class="lotus-caps -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0"
	>
		{#each tiles.slice(0, 8) as c, i (c.id)}
			<li
				class="w-[44%] shrink-0 snap-start sm:w-[calc((100%-4.5rem)/4)]"
				use:reveal={(i % 4) * 90}
			>
				<a href="/products?category={c.slug}" class="group block text-center">
					<span
						class="relative block aspect-[3/5] overflow-hidden rounded-full bg-surface-2 ring-1 ring-line transition-[box-shadow] duration-500 group-hover:ring-4 group-hover:ring-brand-soft {i %
							2 ===
						1
							? 'sm:translate-y-8'
							: ''}"
					>
						{#if c.image}
							<img
								src={c.image}
								alt=""
								loading="lazy"
								class="absolute inset-0 size-full object-cover transition-transform duration-[1.2s] ease-(--ease-spring) group-hover:scale-[1.08]"
							/>
						{:else}
							<span
								class="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_30%,var(--color-surface),var(--color-surface-2))] text-brand-strong/50"
							>
								<Icon name="local_florist" size={40} />
							</span>
						{/if}
					</span>
					<span
						class="mt-4 block font-[family-name:var(--sf-display)] text-xl text-ink italic sm:text-2xl {i %
							2 ===
						1
							? 'sm:mt-12'
							: ''}"
					>
						{c.name}
					</span>
					<span class="text-xs text-ink-mute tabular-nums">
						{c.count} product{c.count === 1 ? '' : 's'}
					</span>
				</a>
			</li>
		{/each}
	</ul>
{:else if theme.id === 'studio'}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<ul class="border-b border-ink" onpointermove={track} onpointerleave={() => (hovered = null)}>
		{#each tiles as c, i (c.id)}
			<li class="border-t border-ink" use:reveal={Math.min(i, 5) * 60}>
				<a
					href="/products?category={c.slug}"
					class="group flex items-center gap-4 py-4 sm:gap-8 sm:py-5"
					onpointerenter={(e) => e.pointerType === 'mouse' && (hovered = c)}
				>
					<span
						class="w-8 shrink-0 text-[11px] font-semibold tracking-[0.2em] text-ink-mute tabular-nums"
					>
						{pad2(i + 1)}
					</span>
					<span class="studio-row min-w-0 flex-1 truncate text-ink">{c.name}</span>
					<span
						class="hidden text-[11px] font-semibold tracking-[0.2em] text-ink-mute uppercase tabular-nums sm:inline"
					>
						{c.count} item{c.count === 1 ? '' : 's'}
					</span>
					{#if c.image}
						<img
							src={c.image}
							alt=""
							loading="lazy"
							class="size-10 shrink-0 object-cover grayscale [@media(hover:hover)]:hidden"
						/>
					{/if}
					<span
						class="grid size-10 shrink-0 place-items-center border border-ink transition-colors duration-300 group-hover:bg-ink group-hover:text-white"
					>
						<Icon name="north_east" size={18} />
					</span>
				</a>
			</li>
		{/each}
	</ul>
	{#if hovered?.image}
		<img
			src={hovered.image}
			alt=""
			class="studio-follow pointer-events-none fixed z-30 hidden aspect-[4/5] w-56 object-cover shadow-2xl [@media(hover:hover)]:block"
			style:left="{px}px"
			style:top="{py}px"
		/>
	{/if}
{:else}
	<ul
		class="bz-stories -mx-4 flex gap-4 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:flex-wrap sm:gap-6 sm:px-0"
	>
		<li class="shrink-0" use:reveal>
			<a href="/products" class="group flex w-24 flex-col items-center gap-2 sm:w-28">
				<span class="bz-ring">
					<span class="grid size-full place-items-center rounded-full bg-ink text-white">
						<Icon name="apps" size={30} />
					</span>
				</span>
				<span class="text-center text-sm leading-tight font-bold text-ink">Shop all</span>
			</a>
		</li>
		{#each tiles as c, i (c.id)}
			<li class="shrink-0" use:reveal={Math.min(i + 1, 6) * 60}>
				<a
					href="/products?category={c.slug}"
					class="group flex w-24 flex-col items-center gap-2 sm:w-28"
				>
					<span class="bz-ring">
						{#if c.image}
							<img
								src={c.image}
								alt=""
								loading="lazy"
								class="size-full rounded-full bg-surface object-cover transition-transform duration-500 ease-(--ease-spring) group-hover:scale-110"
							/>
						{:else}
							<span class="grid size-full place-items-center rounded-full bg-brand-soft text-brand">
								<Icon name="category" size={30} />
							</span>
						{/if}
					</span>
					<span class="line-clamp-2 text-center text-sm leading-tight font-bold text-ink">
						{c.name}
					</span>
					<span class="-mt-1.5 text-[11px] text-ink-mute tabular-nums">{c.count}</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.lotus-caps,
	.bz-stories {
		scrollbar-width: none;
	}
	.studio-row {
		font-family: var(--sf-display);
		font-weight: 740;
		font-stretch: 118%;
		font-size: clamp(1.2rem, 5.4vw, 4.4rem);
		line-height: 1;
		letter-spacing: -0.045em;
		text-transform: uppercase;
		transition:
			transform 0.5s var(--ease-spring),
			color 0.3s;
	}
	.group:hover .studio-row {
		transform: translateX(0.35em);
	}
	.studio-follow {
		translate: 24px -50%;
		rotate: -3deg;
		animation: studio-pop 0.35s var(--ease-spring) both;
	}
	@keyframes studio-pop {
		from {
			opacity: 0;
			scale: 0.85;
		}
	}
	.bz-ring {
		display: block;
		width: 100%;
		aspect-ratio: 1;
		padding: 4px;
		border-radius: 999px;
		background: conic-gradient(
			from 200deg,
			var(--sf-marigold),
			var(--color-brand),
			#e7739b,
			var(--sf-marigold)
		);
		transition:
			rotate 0.6s var(--ease-spring),
			scale 0.4s var(--ease-spring);
	}
	.bz-ring > :global(*) {
		outline: 3px solid var(--color-canvas);
	}
	.group:hover .bz-ring {
		scale: 1.05;
	}
</style>
