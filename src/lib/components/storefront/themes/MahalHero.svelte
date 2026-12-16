<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import Icon from '$lib/components/Icon.svelte';
	import MahalArch from './MahalArch.svelte';
	import { Autoplay } from '$lib/storefront/autoplay.svelte';
	import { fitLines } from '$lib/storefront/headline';
	import { fitWindow, monogram, photoShape } from '$lib/storefront/motion';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Mahal home hero, a palace arcade exactly one window tall. Each photo
	 * stands whole inside its own scalloped arch, cut to the photo's shape,
	 * under a small lamp that sways. The next one waits beside it, smaller, as
	 * if further off; when the slide changes the arcade walks forward, and
	 * choosing the waiting arch brings it to the front. On phones the front arch
	 * stands above the words.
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

	const auto = new Autoplay(() => slides.length, 7000);
	let still = $state(false);
	onMount(() => {
		still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		return auto.start();
	});
	const current = $derived(slides[auto.index] as StorefrontSlide | undefined);

	/** Each photo's own width ÷ height, filled in as it loads. */
	let shapes = $state<Record<string, number>>({});
	const shapeOf = (s: StorefrontSlide) => shapes[s.id] ?? (s.layout === 'product' ? 1 : 1.4);

	/**
	 * How far along the endless arcade we are. Arches are keyed by their place
	 * in it, so an arch keeps its identity while it walks forward, and the one
	 * leaving at the front is not the one arriving at the back.
	 */
	let place = $state(0);
	const wrap = (at: number, n: number) => ((at % n) + n) % n;
	$effect(() => {
		const i = auto.index;
		untrack(() => {
			const n = slides.length;
			if (!n) return;
			const at = wrap(place, n);
			if (at !== i) place += auto.dir > 0 ? wrap(i - at, n) : -wrap(at - i, n);
		});
	});
	const arches = $derived(
		Array.from({ length: Math.min(slides.length, 2) }, (_, k) => {
			const index = wrap(place + k, slides.length);
			return { at: place + k, k, index, slide: slides[index]! };
		})
	);

	const headline = $derived(current?.title || title);
	const wide = $derived(fitLines(headline, 'mahal', 1.5, 4));
	const tall = $derived(fitLines(headline, 'mahal', 4.5, 2));

	const walk = $derived({ duration: still ? 0 : 900, easing: cubicOut });
	/** Arches arrive from, and leave to, the side the arcade is walking. */
	function pass(_node: Element, { leaving }: { leaving: boolean }) {
		const side = auto.dir > 0 === leaving ? -1 : 1;
		return {
			duration: still ? 0 : 700,
			easing: cubicOut,
			css: (t: number, u: number) => `opacity: ${t}; translate: ${side * u * 5}rem 0`
		};
	}
</script>

