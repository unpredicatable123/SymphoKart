<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import type { Theme } from '$lib/storefront/themes';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * The banner slider at the top of the home page: photos that crossfade with
	 * a slow zoom, words that rise in after each change, autoplay with a
	 * progress line on the current dot, arrows, swipe and keyboard. Autoplay
	 * waits while the pointer or focus is on it, when the tab is hidden, when
	 * the shopper presses pause, and never starts for reduced motion.
	 *
	 * Studio runs edge to edge with centred words; the other themes sit inside
	 * the page with rounded corners.
	 */
	let { slides, theme, storeName }: { slides: StorefrontSlide[]; theme: Theme; storeName: string } =
		$props();

	const INTERVAL = 6500;
	const full = $derived(theme.hero === 'type');
	const many = $derived(slides.length > 1);

	let index = $state(0);
	let elapsed = $state(0);
	let hovering = $state(false);
	let focused = $state(false);
	let hidden = $state(false);
	let stopped = $state(false); // the shopper pressed pause, or prefers reduced motion
	const paused = $derived(!many || hovering || focused || hidden || stopped);

	function go(i: number) {
		index = (i + slides.length) % slides.length;
		elapsed = 0;
	}

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) stopped = true;
		const onVis = () => (hidden = document.hidden);
		document.addEventListener('visibilitychange', onVis);
		let last = performance.now();
		let raf = requestAnimationFrame(function tick(now) {
			const dt = Math.min(now - last, 100);
			last = now;
			if (!paused) {
				elapsed += dt;
				if (elapsed >= INTERVAL) go(index + 1);
			}
			raf = requestAnimationFrame(tick);
		});
		return () => {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', onVis);
		};
	});

	// Swipe on touch screens.
	let startX: number | null = null;
	function down(e: PointerEvent) {
		if (e.pointerType !== 'mouse') startX = e.clientX;
	}
	function up(e: PointerEvent) {
		if (startX === null) return;
		const dx = e.clientX - startX;
		startX = null;
		if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') go(index + 1);
		else if (e.key === 'ArrowLeft') go(index - 1);
	}
	const pad = (n: number) => String(n).padStart(2, '0');
</script>

<section
	class={full ? '' : 'mx-auto max-w-7xl px-4 pt-4 sm:px-8 sm:pt-6'}
	aria-roledescription="carousel"
	aria-label="Featured from {storeName}"
