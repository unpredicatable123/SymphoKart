<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { Autoplay, pad2 } from '$lib/storefront/autoplay.svelte';
	import { fitLines } from '$lib/storefront/headline';
	import { fitWindow, monogram, photoShape } from '$lib/storefront/motion';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Studio home hero, an editorial cover exactly one window tall. The slide's
	 * headline runs across the top in wide capitals; under it the photo stands
	 * in a sharp frame cut to its own shape, so it is never cropped, opening
	 * like a shutter and developing from grey into colour. The next slide waits
	 * on the right, and a black bar at the bottom gives the store's facts.
	 */
	let {
		slides,
		title,
		subtitle,
		button,
		storeName,
		city,
		productCount
	}: {
		slides: StorefrontSlide[];
		title: string;
		subtitle: string | null;
		button: string;
		storeName: string;
		city: string | null;
		productCount: number;
	} = $props();

	const auto = new Autoplay(() => slides.length, 7000);
	onMount(() => auto.start());
	const current = $derived(slides[auto.index] as StorefrontSlide | undefined);
	const upNext = $derived(auto.many ? slides[(auto.index + 1) % slides.length] : undefined);

	/** Each photo's own width ÷ height, filled in as it loads. */
	let shapes = $state<Record<string, number>>({});
	const shapeOf = (s: StorefrontSlide) => shapes[s.id] ?? (s.layout === 'product' ? 1 : 1.4);

	const headline = $derived(current?.title || title);
	const words = $derived(headline.trim().split(/\s+/));
	const wide = $derived(fitLines(headline, 'studio', 7.5, 2));
	const tall = $derived(fitLines(headline, 'studio', 2.4, 3));
</script>

