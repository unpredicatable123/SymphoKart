<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Photo from '../Photo.svelte';
	import { Autoplay } from '$lib/storefront/autoplay.svelte';
	import { fitLines, textWidth } from '$lib/storefront/headline';
	import { fitWindow, photoShape } from '$lib/storefront/motion';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Bazaar home hero, a festive full-width slider. Each slide floods the
	 * screen with its own pastel, a giant white word sits behind the photo
	 * (tilted like a polaroid), and the store's other product photos float
	 * around it as round chips at different depths. Slides wipe in from the
	 * side they come from; chips follow the pointer a little.
	 */
	let {
		slides,
		chips,
		title,
		subtitle,
		button,
		storeName
	}: {
		slides: StorefrontSlide[];
		/** Product photos from the home page sections, for the floating chips. */
		chips: string[];
		title: string;
		subtitle: string | null;
		button: string;
		storeName: string;
	} = $props();

	const PASTELS = ['#c9b8e3', '#bcdc95', '#f5dd92', '#f4b8c6', '#b3d8ea'];

	/** Without slides the hero still shows: one panel with the store's own words. */
	const panels = $derived<StorefrontSlide[]>(
		slides.length
			? slides
			: [{ id: 'store', image: '', title, subtitle, button, href: '/products' }]
	);
	const auto = new Autoplay(() => panels.length, 6000);
	onMount(() => auto.start());
	const current = $derived(panels[auto.index]!);

	/** The giant word: the slide title's first word, else the store's name. */
	function word(s: StorefrontSlide) {
		const w = (s.title || storeName).trim().split(/\s+/)[0] ?? '';
		return w.replace(/[^\p{L}\p{N}%₹&'-]/gu, '').slice(0, 10) || storeName.slice(0, 10);
	}
	/** Each photo's own width ÷ height, filled in as it loads, so its card fits it. */
	let shapes = $state<Record<string, number>>({});

	/** Each slide floats a different set of chips (never its own photo). */
	function chipsFor(i: number, own: string) {
		const pool = chips.filter((c) => c !== own);
		if (!pool.length) return [];
		const out: string[] = [];
		for (let k = 0; k < Math.min(6, pool.length); k++) out.push(pool[(i * 2 + k) % pool.length]!);
		return out;
	}

	// Chips and the card lean towards the pointer (mouse only).
	let mx = $state(0);
	let my = $state(0);
	function move(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		mx = ((e.clientX - r.left) / r.width) * 2 - 1;
		my = ((e.clientY - r.top) / r.height) * 2 - 1;
	}
</script>

<section aria-roledescription="carousel" aria-label="Featured from {storeName}">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="bz-hero relative isolate overflow-hidden"
		data-hero
		use:fitWindow
		style:--mx={mx}
		style:--my={my}
		style:background={PASTELS[auto.index % PASTELS.length]}
		role="region"
		onpointermove={move}
		{...auto.region}
	>
		{#each panels as s, i (s.id)}
			{@const active = i === auto.index}
			{@const prev = i === auto.previous}
			{@const w = word(s)}
			{@const beside = fitLines(s.title ?? '', 'bazaar', 1.7, 4)}
			{@const below = fitLines(s.title ?? '', 'bazaar', 4.5, 3)}
			<div
				class="bz-slide absolute inset-0 {active ? 'is-active' : prev ? 'is-prev' : ''} {active &&
				auto.previous >= 0
					? auto.dir > 0
						? 'from-right'
						: 'from-left'
					: ''}"
				style:background={PASTELS[i % PASTELS.length]}
				style:--dir={auto.dir}
				role="group"
				aria-roledescription="slide"
				aria-label="{i + 1} of {panels.length}"
				aria-hidden={!active}
				inert={!active}
			>
				<div
					class="bz-inner absolute inset-0 {beside.lines > 2 ? 'is-long' : ''}"
					style:--r={s.image ? (shapes[s.id] ?? (s.layout === 'product' ? 1 : 0.85)) : 0}
					style:--wl={beside.lines}
					style:--wc={Math.max(beside.em, 1)}
					style:--tl={below.lines}
					style:--tc={Math.max(below.em, 1)}
				>
					<p class="bz-word" style:--em={Math.max(textWidth(w, 'bazaar'), 1.5)} aria-hidden="true">
						{w}
					</p>

					{#each chipsFor(i, s.image) as c, k (k)}
						<span class="bz-chip bz-chip-{k}" aria-hidden="true"><Photo src={c} round /></span>
					{/each}

					{#if s.image}
						<figure class="bz-card">
							<img
								src={s.image}
								alt=""
								loading={i === 0 ? 'eager' : 'lazy'}
								fetchpriority={i === 0 ? 'high' : 'auto'}
								class="size-full object-cover"
								use:photoShape={(r) => (shapes[s.id] = r)}
							/>
						</figure>
					{/if}

					<div
						class="bz-copy absolute inset-x-5 bottom-32 sm:right-auto sm:bottom-32 sm:left-12 lg:left-16"
					>
						{#if s.eyebrow}
							<p
								class="bz-rise bz-label mb-3 inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-ink uppercase backdrop-blur"
								style="--d: 250ms"
							>
								<Icon name="auto_awesome" size={14} filled class="text-brand" />
								{s.eyebrow}
							</p>
						{/if}
						{#if s.title}
							<svelte:element
								this={i === 0 ? 'h1' : 'h2'}
								class="bz-rise bz-title text-ink"
								style="--d: 340ms"
							>
								{s.title}
							</svelte:element>
						{:else if i === 0}
							<h1 class="sr-only">{storeName}</h1>
						{/if}
						{#if s.subtitle}
							<p
								class="bz-rise mt-2 hidden max-w-sm text-[15px] leading-snug font-medium text-ink/80 sm:block"
								style="--d: 430ms"
							>
								{s.subtitle}
							</p>
						{/if}
					</div>
				</div>
			</div>
		{/each}

		<!-- Controls -->
		<div
			class="absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 px-5 pb-6 sm:px-10 sm:pb-8"
		>
			{#if auto.many}
				<button type="button" class="bz-arrow" onclick={auto.prev} aria-label="Previous slide">
					<Icon name="west" size={22} />
				</button>
			{:else}
				<span></span>
			{/if}
			<div class="flex min-w-0 flex-col items-center gap-3">
				{#if auto.many}
					<div class="flex items-center gap-1.5">
						{#each panels as s, i (s.id)}
							<button
								type="button"
								class="relative h-2 overflow-hidden rounded-full bg-ink/20 transition-all duration-500 {i ===
								auto.index
									? 'w-9'
									: 'w-2 hover:bg-ink/40'}"
								onclick={() => auto.go(i)}
								aria-label="Show slide {i + 1}"
								aria-current={i === auto.index}
							>
								{#if i === auto.index}
									<span
										class="absolute inset-y-0 left-0 rounded-full bg-ink"
										style:width="{auto.progress * 100}%"
									></span>
								{/if}
							</button>
						{/each}
						<button
							type="button"
							class="ml-1 grid size-7 place-items-center rounded-full text-ink/70 hover:bg-white/50 hover:text-ink"
							onclick={auto.toggle}
							aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
						>
							<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={16} filled />
						</button>
					</div>
				{/if}
				<a
					href={current.href}
					class="group inline-flex h-12 max-w-full items-center gap-2 rounded-full bg-ink px-5 text-xs font-bold tracking-[0.1em] text-white uppercase shadow-[0_6px_0_0_rgb(0_0_0/0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_9px_0_0_rgb(0_0_0/0.18)] active:translate-y-0.5 active:shadow-none sm:px-7 sm:tracking-[0.22em]"
				>
					<span class="truncate">{current.button}</span>
					<Icon
						name="arrow_forward"
						size={16}
						class="transition-transform duration-300 group-hover:translate-x-1"
					/>
				</a>
			</div>
			{#if auto.many}
				<button type="button" class="bz-arrow" onclick={auto.next} aria-label="Next slide">
					<Icon name="east" size={22} />
				</button>
			{:else}
				<span></span>
			{/if}
		</div>
	</div>
</section>

<style>
	/* One window tall: whatever is above the hero is taken off (fitWindow). */
	.bz-hero {
		height: calc(100svh - var(--hero-top, 9.5rem));
		min-height: 26rem;
		container-type: size;
		touch-action: pan-y;
		transition: background-color 0.9s ease;
	}
	.bz-slide {
		visibility: hidden;
		z-index: 0;
	}
	.bz-slide.is-prev {
		visibility: visible;
		z-index: 10;
	}
	.bz-slide.is-active {
		visibility: visible;
		z-index: 20;
	}
	/* The new slide wipes in from the side it comes from… */
	.bz-slide.from-right {
		animation: bz-wipe-right 0.95s cubic-bezier(0.77, 0, 0.18, 1) both;
	}
	.bz-slide.from-left {
		animation: bz-wipe-left 0.95s cubic-bezier(0.77, 0, 0.18, 1) both;
	}
	@keyframes bz-wipe-right {
		from {
			clip-path: inset(0 0 0 100%);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	@keyframes bz-wipe-left {
		from {
			clip-path: inset(0 100% 0 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	/* …while the old one drifts away underneath it. */
	/* --h is the photo card's height; the headline takes the room it leaves. */
	.bz-inner {
		--h: min(calc(100cqh - 20rem), 44cqh, calc(72cqw / max(var(--r), 0.1)));
		--fs: min(
			clamp(1.9rem, 4vw, 3.2rem),
			calc((100cqw - 2.5rem) / var(--tc)),
			calc(14cqh / var(--tl))
		);
		transition: transform 0.95s cubic-bezier(0.77, 0, 0.18, 1);
	}
	.bz-slide.is-prev .bz-inner {
		transform: translateX(calc(var(--dir) * -12%));
	}

	.bz-word {
		position: absolute;
		left: 50%;
		top: 16cqh;
		translate: calc(-50% + var(--mx) * -10px) calc(-50% + var(--my) * -6px);
		font-family: var(--sf-display);
		font-weight: 800;
		font-size: min(calc(94cqw / var(--em)), 30cqh);
		line-height: 0.8;
		letter-spacing: -0.03em;
		text-transform: uppercase;
		white-space: nowrap;
		color: #fff;
		opacity: 0;
		scale: 1.12;
		transition:
			opacity 0.3s,
			scale 0s linear 1s;
		user-select: none;
	}
	:is(.is-active, .is-prev) .bz-word {
		opacity: 0.96;
		scale: 1;
		transition:
			opacity 0.8s ease 0.25s,
			scale 1.4s var(--ease-spring) 0.2s;
	}

	.bz-card {
		position: absolute;
		left: 50%;
		top: calc(50cqh - 4rem);
		height: var(--h);
		width: calc(var(--h) * var(--r));
		overflow: hidden;
		border-radius: 1.75rem;
		border: 7px solid #fff;
		background: #fff;
		box-shadow: 0 40px 70px -30px rgb(43 26 16 / 0.55);
		translate: calc(-50% + var(--mx) * 14px) calc(-50% + var(--my) * 10px);
		rotate: 8deg;
		scale: 0.85;
		opacity: 0;
		transition:
			opacity 0.3s,
			rotate 0s linear 1s,
			scale 0s linear 1s;
	}
	:is(.is-active, .is-prev) .bz-card {
		rotate: -5deg;
		scale: 1;
		opacity: 1;
		transition:
			opacity 0.6s ease 0.35s,
			rotate 1.2s var(--ease-spring) 0.35s,
			scale 1.2s var(--ease-spring) 0.35s,
			translate 0.4s ease-out;
	}
	@media (min-width: 640px) and (min-aspect-ratio: 1/1) {
		.bz-word {
			top: calc(50cqh - 3.5rem);
			font-size: min(calc(94cqw / var(--em)), 78cqh);
		}
		.bz-card {
			top: calc(50cqh - 3.5rem);
		}
		.bz-inner {
			--free: calc(50cqw - var(--h) * var(--r) / 2 - 6rem);
			--h: min(calc(100cqh - 12rem), calc(36cqw / max(var(--r), 0.1)));
			--fs: min(clamp(1.9rem, 4vw, 3.2rem), calc(var(--free) / var(--wc)), calc(38cqh / var(--wl)));
		}
		.bz-copy {
			max-width: min(var(--free), 34rem);
		}
	}

	.bz-chip {
		position: absolute;
		overflow: hidden;
		border-radius: 999px;
		background: #fff;
		border: 5px solid #fff;
		box-shadow: 0 20px 40px -20px rgb(43 26 16 / 0.5);
		opacity: 0;
		scale: 0.4;
		translate: calc(var(--mx) * var(--depth) * 1px) calc(var(--my) * var(--depth) * 1px);
		transition:
			opacity 0.3s,
			scale 0s linear 1s,
			translate 0.5s ease-out;
		animation: bz-bob var(--bob, 6s) ease-in-out infinite;
	}
	:is(.is-active, .is-prev) .bz-chip {
		opacity: 1;
		scale: 1;
		transition:
			opacity 0.6s ease var(--d),
			scale 0.9s var(--ease-spring) var(--d),
			translate 0.5s ease-out;
	}
	@keyframes bz-bob {
		50% {
			transform: translateY(-10px) rotate(3deg);
		}
	}
	.bz-chip-0 {
		--depth: 28;
		--d: 0.45s;
		--bob: 6.5s;
		width: 4.25rem;
		height: 4.25rem;
		top: 55%;
		left: 5%;
	}
	.bz-chip-1 {
		--depth: 40;
		--d: 0.55s;
		--bob: 5.2s;
		width: 4.5rem;
		height: 4.5rem;
		top: 27%;
		right: 4%;
	}
	.bz-chip-2,
	.bz-chip-3,
	.bz-chip-4 {
		display: none;
	}
	/* Two big, soft photos far behind, in the corners. */
	.bz-chip-4,
	.bz-chip-5 {
		--depth: 12;
		--d: 0.3s;
		--bob: 9s;
		width: 14rem;
		height: 14rem;
		filter: blur(10px);
		border: 0;
	}
	:is(.is-active, .is-prev) .bz-chip-4,
	:is(.is-active, .is-prev) .bz-chip-5 {
		opacity: 0.5;
	}
	.bz-chip-4 {
		top: -4rem;
		left: -5rem;
	}
	.bz-chip-5 {
		bottom: -5rem;
		right: -4rem;
		width: 17rem;
		height: 17rem;
	}
	/* A short window has no room beside the label for the lower chip. */
	@container (max-height: 31rem) {
		.bz-chip-0,
		.is-long .bz-label {
			display: none;
		}
	}
	@media (min-width: 640px) and (max-aspect-ratio: 1/1) {
		.bz-chip-0,
		.bz-chip-1 {
			width: 8rem;
			height: 8rem;
		}
	}
	@media (min-width: 640px) and (min-aspect-ratio: 1/1) {
		.bz-chip-0 {
			display: block;
			width: 7.5rem;
			height: 7.5rem;
			top: 14%;
			left: 10%;
		}
		.bz-chip-1 {
			width: 6rem;
			height: 6rem;
			top: 16%;
			right: 13%;
		}
		.bz-chip-2,
		.bz-chip-3,
		.bz-chip-4 {
			display: block;
		}
		.bz-chip-2 {
			--depth: 45;
			--d: 0.65s;
			--bob: 5.6s;
			width: 5rem;
			height: 5rem;
			top: 41%;
			left: 22%;
		}
		.bz-chip-3 {
			--depth: 24;
			--d: 0.75s;
			--bob: 7.2s;
			width: 8.5rem;
			height: 8.5rem;
			bottom: 24%;
			right: 9%;
		}
		/* …and these would sit on a long headline, or any in a short window. */
		.is-long .bz-chip-2 {
			display: none;
		}
		@container (max-height: 36rem) {
			.bz-chip-2,
			.is-long .bz-chip-0 {
				display: none;
			}
		}
	}

	.bz-title {
		font-family: var(--sf-display);
		font-weight: 800;
		font-size: var(--fs);
		line-height: 0.98;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	.bz-rise {
		opacity: 0;
		transform: translateY(20px);
		transition:
			opacity 0.25s,
			transform 0.25s;
	}
	:is(.is-active, .is-prev) .bz-rise {
		opacity: 1;
		transform: none;
		transition:
			opacity 0.7s ease var(--d),
			transform 0.9s var(--ease-spring) var(--d);
	}

	.bz-arrow {
		display: grid;
		place-items: center;
		flex: none;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		border: 2px solid var(--color-ink);
		color: var(--color-ink);
		transition:
			background-color 0.2s,
			color 0.2s,
			scale 0.2s;
	}
	.bz-arrow:hover {
		background: var(--color-ink);
		color: #fff;
		scale: 1.06;
	}
	@media (prefers-reduced-motion: reduce) {
		.bz-chip {
			animation: none;
		}
	}
</style>