>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="sf-slider relative isolate h-[74svh] max-h-[640px] min-h-[520px] overflow-hidden bg-ink sm:h-[min(80svh,660px)] sm:min-h-[460px] {full
			? ''
			: 'rounded-[var(--sf-radius)]'}"
		onpointerenter={(e) => e.pointerType === 'mouse' && (hovering = true)}
		onpointerleave={() => (hovering = false)}
		onpointerdown={down}
		onpointerup={up}
		onpointercancel={() => (startX = null)}
		onfocusin={() => (focused = true)}
		onfocusout={(e) => {
			if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) focused = false;
		}}
		onkeydown={key}
		role="region"
	>
		{#each slides as s, i (s.id)}
			{@const active = i === index}
			{@const words = !!(s.title || s.subtitle)}
			{@const product = s.layout === 'product'}
			{@const centre = full && !product}
			<div
				class="sf-slide absolute inset-0 {active ? 'is-active z-10' : 'z-0'}"
				role="group"
				aria-roledescription="slide"
				aria-label="{i + 1} of {slides.length}"
				aria-hidden={!active}
				inert={!active}
			>
				{#if product}
					<!-- A product photo: a blurred, tinted copy behind, the photo itself as a card -->
					<img
						src={s.image}
						alt=""
						loading={i === 0 ? 'eager' : 'lazy'}
						class="absolute inset-0 size-full scale-125 object-cover blur-2xl"
					/>
					<div class="absolute inset-0 bg-brand-deep/75"></div>
					<div
						class="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgb(255_255_255/0.9)_1px,transparent_1px)] [background-size:22px_22px] opacity-[0.12]"
					></div>
					<div
						class="sf-float absolute top-6 left-1/2 aspect-square w-[42%] max-w-[15rem] -translate-x-1/2 overflow-hidden rounded-[var(--sf-radius)] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)] ring-1 ring-white/25 sm:top-[45%] sm:right-[8%] sm:left-auto sm:w-[30%] sm:max-w-[22rem] sm:translate-x-0 sm:-translate-y-1/2"
					>
						<img
							src={s.image}
							alt=""
							loading={i === 0 ? 'eager' : 'lazy'}
							fetchpriority={i === 0 ? 'high' : 'auto'}
							class="sf-slide-img size-full object-cover"
						/>
					</div>
					<div
						class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent sm:bg-gradient-to-r sm:from-black/45 sm:via-transparent"
					></div>
				{:else}
					<img
						src={s.image}
						alt=""
						loading={i === 0 ? 'eager' : 'lazy'}
						fetchpriority={i === 0 ? 'high' : 'auto'}
						class="sf-slide-img absolute inset-0 size-full object-cover"
					/>
					{#if words}
						<div
							class="absolute inset-0 {centre
								? 'bg-gradient-to-t from-black/75 via-black/35 to-black/20'
								: 'bg-gradient-to-t from-black/80 via-black/35 to-black/5 sm:bg-gradient-to-r sm:from-black/70 sm:via-black/35 sm:to-transparent'}"
						></div>
					{:else}
						<div
							class="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent"
						></div>
					{/if}
				{/if}

				<div
					class="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-24 sm:px-12 sm:pb-28 {!words
						? 'items-start lg:px-16'
						: centre
							? 'items-center text-center sm:justify-center sm:pb-20'
							: 'items-start sm:justify-center lg:px-16'}"
				>
					<div class="max-w-2xl text-white {product ? 'sm:max-w-[50%]' : ''}">
						{#if s.eyebrow}
							<p
								class="sf-rise mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-[0.12em] uppercase ring-1 ring-white/25 backdrop-blur-md"
								style="--d: 120ms"
							>
								<span class="size-1.5 rounded-full bg-white"></span>
								{s.eyebrow}
							</p>
						{/if}
						{#if s.title}
							<svelte:element
								this={i === 0 ? 'h1' : 'h2'}
								class="sf-rise text-[clamp(2.1rem,5.4vw,4.25rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance"
								style="--d: 220ms"
							>
								{s.title}
							</svelte:element>
						{:else if i === 0}
							<h1 class="sr-only">{storeName}</h1>
						{/if}
						{#if s.subtitle}
							<p
								class="sf-rise mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg {centre
									? 'mx-auto'
									: ''}"
								style="--d: 340ms"
							>
								{s.subtitle}
							</p>
						{/if}
						<div class="sf-rise mt-7" style="--d: 460ms">
							<a
								href={s.href}
								class="group inline-flex h-12 items-center gap-2 rounded-[var(--sf-radius-sm)] bg-white px-6 text-sm font-semibold text-ink shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-12px_rgb(0_0_0/0.55)]"
							>
								{s.button}
								<Icon
									name="arrow_forward"
									size={18}
									class="transition-transform duration-300 group-hover:translate-x-1"
								/>
							</a>
						</div>
					</div>
				</div>
			</div>
		{/each}

		{#if many}
			<!-- Controls -->
			<div
				class="absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-7xl items-center gap-4 px-6 pb-6 sm:px-12 sm:pb-8 {full
					? 'justify-center'
					: 'justify-between lg:px-16'}"
			>
				<div class="flex items-center gap-2">
					{#each slides as s, i (s.id)}
						<button
							type="button"
							class="relative h-1.5 overflow-hidden rounded-full bg-white/35 transition-all duration-500 hover:bg-white/60 {i ===
							index
								? 'w-12'
								: 'w-6'}"
							onclick={() => go(i)}
							aria-label="Show slide {i + 1}"
							aria-current={i === index}
						>
							{#if i === index}
								<span
									class="absolute inset-y-0 left-0 rounded-full bg-white"
									style:width="{stopped ? 100 : (elapsed / INTERVAL) * 100}%"
								></span>
							{/if}
						</button>
					{/each}
					<button
						type="button"
						class="ml-1 grid size-8 place-items-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
						onclick={() => (stopped = !stopped)}
						aria-label={stopped ? 'Play slides' : 'Pause slides'}
					>
						<Icon name={stopped ? 'play_arrow' : 'pause'} size={18} filled />
					</button>
				</div>
				<div class="hidden items-center gap-3 sm:flex {full ? 'absolute right-12 bottom-8' : ''}">
					<span class="text-xs font-semibold tracking-[0.1em] text-white/80 tabular-nums">
						{pad(index + 1)} <span class="text-white/45">/ {pad(slides.length)}</span>
					</span>
					<button
						type="button"
						class="grid size-11 place-items-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur-md transition-all duration-300 hover:scale-105 hover:bg-white hover:text-ink"
						onclick={() => go(index - 1)}
						aria-label="Previous slide"
					>
						<Icon name="arrow_back" size={20} />
					</button>
					<button
						type="button"
						class="grid size-11 place-items-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur-md transition-all duration-300 hover:scale-105 hover:bg-white hover:text-ink"
						onclick={() => go(index + 1)}
						aria-label="Next slide"
					>
						<Icon name="arrow_forward" size={20} />
					</button>
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.sf-slider {
		touch-action: pan-y;
	}
	/* Slides crossfade; the photo zooms out slowly while its slide is shown
	   and resets once it has faded away. */
	.sf-slide {
		opacity: 0;
		transition: opacity 0.9s var(--ease-out-soft);
	}
	.sf-slide.is-active {
		opacity: 1;
	}
	.sf-slide-img {
		transform: scale(1.12);
		transition: transform 0s linear 1s;
	}
	.sf-slide.is-active .sf-slide-img {
		transform: scale(1);
		transition: transform 8s cubic-bezier(0.2, 0.6, 0.3, 1);
	}
	/* A product card settles into place as its slide comes in. */
	.sf-float {
		opacity: 0;
		scale: 0.9;
		rotate: 4deg;
		transition:
			opacity 0.4s ease,
			scale 0s linear 1s,
			rotate 0s linear 1s;
	}
	.sf-slide.is-active .sf-float {
		opacity: 1;
		scale: 1;
		rotate: 0deg;
		transition:
			opacity 0.9s var(--ease-out-soft) 0.15s,
			scale 1.1s var(--ease-spring) 0.15s,
			rotate 1.1s var(--ease-spring) 0.15s;
	}
	/* Words rise in one after another after each change. */
	.sf-rise {
		opacity: 0;
		transform: translateY(26px);
		transition:
			opacity 0.3s ease,
			transform 0.3s ease;
	}
	.sf-slide.is-active .sf-rise {
		opacity: 1;
		transform: none;
		transition:
			opacity 0.8s var(--ease-out-soft) var(--d, 0ms),
			transform 0.9s var(--ease-spring) var(--d, 0ms);
	}
	@media (prefers-reduced-motion: reduce) {
		.sf-slide-img,
		.sf-slide.is-active .sf-slide-img {
			transform: none;
		}
		.sf-rise,
		.sf-float {
			opacity: 1;
			transform: none;
			scale: 1;
			rotate: 0deg;
		}
	}
</style>