<section aria-roledescription="carousel" aria-label="Featured from {storeName}">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div class="studio-hero flex flex-col" data-hero use:fitWindow role="region" {...auto.region}>
		<div class="studio-stage min-h-0 flex-1">
			<div
				class="mx-auto flex h-full max-w-[110rem] flex-col gap-4 px-4 pt-3 pb-4 sm:px-8 lg:gap-6 lg:pb-6"
			>
				{#key headline}
					<h1
						class="studio-title shrink-0 text-ink"
						style:--wl={wide.lines}
						style:--wc={wide.em}
						style:--tl={tall.lines}
						style:--tc={tall.em}
					>
						{#each words as w, i (i)}
							<span class="studio-mask"><span style="--d: {80 + i * 80}ms">{w}</span></span>{' '}
						{/each}
					</h1>
				{/key}

				<div
					class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto] gap-x-3 gap-y-4 sm:gap-x-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)_minmax(0,1fr)] lg:grid-rows-1 lg:items-end lg:gap-10"
				>
					<!-- The photo, in its own shape -->
					<div class="studio-slot col-span-2 h-full min-h-0 lg:order-2 lg:col-span-1">
						{#each slides as s, i (s.id)}
							<a
								href={s.href}
								class="studio-photo {i === auto.index ? 'is-active' : ''}"
								style:--r={shapeOf(s)}
								tabindex="-1"
								aria-hidden="true"
							>
								<img
									src={s.image}
									alt=""
									loading={i === 0 ? 'eager' : 'lazy'}
									fetchpriority={i === 0 ? 'high' : 'auto'}
									use:photoShape={(r) => (shapes[s.id] = r)}
								/>
							</a>
						{:else}
							<div
								class="grid aspect-square h-full place-items-center bg-ink text-[clamp(4rem,12vw,9rem)] font-bold text-white"
								aria-hidden="true"
							>
								{monogram(storeName)}
							</div>
						{/each}
					</div>

					<!-- The slide's line and button -->
					<div class="studio-in min-w-0 self-end lg:order-1" style="--d: 500ms">
						<p
							class="hidden text-[11px] font-semibold tracking-[0.2em] text-ink-mute uppercase tabular-nums lg:block"
						>
							( {pad2(auto.index + 1)} / {pad2(Math.max(slides.length, 1))} )
						</p>
						{#key auto.index}
							<p
								class="studio-swap line-clamp-2 max-w-sm text-[14px] leading-relaxed text-ink-soft lg:mt-4 lg:line-clamp-3 lg:text-[15px]"
							>
								{current?.subtitle || subtitle || 'New arrivals and favourites, chosen with care.'}
							</p>
						{/key}
						<a
							href={current?.href ?? '/products'}
							class="group mt-3 inline-flex h-12 max-w-full items-center gap-2 bg-ink px-4 text-xs font-semibold tracking-[0.08em] text-white uppercase transition-colors hover:bg-brand-mid sm:gap-3 sm:px-6 sm:tracking-[0.16em] lg:mt-6"
						>
							<span class="truncate">{current?.button ?? button}</span>
							<Icon
								name="north_east"
								size={17}
								class="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
							/>
						</a>
					</div>

					<!-- Up next -->
					{#if upNext}
						<div
							class="studio-in self-end lg:order-3 lg:w-full lg:max-w-[17rem] lg:justify-self-end"
							style="--d: 650ms"
						>
							<button
								type="button"
								class="studio-next group hidden w-full bg-surface p-3 text-left lg:block"
								onclick={auto.next}
								aria-label="Next slide: {upNext.title || upNext.button}"
							>
								<span
									class="flex items-center justify-between text-[10.5px] font-semibold tracking-[0.2em] text-ink-mute uppercase"
								>
									Up next
									<Icon
										name="arrow_forward"
										size={17}
										class="text-ink transition-transform duration-300 group-hover:translate-x-1"
									/>
								</span>
								{#key auto.index}
									<span class="studio-swap block">
										<span class="studio-thumb mt-3 block h-28 overflow-hidden bg-surface">
											<img
												src={upNext.image}
												alt=""
												class="size-full grayscale transition-all duration-500 group-hover:grayscale-0 {upNext.layout ===
												'product'
													? 'object-contain'
													: 'object-cover'}"
											/>
										</span>
										<span class="studio-card-title mt-3 line-clamp-2 text-ink">
											{upNext.title || upNext.button}
										</span>
									</span>
								{/key}
							</button>
							<div class="flex items-center lg:mt-2">
								<div class="relative hidden h-px flex-1 bg-line-2 lg:block">
									<span
										class="absolute inset-y-0 left-0 bg-ink"
										style:width="{auto.progress * 100}%"
									></span>
								</div>
								<button
									type="button"
									class="grid size-11 place-items-center text-ink hover:bg-surface"
									onclick={auto.prev}
									aria-label="Previous slide"
								>
									<Icon name="arrow_back" size={19} />
								</button>
								<button
									type="button"
									class="grid size-11 place-items-center text-ink hover:bg-surface"
									onclick={auto.toggle}
									aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
								>
									<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={19} filled />
								</button>
								<button
									type="button"
									class="grid size-11 place-items-center text-ink hover:bg-surface lg:hidden"
									onclick={auto.next}
									aria-label="Next slide"
								>
									<Icon name="arrow_forward" size={19} />
								</button>
							</div>
						</div>
					{/if}
				</div>
			</div>
		</div>

		<!-- The store's facts -->
		<div class="shrink-0 bg-ink text-white">
			<div
				class="mx-auto flex h-11 max-w-[110rem] items-center justify-between gap-4 px-4 text-[10.5px] font-semibold tracking-[0.22em] uppercase sm:px-8"
			>
				<span class="truncate">{city ? `${storeName} — ${city}` : storeName}</span>
				<span class="hidden items-center gap-2 sm:flex">
					Scroll down <Icon name="south" size={15} class="studio-bob" />
				</span>
				<span class="shrink-0 tabular-nums">
					{productCount} product{productCount === 1 ? '' : 's'}
				</span>
			</div>
		</div>
	</div>
</section>

<style>
	/* One window tall: whatever is above the hero is taken off (fitWindow). */
	.studio-hero {
		height: calc(100svh - var(--hero-top, 4.5rem));
		min-height: 27rem;
	}
	.studio-stage,
	.studio-slot {
		container-type: size;
	}
	.studio-title {
		font-family: var(--sf-display);
		font-weight: 760;
		font-stretch: 118%;
		font-size: min(
			calc((100cqw - 2rem) / var(--tc)),
			calc((10cqh + var(--tl) * 7cqh) / var(--tl)),
			8rem
		);
		line-height: 0.88;
		letter-spacing: -0.045em;
		text-transform: uppercase;
		text-wrap: balance;
	}
	.studio-mask {
		display: inline-block;
		overflow: hidden;
		vertical-align: top;
		/* Tight letter spacing makes the box narrower than its last letter. */
		padding: 0 0.08em 0.04em 0;
		margin-right: -0.08em;
	}
	.studio-mask > span {
		display: inline-block;
		animation: studio-up 1s cubic-bezier(0.2, 0.8, 0.1, 1) var(--d) both;
	}
	@keyframes studio-up {
		from {
			transform: translateY(105%);
		}
	}
	.studio-in {
		animation: studio-fade 1s var(--ease-out-soft) var(--d, 0ms) both;
	}
	.studio-swap {
		animation: studio-fade 0.6s var(--ease-out-soft) both;
	}
	@keyframes studio-fade {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
	}

	/* The photo: as large as the space allows in its own shape. It opens like
	   a shutter and develops from grey into colour as its slide comes in. */
	.studio-slot {
		position: relative;
	}
	.studio-photo {
		--h: min(100cqh, calc(100cqw / var(--r)));
		position: absolute;
		left: 50%;
		top: 50%;
		translate: -50% -50%;
		height: var(--h);
		width: calc(var(--h) * var(--r));
		overflow: hidden;
		background: var(--color-surface);
		clip-path: inset(0 0 100% 0);
		visibility: hidden;
		transition:
			clip-path 0.6s cubic-bezier(0.77, 0, 0.18, 1),
			visibility 0s linear 0.6s;
	}
	.studio-photo.is-active {
		z-index: 1;
		visibility: visible;
		clip-path: inset(0);
		transition:
			clip-path 1s cubic-bezier(0.77, 0, 0.18, 1) 0.15s,
			visibility 0s;
		animation: studio-shutter 1.1s cubic-bezier(0.77, 0, 0.18, 1) 0.15s both;
	}
	@keyframes studio-shutter {
		from {
			clip-path: inset(100% 0 0 0);
		}
		to {
			clip-path: inset(0);
		}
	}
	.studio-photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: grayscale(1) contrast(1.1);
		transform: scale(1.12);
		transition:
			filter 0s linear 0.7s,
			transform 0s linear 0.7s;
	}
	.studio-photo.is-active img {
		filter: none;
		transform: none;
		transition:
			filter 1.8s ease 0.8s,
			transform 1.9s var(--ease-out-soft) 0.15s;
	}

	.studio-card-title {
		font-family: var(--sf-display);
		font-weight: 700;
		font-stretch: 112%;
		font-size: 1.05rem;
		line-height: 1.05;
		letter-spacing: -0.03em;
		text-transform: uppercase;
	}
	/* Short windows: keep the words, drop the preview picture. */
	@media (max-height: 640px) {
		.studio-thumb {
			display: none;
		}
	}
	:global(.studio-bob) {
		animation: studio-bob 1.6s ease-in-out infinite;
	}
	@keyframes studio-bob {
		50% {
			transform: translateY(3px);
		}
	}
	@media (min-width: 1024px) {
		.studio-photo {
			top: auto;
			bottom: 0;
			translate: -50% 0;
		}
		.studio-title {
			font-size: min(
				calc((100cqw - 4rem) / var(--wc)),
				calc((22cqh + var(--wl) * 5cqh) / var(--wl)),
				15rem
			);
		}
	}
</style>
