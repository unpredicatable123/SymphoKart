<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Photo from '../Photo.svelte';
	import MahalArch from './MahalArch.svelte';
	import { reveal } from '$lib/storefront/motion';
	import { pad2 } from '$lib/storefront/autoplay.svelte';
	import type { Theme } from '$lib/storefront/themes';

	/**
	 * The store's categories in the theme's own form. Lotus: leaves,
	 * turned left and right in turn.
	 * Studio: a large type index, with the category's photo following the
	 * pointer. Bazaar: round "story" bubbles with a festive ring. Volt: a row of
	 * panels where the one under the pointer slides open. Mahal: an arcade of
	 * palace arches.
	 */
	type Tile = { id: string; name: string; slug: string; count: number; image: string | null };
	let { theme, tiles }: { theme: Theme; tiles: Tile[] } = $props();

	/** Volt: rows of at most five panels, as even as they can be. */
	const rows = $derived.by(() => {
		const count = Math.max(1, Math.ceil(tiles.length / 5));
		const per = Math.ceil(tiles.length / count);
		return Array.from({ length: count }, (_, r) => tiles.slice(r * per, (r + 1) * per));
	});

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
						class="lotus-leaf relative block aspect-[4/5] overflow-hidden bg-surface-2 ring-1 ring-line transition-[box-shadow] duration-500 group-hover:ring-4 group-hover:ring-brand-soft {i %
							2 ===
						1
							? 'is-turned sm:translate-y-8'
							: ''}"
					>
						{#if c.image}
							<Photo
								src={c.image}
								class="transition-transform duration-[1.2s] ease-(--ease-spring) group-hover:scale-[1.08]"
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
						<span
							class="relative size-12 shrink-0 overflow-hidden bg-surface grayscale [@media(hover:hover)]:hidden"
						>
							<Photo src={c.image} />
						</span>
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
		<span
			class="studio-follow pointer-events-none fixed z-30 hidden aspect-[4/5] w-56 overflow-hidden bg-surface shadow-2xl [@media(hover:hover)]:block"
			style:left="{px}px"
			style:top="{py}px"
		>
			{#key hovered.image}<Photo src={hovered.image} loading="eager" />{/key}
		</span>
	{/if}
{:else if theme.id === 'volt'}
	<div class="grid gap-[0.6rem]">
		{#each rows as row, r (r)}
			<ul class="volt-panels" use:reveal>
				{#each row as c, i (c.id)}
					<li class="volt-panel" class:is-first={i === (r % 2 ? row.length - 1 : 0)}>
						<a href="/products?category={c.slug}">
							<span class="volt-pic">
								{#if c.image}
									<Photo src={c.image} />
								{:else}
									<Icon name="category" size={52} class="text-ink-faint" />
								{/if}
							</span>
							<span class="volt-label">
								<span class="min-w-0">
									<span class="volt-cat">{c.name}</span>
									<span class="block text-[13px] text-ink-mute tabular-nums">
										{c.count} product{c.count === 1 ? '' : 's'}
									</span>
								</span>
								<span class="volt-arrow"><Icon name="arrow_forward" size={20} /></span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/each}
	</div>
{:else if theme.id === 'mahal'}
	<ul class="mahal-arcade">
		{#each tiles as c, i (c.id)}
			<li use:reveal={(i % 4) * 110}>
				<a href="/products?category={c.slug}" class="group block text-center">
					<MahalArch class="aspect-[5/7] w-full [--photo-top:16%]">
						{#if c.image}
							<Photo
								src={c.image}
								class="transition-transform duration-[1.4s] ease-(--ease-spring) group-hover:scale-[1.08]"
							/>
						{:else}
							<span class="absolute inset-0 grid place-items-center pt-[20%] text-[var(--sf-gilt)]">
								<Icon name="local_florist" size={44} />
							</span>
						{/if}
					</MahalArch>
					<span class="block h-2 border-t-2 border-[var(--sf-gold)] bg-brand-deep"></span>
					<span
						class="mt-4 line-clamp-2 font-[family-name:var(--sf-display)] text-lg leading-tight tracking-[0.04em] text-ink uppercase transition-colors group-hover:text-brand sm:text-xl"
					>
						{c.name}
					</span>
					<span class="mt-1 block text-xs text-ink-mute tabular-nums">
						{c.count} piece{c.count === 1 ? '' : 's'}
					</span>
				</a>
			</li>
		{/each}
	</ul>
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
							<span class="relative block size-full overflow-hidden rounded-full bg-surface">
								<Photo
									src={c.image}
									round
									class="transition-transform duration-500 ease-(--ease-spring) group-hover:scale-110"
								/>
							</span>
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
	/* Volt: the panels share the row; the one being looked at takes more of it. */
	.volt-panels {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
	}
	.volt-panel {
		min-width: 0;
		overflow: hidden;
		height: 13rem;
		background: var(--color-surface);
	}
	.volt-panel:last-child:nth-child(odd) {
		grid-column: span 2;
	}
	.volt-panel a {
		display: flex;
		flex-direction: column;
		height: 100%;
	}
	.volt-panel a:focus-visible {
		outline: 3px solid var(--color-brand);
		outline-offset: -3px;
	}
	.volt-pic {
		flex: 1;
		min-height: 0;
		display: grid;
		position: relative;
		grid-template: 100% / 100%;
		place-items: center;
		overflow: hidden;
		background: radial-gradient(circle, var(--color-line) 1px, transparent 1.4px) 0 0 / 18px 18px;
	}
	.volt-label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.8rem 0.9rem;
	}
	.volt-cat {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--sf-display);
		font-size: 1.1rem;
		font-weight: 700;
		line-height: 1.2;
		letter-spacing: -0.01em;
		color: var(--color-ink);
	}
	.volt-arrow {
		display: none;
	}
	@media (min-width: 768px) {
		.volt-panels {
			display: flex;
			height: clamp(20rem, 34vw, 28rem);
		}
		.volt-panel {
			flex: 1 1 0;
			height: auto;
			transition: flex-grow 0.7s var(--ease-spring);
		}
		.volt-panels:not(:hover, :focus-within) .volt-panel.is-first,
		.volt-panel:is(:hover, :focus-within) {
			flex-grow: 2.4;
		}
		.volt-cat {
			font-size: 1.35rem;
		}
		.volt-arrow {
			display: grid;
			place-items: center;
			flex: none;
			width: 2.5rem;
			height: 2.5rem;
			margin-right: -3.5rem;
			background: var(--sf-spark);
			color: var(--color-ink);
			clip-path: polygon(0 0, 70% 0, 100% 30%, 100% 100%, 30% 100%, 0 70%);
			opacity: 0;
			transition:
				margin-right 0.5s var(--ease-spring),
				opacity 0.3s;
		}
		.volt-label {
			overflow: hidden;
		}
		.volt-panels:not(:hover, :focus-within) .is-first .volt-arrow,
		.volt-panel:is(:hover, :focus-within) .volt-arrow {
			margin-right: 0;
			opacity: 1;
		}
	}

	/* Mahal: one to four arches a row, always filling it; odd ones out centre. */
	.mahal-arcade {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 2rem 0.9rem;
	}
	.mahal-arcade > li {
		width: calc((100% - 0.9rem) / 2);
		max-width: 19rem;
	}
	@media (min-width: 768px) {
		.mahal-arcade {
			gap: 2.75rem 1.5rem;
		}
		.mahal-arcade > li {
			width: calc((100% - 4.5rem) / 4);
		}
	}

	/* A leaf: two opposite corners swept round, so the photo keeps the others. */
	.lotus-leaf {
		border-radius: clamp(2.5rem, 5vw, 4.5rem) 1.25rem;
		transition-property: box-shadow, border-radius;
	}
	.lotus-leaf.is-turned {
		border-radius: 1.25rem clamp(2.5rem, 5vw, 4.5rem);
	}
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
