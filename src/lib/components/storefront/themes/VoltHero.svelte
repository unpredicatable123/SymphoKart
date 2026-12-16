<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { Autoplay } from '$lib/storefront/autoplay.svelte';
	import { fitLines } from '$lib/storefront/headline';
	import { fitWindow, monogram, photoShape } from '$lib/storefront/motion';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Volt home hero, a control board exactly one window tall. The large tile is
	 * cut in two by a slash: the words on electric blue, the photo on a dotted
	 * bench in its own shape (never cropped), leaning towards the pointer. A
	 * bright line scans each new photo in. Every slide also has a small tile:
	 * the one playing lights up and fills as its time runs, and choosing
	 * another brings it onto the board.
	 */
	let {
		slides,
		title,
		subtitle,
		button,
		storeName
	}: {
		slides: StorefrontSlide[];
		title: string;
		subtitle: string | null;
		button: string;
		storeName: string;
	} = $props();

	const auto = new Autoplay(() => slides.length, 6500);
	onMount(() => auto.start());
	const current = $derived(slides[auto.index] as StorefrontSlide | undefined);

	/** Each photo's own width ÷ height, filled in as it loads. */
	let shapes = $state<Record<string, number>>({});
	const shapeOf = (s: StorefrontSlide) => shapes[s.id] ?? (s.layout === 'product' ? 1 : 1.4);

	/** A wide photo gets a wider bench; the slash slides to make room. */
	const bench = $derived(
		current ? Math.min(1.55, Math.max(1, 0.75 + shapeOf(current) * 0.45)).toFixed(2) : 1.1
	);

	const headline = $derived(current?.title || title);
	const wide = $derived(fitLines(headline, 'volt', 1.5, 4));
	const tall = $derived(fitLines(headline, 'volt', 4, 3));
	const line = $derived(current?.subtitle || subtitle);

	// The photo leans towards the pointer (mouse only).
	let mx = $state(0);
	let my = $state(0);
	function lean(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		mx = ((e.clientX - r.left) / r.width) * 2 - 1;
		my = ((e.clientY - r.top) / r.height) * 2 - 1;
	}
</script>

<section
	class="overflow-x-clip"
	aria-roledescription="carousel"
	aria-label="Featured from {storeName}"
