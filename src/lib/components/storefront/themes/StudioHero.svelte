<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { Autoplay, pad2 } from '$lib/storefront/autoplay.svelte';
	import { monogram } from '$lib/storefront/motion';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Studio home hero, an editorial cover in black and white. A giant headline
	 * in wide capitals rises out of its lines; under it the current slide's photo
	 * melts into the paper and develops from grey into colour, with a glass name
	 * plate and a slow parallax. A "Now showing" card on the right names the slide
	 * and moves to the next one; a black bar below gives the store's facts.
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

	// Size the headline to fill the width (wide capitals are about 0.74em each).
	const words = $derived(title.trim().split(/\s+/));
	const fs = $derived.by(() => {
		const lines = title.length > 16 ? 2 : 1;
		const perLine = Math.max(
			Math.ceil(title.length / lines) + (lines > 1 ? 2 : 0),
			...words.map((w) => w.length)
		);
		return `${Math.min(13.5, 92 / (perLine * 0.74)).toFixed(2)}vw`;
	});

	let scrollY = $state(0);
	const drift = $derived(Math.min(scrollY, 900) * 0.08);
</script>

<svelte:window bind:scrollY />

<section aria-roledescription="carousel" aria-label="Featured from {storeName}">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="mx-auto flex min-h-[calc(100svh-7.5rem)] max-w-[110rem] flex-col px-4 pt-6 pb-8 sm:px-8 lg:max-h-[62rem]"
		role="region"
		{...auto.region}
	>
		<h1 class="studio-title text-ink" style:font-size="clamp(2.4rem, {fs}, 13rem)">
			{#each words as w, i (i)}
				<span class="studio-mask"><span style="--d: {120 + i * 90}ms">{w}</span></span>{' '}
			{/each}
		</h1>

		<div
			class="mt-6 grid flex-1 gap-6 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end lg:gap-10"
		>
			<!-- Words and the button -->
			<div class="studio-in order-2 lg:order-none" style="--d: 700ms">
				<p class="text-[11px] font-semibold tracking-[0.2em] text-ink-mute uppercase tabular-nums">
					( {pad2(auto.index + 1)} / {pad2(Math.max(slides.length, 1))} ) — {storeName}
				</p>
				<p class="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-soft">
					{subtitle || 'New arrivals and favourites, chosen with care.'}
				</p>
				<a
					href="/products"
					class="group mt-6 inline-flex h-12 items-center gap-3 bg-ink px-6 text-xs font-semibold tracking-[0.16em] text-white uppercase transition-colors hover:bg-brand-mid"
				>
					{button}
					<Icon
						name="north_east"
						size={17}
						class="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
					/>
				</a>
			</div>

			<!-- The photo, developing on the paper -->
			<figure
				class="studio-in relative order-1 mx-auto aspect-[4/5] w-full max-w-[34rem] lg:order-none lg:h-[min(56vh,40rem)] lg:w-auto lg:max-w-full"
				style="--d: 300ms"
				style:translate="0 {-drift}px"
			>
				{#each slides as s, i (s.id)}
					<a
						href={s.href}
						class="studio-photo {i === auto.index ? 'is-active' : ''}"
						tabindex="-1"
						aria-hidden="true"
					>
						<img
							src={s.image}
							alt=""
							loading={i === 0 ? 'eager' : 'lazy'}
							fetchpriority={i === 0 ? 'high' : 'auto'}
							class="size-full {s.layout === 'product' ? 'object-contain p-[8%]' : 'object-cover'}"
						/>
					</a>
				{:else}
					<div
						class="absolute inset-[12%] grid place-items-center bg-ink text-[clamp(4rem,12vw,9rem)] font-bold text-white"
						aria-hidden="true"
					>
						{monogram(storeName)}
					</div>
				{/each}
				<figcaption
					class="absolute bottom-[7%] left-1/2 flex -translate-x-1/2 items-center gap-3 border border-white/60 bg-white/35 py-2 pr-4 pl-2 whitespace-nowrap shadow-[0_10px_30px_-12px_rgb(0_0_0/0.35)] backdrop-blur-xl"
				>
					<span class="grid size-8 place-items-center bg-ink text-xs font-bold text-white">
						{monogram(storeName)}
					</span>
					<span class="text-[11px] font-semibold tracking-[0.18em] text-ink uppercase">
						{storeName}
					</span>
				</figcaption>
			</figure>

			<!-- Now showing -->
			{#if current}
				<div class="studio-in order-3 lg:order-none lg:justify-self-end" style="--d: 850ms">
					<div class="w-full bg-surface p-4 lg:w-[19rem]">
						<div
							class="flex items-center justify-between text-[10.5px] font-semibold tracking-[0.2em] text-ink-mute uppercase"
						>
							<span class="flex items-center gap-2">
								<span class="size-1.5 animate-pulse rounded-full bg-ink"></span> Now showing
							</span>
							<span class="tabular-nums">{pad2(auto.index + 1)}/{pad2(slides.length)}</span>
						</div>
						{#key auto.index}
							<a
								href={current.href}
								class="studio-card group mt-3 grid grid-cols-[5.5rem_1fr] gap-4 lg:block"
							>
								<div class="aspect-square overflow-hidden bg-surface-2 lg:aspect-[16/10]">
									<img
										src={current.image}
										alt=""
										class="size-full transition-transform duration-700 group-hover:scale-105 {current.layout ===
										'product'
											? 'object-contain p-2'
											: 'object-cover'}"
									/>
								</div>
								<p class="studio-card-title self-center text-ink lg:mt-4">
									{current.title || current.button}
								</p>
							</a>
						{/key}
						{#if auto.many}
							<div class="relative mt-4 h-px bg-line">
								<span class="absolute inset-y-0 left-0 bg-ink" style:width="{auto.progress * 100}%"
								></span>
							</div>
						{/if}
						<div class="mt-3 flex items-center justify-between">
							<a
								href={current.href}
								class="text-[11px] font-semibold tracking-[0.18em] text-ink uppercase underline-offset-4 hover:underline"
							>
								{current.button}
							</a>
							{#if auto.many}
								<div class="flex items-center gap-1">
									<button
										type="button"
										class="grid size-9 place-items-center text-ink hover:bg-surface-2"
										onclick={auto.toggle}
										aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
									>
										<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={18} filled />
									</button>
									<button
										type="button"
										class="grid size-9 place-items-center bg-ink text-white transition-transform hover:translate-x-0.5"
										onclick={auto.next}
										aria-label="Next slide"
									>
										<Icon name="arrow_forward" size={18} />
									</button>
								</div>
							{/if}
						</div>
					</div>
				</div>
			{/if}
		</div>
	</div>

	<!-- The store's facts -->
	<div class="bg-ink text-white">
		<div
			class="mx-auto flex h-12 max-w-[110rem] items-center justify-between gap-4 px-4 text-[10.5px] font-semibold tracking-[0.22em] uppercase sm:px-8"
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
</section>

<style>
	.studio-title {
		font-family: var(--sf-display);
		font-weight: 760;
		font-stretch: 118%;
		line-height: 0.84;
		letter-spacing: -0.045em;
		text-transform: uppercase;
		text-wrap: balance;
	}
	.studio-mask {
		display: inline-block;
		overflow: hidden;
		vertical-align: top;
		padding-bottom: 0.04em;
	}
	.studio-mask > span {
		display: inline-block;
		animation: studio-up 1.1s cubic-bezier(0.2, 0.8, 0.1, 1) both;
		animation-delay: var(--d);
	}
	@keyframes studio-up {
		from {
			transform: translateY(105%);
		}
	}
	.studio-in {
		animation: studio-fade 1s var(--ease-out-soft) both;
		animation-delay: var(--d, 0ms);
	}
	@keyframes studio-fade {
		from {
			opacity: 0;
			transform: translateY(18px);
		}
	}

	/* The photo melts into the paper (soft edges, white turns to paper) and
	   develops from grey into colour each time its slide comes in. */
	.studio-photo {
		position: absolute;
		inset: 0;
		opacity: 0;
		mix-blend-mode: multiply;
		mask-image: radial-gradient(closest-side, #000 70%, transparent 100%);
		transition: opacity 1s var(--ease-out-soft);
	}
	.studio-photo img {
		filter: grayscale(1) contrast(1.12);
		transform: scale(1.06);
		transition:
			filter 0s linear 1s,
			transform 0s linear 1s;
	}
	.studio-photo.is-active {
		opacity: 1;
	}
	.studio-photo.is-active img {
		filter: grayscale(0) contrast(1);
		transform: scale(1);
		transition:
			filter 2.8s ease 0.3s,
			transform 7s cubic-bezier(0.2, 0.6, 0.3, 1);
	}

	.studio-card {
		animation: studio-fade 0.6s var(--ease-out-soft) both;
	}
	.studio-card-title {
		font-family: var(--sf-display);
		font-weight: 700;
		font-stretch: 112%;
		font-size: 1.15rem;
		line-height: 1.02;
		letter-spacing: -0.03em;
		text-transform: uppercase;
	}
	:global(.studio-bob) {
		animation: studio-bob 1.6s ease-in-out infinite;
	}
	@keyframes studio-bob {
		50% {
			transform: translateY(3px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.studio-photo img,
		.studio-photo.is-active img {
			filter: none;
			transform: none;
		}
	}
</style>