{#snippet lamp()}
	<svg
		class="mahal-lamp"
		viewBox="0 0 40 96"
		preserveAspectRatio="xMidYMax meet"
		aria-hidden="true"
	>
		<path d="M20-90V50" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 2" />
		<path d="M14 54Q20 44 26 54Z" fill="currentColor" />
		<path d="M11 56h18l-3 22q-6 6-12 0Z" fill="none" stroke="currentColor" stroke-width="1.5" />
		<path class="mahal-flame" d="M20 60q6 8 0 14q-6-6 0-14Z" fill="#ffe3a3" />
		<path d="M20 81v9" stroke="currentColor" stroke-width="1.5" />
		<circle cx="20" cy="92" r="2.4" fill="currentColor" />
	</svg>
{/snippet}

<section aria-roledescription="carousel" aria-label="Featured from {storeName}">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="mahal-hero relative isolate overflow-hidden"
		data-hero
		use:fitWindow
		role="region"
		{...auto.region}
	>
		<div class="mahal-in mx-auto h-full max-w-[110rem]">
			<!-- The words -->
			<div class="mahal-copy">
				<div
					class="mahal-words"
					style:--wl={wide.lines}
					style:--wc={Math.max(wide.em, 3.5)}
					style:--tl={tall.lines}
					style:--tc={Math.max(tall.em, 4)}
				>
					{#key auto.index}
						<h1 class="mahal-title">{headline}</h1>
						<p class="mahal-line">
							{current?.subtitle || subtitle || 'Browse the collection and order online.'}
						</p>
					{/key}
					<div class="mahal-acts">
						<a href={current?.href ?? '/products'} class="mahal-go group">
							<span class="truncate">{current?.button ?? button}</span>
							<Icon
								name="east"
								size={18}
								class="transition-transform duration-300 group-hover:translate-x-1"
							/>
						</a>
						{#if auto.many}
							<div class="flex items-center">
								<button
									type="button"
									class="mahal-ctl"
									onclick={auto.prev}
									aria-label="Previous slide"
								>
									<Icon name="west" size={19} />
								</button>
								<button
									type="button"
									class="mahal-ctl"
									onclick={auto.toggle}
									aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
								>
									<svg class="mahal-ring" viewBox="0 0 40 40" aria-hidden="true">
										<circle cx="20" cy="20" r="18.5" />
										<circle
											cx="20"
											cy="20"
											r="18.5"
											pathLength="1"
											stroke-dasharray="1"
											stroke-dashoffset={1 - auto.progress}
										/>
									</svg>
									<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={19} filled />
								</button>
								<button type="button" class="mahal-ctl" onclick={auto.next} aria-label="Next slide">
									<Icon name="east" size={19} />
								</button>
							</div>
						{/if}
					</div>
				</div>
			</div>

			<!-- The arcade -->
			<div class="mahal-arcade">
				<div class="mahal-row">
					{#each arches as a (a.at)}
						<div
							class="mahal-niche k{a.k} {slides.length === 1 ? 'is-only' : ''}"
							style:--r={shapeOf(a.slide)}
							animate:flip={walk}
							in:pass={{ leaving: false }}
							out:pass={{ leaving: true }}
						>
							<MahalArch class="size-full"><span class="mahal-jaali"></span></MahalArch>
							{@render lamp()}
							<img
								src={a.slide.image}
								alt=""
								loading={a.k === 0 ? 'eager' : 'lazy'}
								fetchpriority={a.k === 0 ? 'high' : 'auto'}
								class="mahal-photo"
								use:photoShape={(r) => (shapes[a.slide.id] = r)}
							/>
							{#if a.k === 0}
								<a href={a.slide.href} class="absolute inset-0" tabindex="-1" aria-hidden="true">
									<span class="sr-only">{a.slide.button}</span>
								</a>
							{:else}
								<button
									type="button"
									class="absolute inset-0"
									onclick={() => auto.go(a.index, 1)}
									aria-label="Show slide {a.index + 1}: {a.slide.title || a.slide.button}"
								></button>
							{/if}
						</div>
					{:else}
						<div class="mahal-niche k0 is-only" style:--r={0.9}>
							<MahalArch class="size-full"><span class="mahal-jaali"></span></MahalArch>
							{@render lamp()}
							<span class="mahal-mono" aria-hidden="true">{monogram(storeName)}</span>
						</div>
					{/each}
				</div>
			</div>
		</div>
		<div class="mahal-floor" aria-hidden="true"></div>
	</div>
</section>

<style>
	/* One window tall: whatever is above the hero is taken off (fitWindow). */
	.mahal-hero {
		--floor: 0.9rem;
		height: calc(100svh - var(--hero-top, 4.5rem));
		min-height: 29rem;
		background:
			radial-gradient(70rem 40rem at 72% 100%, #fff8f2, transparent 70%), var(--color-canvas);
	}
	.mahal-in {
		display: flex;
		flex-direction: column-reverse;
		padding-bottom: var(--floor);
	}
	.mahal-floor {
		position: absolute;
		inset: auto 0 0;
		z-index: -1;
		height: var(--floor);
		border-top: 2px solid var(--sf-gold);
		background: var(--color-brand-deep);
	}

	/* Phones: the words below the arch, on the wine floor. */
	.mahal-copy {
		container-type: inline-size;
		flex: none;
		margin-bottom: calc(var(--floor) * -1);
		padding: 1.1rem 1.1rem 1.25rem;
		border-top: 2px solid var(--sf-gold);
		background: var(--color-brand-deep);
		text-align: center;
	}
	.mahal-title {
		font-family: var(--sf-display);
		font-size: min(
			calc(98cqw / var(--tc)),
			calc((5.5svh + var(--tl) * 1.6svh) / var(--tl)),
			4.5rem
		);
		font-weight: 400;
		line-height: 1.06;
		letter-spacing: 0.01em;
		text-transform: uppercase;
		text-wrap: balance;
		color: var(--color-canvas);
		animation: mahal-rise 1s var(--ease-spring) 0.1s both;
	}
	.mahal-line {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		margin: 0.5rem auto 0;
		max-width: 30rem;
		font-size: 0.9rem;
		line-height: 1.55;
		color: #f2d9d3;
		animation: mahal-rise 1s var(--ease-spring) 0.22s both;
	}
	@keyframes mahal-rise {
		from {
			opacity: 0;
			transform: translateY(18px);
		}
	}
	.mahal-acts {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 0.9rem;
	}
	.mahal-go {
		--fill: var(--sf-gilt);
		--line: rgb(77 10 31 / 0.4);
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
		height: 3rem;
		padding: 0 1.4rem;
		background: var(--fill);
		box-shadow:
			inset 0 0 0 4px var(--fill),
			inset 0 0 0 5px var(--line);
		color: var(--color-ink);
		font-family: var(--sf-display);
		font-size: 1rem;
		letter-spacing: 0.04em;
		transition:
			background-color 0.3s,
			box-shadow 0.3s;
	}
	.mahal-ctl {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.75rem;
		color: var(--sf-gilt);
		transition: color 0.2s;
	}
	.mahal-ring {
		position: absolute;
		inset: 0;
		margin: auto;
		width: 2.5rem;
		height: 2.5rem;
		rotate: -90deg;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
	}
	.mahal-ring circle:first-child {
		opacity: 0.3;
	}

	/* The arcade. An arch is as tall as its space; the photo inside keeps its
	   own shape: height = head (42% of the width) + photo + margins, and a
	   little more when a wide photo leaves height to spare. */
	.mahal-arcade {
		flex: 1;
		min-height: 0;
		padding: 0.5rem 1rem 0;
	}
	.mahal-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 100%;
		container-type: size;
	}
	.mahal-niche {
		--s: 1;
		--maxw: 100cqw;
		--pad: calc(clamp(0.7rem, 3cqh, 1.5rem) * var(--s));
		--ph: min(
			calc((100cqh * var(--s) - 1.84 * var(--pad)) / (1 + 0.42 * var(--r))),
			calc((var(--maxw) * var(--s) - 2 * var(--pad)) / var(--r))
		);
		--w: calc(var(--ph) * var(--r) + 2 * var(--pad));
		--own: calc(var(--w) * 0.42 + var(--ph) + var(--pad));
		--more: clamp(0px, 100cqh * var(--s) - var(--own), var(--w) * 0.3);
		position: relative;
		flex: none;
		width: var(--w);
		height: calc(var(--own) + var(--more));
		filter: drop-shadow(0 18px 22px rgb(58 15 29 / 0.22));
	}
	.mahal-photo {
		position: absolute;
		left: 50%;
		bottom: var(--pad);
		translate: -50% 0;
		width: calc(var(--ph) * var(--r));
		height: var(--ph);
		object-fit: cover;
		background: var(--color-surface);
		box-shadow: 0 0 0 1px var(--sf-gold);
	}
	.mahal-mono {
		position: absolute;
		inset: 36% 0 0;
		display: grid;
		place-items: center;
		font-family: var(--sf-display);
		font-size: calc(var(--w) * 0.42);
		color: var(--sf-gilt);
	}
	/* Pierced-stone lattice behind the photo. */
	.mahal-jaali {
		position: absolute;
		inset: 0;
		opacity: 0.16;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' fill='none' stroke='%23e8cc92'%3E%3Cpath d='M14 0Q18 10 28 14Q18 18 14 28Q10 18 0 14Q10 10 14 0Z'/%3E%3Ccircle cx='0' cy='0' r='4'/%3E%3Ccircle cx='28' cy='0' r='4'/%3E%3Ccircle cx='0' cy='28' r='4'/%3E%3Ccircle cx='28' cy='28' r='4'/%3E%3C/svg%3E");
	}
	.mahal-lamp {
		position: absolute;
		left: 50%;
		top: 0;
		width: calc(var(--w) * 0.15);
		height: calc(var(--w) * 0.36 + var(--more) * 0.5);
		translate: -50% 0;
		color: var(--sf-gilt);
		filter: drop-shadow(0 0 10px rgb(255 214 130 / 0.55));
		overflow: visible;
		clip-path: inset(0 -2rem -1rem);
		pointer-events: none;
		transform-origin: 50% 0;
		animation: mahal-sway 5s ease-in-out infinite alternate;
	}
	@keyframes mahal-sway {
		from {
			rotate: -4deg;
		}
		to {
			rotate: 4deg;
		}
	}
	.mahal-flame {
		transform-origin: 20px 74px;
		animation: mahal-flame 1.3s ease-in-out infinite alternate;
	}
	@keyframes mahal-flame {
		to {
			transform: scale(0.8, 1.15);
			opacity: 0.85;
		}
	}
	.k1 {
		display: none;
	}

	@media (min-width: 768px) and (min-aspect-ratio: 1/1) {
		.mahal-in {
			display: grid;
			grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.5fr);
		}
		.mahal-copy {
			container-type: size;
			margin: 0;
			padding: 0;
			border: 0;
			background: none;
			text-align: left;
		}
		.mahal-words {
			display: flex;
			flex-direction: column;
			justify-content: center;
			height: 100%;
			padding: 1rem 0 2rem clamp(1.5rem, 8cqw, 4rem);
		}
		.mahal-title {
			font-size: min(
				calc((98cqw - clamp(1.5rem, 8cqw, 4rem)) / var(--wc)),
				calc(50cqh / var(--wl)),
				6.5rem
			);
			line-height: 1;
			color: var(--color-brand);
		}
		.mahal-line {
			-webkit-line-clamp: 3;
			line-clamp: 3;
			margin: 1.1rem 0 0;
			max-width: 26rem;
			font-size: 1.05rem;
			color: var(--color-ink-soft);
		}
		.mahal-acts {
			flex-wrap: wrap;
			justify-content: flex-start;
			gap: 0.9rem 1.25rem;
			margin-top: 1.75rem;
		}
		.mahal-go {
			--fill: var(--color-brand);
			--line: var(--sf-gilt);
			height: 3.5rem;
			padding: 0 1.9rem;
			color: #fff;
			font-size: 1.08rem;
		}
		.mahal-go:hover {
			--fill: var(--color-brand-deep);
		}
		.mahal-ctl {
			width: 2.75rem;
			color: var(--color-brand);
		}
		.mahal-ctl:hover {
			color: var(--color-ink);
		}
		/* The front arch and the one waiting behind it, always whole. */
		.mahal-arcade {
			padding: 1rem clamp(1rem, 2.5vw, 2.5rem) 0 clamp(1rem, 2vw, 2rem);
		}
		.mahal-row {
			gap: 3cqw;
		}
		.mahal-niche {
			--maxw: 63cqw;
		}
		.mahal-niche.is-only {
			--maxw: 92cqw;
		}
		.mahal-niche.k1 {
			--s: 0.54;
			display: block;
			transform-origin: 50% 100%;
			transition: scale 0.5s var(--ease-spring);
		}
		.mahal-niche.k1:hover {
			scale: 1.04;
		}
	}
	@media (max-height: 620px) {
		.mahal-line {
			-webkit-line-clamp: 1;
			line-clamp: 1;
		}
	}
</style>