>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="volt-hero mx-auto grid max-w-[110rem] gap-2 px-4 pt-2 pb-3 sm:gap-3 sm:px-6 sm:pb-5 {auto.many
			? 'has-side'
			: ''}"
		data-hero
		use:fitWindow
		role="region"
		{...auto.region}
	>
		<!-- The board -->
		<div class="volt-board volt-cut" style:--bench="{bench}fr">
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				class="volt-bench"
				style:--mx={mx}
				style:--my={my}
				onpointermove={lean}
				onpointerleave={() => (mx = my = 0)}
			>
				{#each slides as s, i (s.id)}
					<a
						href={s.href}
						class="volt-photo {i === auto.index ? 'is-active' : ''}"
						style:--r={shapeOf(s)}
						tabindex="-1"
						aria-hidden="true"
					>
						<span class="volt-shot">
							<img
								src={s.image}
								alt=""
								loading={i === 0 ? 'eager' : 'lazy'}
								fetchpriority={i === 0 ? 'high' : 'auto'}
								use:photoShape={(r) => (shapes[s.id] = r)}
							/>
							<span class="volt-scan"></span>
						</span>
					</a>
				{:else}
					<span class="volt-mark" aria-hidden="true">{monogram(storeName)}</span>
				{/each}
			</div>

			<div class="volt-panel">
				<div
					class="volt-copy"
					style:--wl={wide.lines}
					style:--wc={Math.max(wide.em, 3)}
					style:--tl={tall.lines}
					style:--tc={Math.max(tall.em, 3)}
				>
					{#key auto.index}
						<h1 class="volt-title"><span>{headline}</span></h1>
						{#if line}<p class="volt-line">{line}</p>{/if}
					{/key}
					<a href={current?.href ?? '/products'} class="volt-go group">
						<span class="truncate">{current?.button ?? button}</span>
						<Icon
							name="arrow_forward"
							size={20}
							class="transition-transform duration-300 group-hover:translate-x-1"
						/>
					</a>
				</div>
			</div>
		</div>

		<!-- A tile for every slide -->
		{#if auto.many}
			<div class="volt-side">
				{#each slides as s, i (s.id)}
					{@const on = i === auto.index}
					<button
						type="button"
						class="volt-tile {on ? 'is-on' : ''}"
						onclick={() => auto.go(i)}
						aria-label="Show slide {i + 1}: {s.title || s.button}"
						aria-current={on ? 'true' : undefined}
					>
						{#if on}
							<span class="volt-fill" style:transform="scaleX({auto.progress})"></span>
						{/if}
						<span class="volt-thumb"><img src={s.image} alt="" loading="lazy" /></span>
						<span class="volt-name">{s.title || s.button}</span>
					</button>
				{/each}
				<div class="volt-ctl">
					<button type="button" onclick={auto.prev} aria-label="Previous slide">
						<Icon name="chevron_left" size={22} />
					</button>
					<button
						type="button"
						onclick={auto.toggle}
						aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
					>
						<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={20} filled />
					</button>
					<button type="button" onclick={auto.next} aria-label="Next slide">
						<Icon name="chevron_right" size={22} />
					</button>
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	/* One window tall: whatever is above the hero is taken off (fitWindow). */
	.volt-hero {
		height: calc(100svh - var(--hero-top, 4.5rem));
		min-height: 28rem;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
	}
	.volt-hero.has-side {
		grid-template-rows: minmax(0, 1fr) auto;
	}
	.volt-cut {
		--cut: 1.1rem;
		clip-path: polygon(
			var(--cut) 0,
			100% 0,
			100% calc(100% - var(--cut)),
			calc(100% - var(--cut)) 100%,
			0 100%,
			0 var(--cut)
		);
	}

	.volt-board {
		position: relative;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		background: var(--color-surface);
		min-height: 0;
	}
	/* Phones: the photo above, the words below, the slash running across. */
	.volt-panel {
		--slash: 1.75rem;
		position: relative;
		z-index: 2;
		margin-top: calc(var(--slash) * -1);
		padding: calc(var(--slash) + 0.9rem) 1.1rem 1.2rem;
		background: var(--color-brand);
		color: #fff;
		clip-path: polygon(0 var(--slash), 100% 0, 100% 100%, 0 100%);
		container-type: inline-size;
	}
	.volt-title {
		font-family: var(--sf-display);
		font-weight: 700;
		font-size: min(calc(96cqw / var(--tc)), calc((6svh + var(--tl) * 2.2svh) / var(--tl)), 5rem);
		line-height: 1;
		letter-spacing: -0.03em;
		color: #fff;
		text-wrap: balance;
		overflow: hidden;
		padding-bottom: 0.06em;
	}
	.volt-title > span {
		display: block;
		animation: volt-rise 0.8s cubic-bezier(0.2, 0.8, 0.1, 1) both;
	}
	@keyframes volt-rise {
		from {
			transform: translateY(100%) skewY(4deg);
		}
	}
	.volt-line {
		margin-top: 0.5rem;
		max-width: 32rem;
		font-size: 0.9rem;
		line-height: 1.5;
		color: rgb(255 255 255 / 0.9);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		animation: volt-fade 0.7s var(--ease-out-soft) 0.25s both;
	}
	@keyframes volt-fade {
		from {
			opacity: 0;
			transform: translateX(-14px);
		}
	}
	.volt-go {
		--cut: 0.7rem;
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		max-width: 100%;
		height: 3rem;
		margin-top: 0.9rem;
		padding: 0 1.4rem;
		background: var(--sf-spark);
		color: var(--color-ink);
		font-family: var(--sf-display);
		font-size: 1rem;
		font-weight: 700;
		clip-path: polygon(
			0 0,
			calc(100% - var(--cut)) 0,
			100% var(--cut),
			100% 100%,
			var(--cut) 100%,
			0 calc(100% - var(--cut))
		);
		transition: background-color 0.2s;
	}
	.volt-go:hover {
		background: #fff;
	}
	/* The clip would cut a normal focus ring off. */
	.volt-go:focus-visible {
		outline: 3px solid var(--color-ink);
		outline-offset: -6px;
	}

	/* The bench: a dotted surface the photo lies on. */
	.volt-bench {
		position: relative;
		min-height: 0;
		container-type: size;
		background: radial-gradient(circle, var(--color-line-2) 1px, transparent 1.4px) 0 0 / 22px 22px;
		perspective: 1100px;
	}
	.volt-photo {
		--h: min(100cqh - 4.4rem, calc((100cqw - 3rem) / var(--r)));
		position: absolute;
		left: 50%;
		top: calc(50% - 0.6rem);
		height: var(--h);
		width: calc(var(--h) * var(--r));
		translate: -50% -50%;
		visibility: hidden;
		transform: rotateY(calc(var(--mx) * 7deg)) rotateX(calc(var(--my) * -5deg));
		transition:
			transform 0.5s var(--ease-out-soft),
			visibility 0s linear 0.5s;
	}
	.volt-photo.is-active {
		z-index: 1;
		visibility: visible;
		transition:
			transform 0.5s var(--ease-out-soft),
			visibility 0s;
	}
	/* Corner marks around the photo. */
	.volt-photo::before {
		content: '';
		position: absolute;
		inset: -0.6rem;
		--c: var(--color-ink);
		--l: 1.1rem;
		background:
			linear-gradient(var(--c) 0 0) 0 0 / var(--l) 2px,
			linear-gradient(var(--c) 0 0) 0 0 / 2px var(--l),
			linear-gradient(var(--c) 0 0) 100% 0 / var(--l) 2px,
			linear-gradient(var(--c) 0 0) 100% 0 / 2px var(--l),
			linear-gradient(var(--c) 0 0) 0 100% / var(--l) 2px,
			linear-gradient(var(--c) 0 0) 0 100% / 2px var(--l),
			linear-gradient(var(--c) 0 0) 100% 100% / var(--l) 2px,
			linear-gradient(var(--c) 0 0) 100% 100% / 2px var(--l);
		background-repeat: no-repeat;
		opacity: 0;
		scale: 1.12;
		transition:
			opacity 0.3s,
			scale 0.3s;
	}
	.volt-photo.is-active::before {
		opacity: 1;
		scale: 1;
		transition:
			opacity 0.4s 0.5s,
			scale 0.7s var(--ease-spring) 0.5s;
	}
	.volt-shot {
		position: absolute;
		inset: 0;
		overflow: hidden;
		clip-path: polygon(0 0, 0 0, 0 100%, 0 100%);
	}
	.volt-photo.is-active .volt-shot {
		animation: volt-wipe 0.95s cubic-bezier(0.65, 0, 0.2, 1) 0.1s forwards;
	}
	@keyframes volt-wipe {
		from {
			clip-path: polygon(-30% 0, 0 0, -30% 100%, -30% 100%);
		}
		to {
			clip-path: polygon(-30% 0, 130% 0, 100% 100%, -30% 100%);
		}
	}
	.volt-shot img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.volt-photo.is-active .volt-scan {
		position: absolute;
		inset: -2% auto -2% -12%;
		width: 8%;
		background: linear-gradient(90deg, transparent, var(--sf-spark));
		transform: skewX(-12deg);
		animation: volt-scan 1.1s cubic-bezier(0.65, 0, 0.2, 1) 0.1s forwards;
	}
	@keyframes volt-scan {
		to {
			left: 118%;
		}
	}
	.volt-mark {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-family: var(--sf-display);
		font-weight: 700;
		font-size: min(52cqh, 40cqw);
		color: var(--color-brand);
	}

	/* The small tiles: photos in a row on phones, a column beside the board on computers. */
	.volt-side {
		display: flex;
		gap: 0.5rem;
		min-width: 0;
	}
	.volt-tile {
		position: relative;
		flex: 1 1 0;
		display: flex;
		align-items: center;
		gap: 0.9rem;
		min-width: 0;
		height: 3.75rem;
		overflow: hidden;
		background: var(--color-surface);
		color: var(--color-ink);
		text-align: left;
		transition:
			background-color 0.35s,
			color 0.35s;
	}
	.volt-tile:hover {
		background: var(--color-brand-soft);
	}
	.volt-tile.is-on {
		background: var(--color-ink);
		color: #fff;
	}
	.volt-fill {
		position: absolute;
		inset: auto 0 0;
		z-index: 2;
		height: 4px;
		background: var(--sf-spark);
		transform-origin: left;
	}
	.volt-thumb {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0.4rem;
	}
	.volt-thumb img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.volt-name {
		display: none;
	}
	/* Phones swipe, or tap a tile; pause stays within reach. */
	.volt-ctl {
		display: grid;
		flex: none;
		width: 2.75rem;
	}
	.volt-ctl button {
		display: grid;
		place-items: center;
		background: var(--color-surface);
		color: var(--color-ink);
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.volt-ctl button:hover {
		background: var(--color-ink);
		color: #fff;
	}
	.volt-ctl button:not(:nth-child(2)) {
		display: none;
	}

	@media (min-width: 768px) and (min-aspect-ratio: 1/1) {
		.volt-hero,
		.volt-hero.has-side {
			grid-template-rows: minmax(0, 1fr);
		}
		.volt-hero.has-side {
			grid-template-columns: minmax(0, 1fr) clamp(11rem, 21vw, 21rem);
		}
		.volt-cut {
			--cut: 2rem;
		}
		.volt-board {
			grid-template-rows: none;
			grid-template-columns: minmax(0, 1fr) minmax(0, var(--bench));
			transition: grid-template-columns 0.8s var(--ease-spring);
		}
		.volt-panel {
			--slash: min(9vw, 8.5rem);
			order: -1;
			margin: 0 calc(var(--slash) * -0.62) 0 0;
			padding: 0;
			clip-path: polygon(0 0, 100% 0, calc(100% - var(--slash)) 100%, 0 100%);
			container-type: size;
		}
		.volt-copy {
			display: flex;
			flex-direction: column;
			justify-content: flex-end;
			align-items: flex-start;
			height: 100%;
			padding: clamp(1.25rem, 5cqh, 3rem) calc(var(--slash) * 0.85) clamp(1.25rem, 6cqh, 3rem)
				clamp(1.25rem, 6cqw, 3.5rem);
		}
		.volt-title {
			font-size: min(
				calc((98cqw - var(--slash) * 0.85 - clamp(1.25rem, 6cqw, 3.5rem)) / var(--wc)),
				calc(56cqh / var(--wl)),
				8.5rem
			);
			line-height: 0.95;
		}
		.volt-line {
			margin-top: 1rem;
			max-width: min(28rem, 86%);
			font-size: 1rem;
			-webkit-line-clamp: 3;
			line-clamp: 3;
		}
		.volt-go {
			height: 3.5rem;
			margin-top: 1.5rem;
			padding: 0 1.75rem;
			font-size: 1.1rem;
		}
		.volt-photo {
			--h: min(100cqh - 5rem, calc((100cqw - 6rem) / var(--r)));
			top: 50%;
			left: 53%;
		}
		.volt-side {
			flex-direction: column;
			gap: 0.75rem;
		}
		.volt-tile {
			height: auto;
			min-height: 0;
		}
		.volt-thumb {
			flex: none;
			width: 42%;
			max-width: 9rem;
			padding: 0.6rem;
			transition: scale 0.5s var(--ease-spring);
		}
		.volt-tile:hover .volt-thumb {
			scale: 1.08;
		}
		.volt-name {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			overflow: hidden;
			padding-right: 0.9rem;
			font-family: var(--sf-display);
			font-size: clamp(0.95rem, 1.35vw, 1.3rem);
			font-weight: 600;
			line-height: 1.12;
		}
		.volt-ctl {
			grid-template-columns: repeat(3, 1fr);
			gap: 2px;
			width: auto;
			height: 2.75rem;
		}
		.volt-ctl button:not(:nth-child(2)) {
			display: grid;
		}
	}
	.volt-tile:focus-visible,
	.volt-ctl button:focus-visible {
		outline: 3px solid var(--color-brand);
		outline-offset: -3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.volt-photo.is-active .volt-scan {
			display: none;
		}
	}
</style>
