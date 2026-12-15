<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { Autoplay, pad2 } from '$lib/storefront/autoplay.svelte';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Lotus home hero. The store's headline is split in two around a rounded
	 * window that opens on load (a hairline, then a slit, a circle, a pill) and
	 * crossfades through the banner slides. Below it: the current slide's line
	 * with a drop cap, a hairline that fills as autoplay runs, and its button.
	 * On phones the two halves stack above and below the window.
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

	const auto = new Autoplay(() => slides.length);
	onMount(() => auto.start());
	const current = $derived(slides[auto.index] as StorefrontSlide | undefined);

	/** The headline in two halves, split at the word boundary nearest the middle. */
	const halves = $derived.by(() => {
		const t = title.trim();
		const words = t.split(/\s+/);
		if (words.length === 1) {
			const m = Math.ceil(t.length / 2);
			return [t.slice(0, m), t.slice(m)];
		}
		let best = 1;
		let bestDiff = Infinity;
		for (let i = 1; i < words.length; i++) {
			const a = words.slice(0, i).join(' ').length;
			const diff = Math.abs(a - (t.length - a - 1));
			if (diff < bestDiff) [best, bestDiff] = [i, diff];
		}
		return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
	});
	/** Short headlines sit on one line around the window on wide screens. */
	const split = $derived(title.length <= 24 && title.trim().split(/\s+/).length <= 4);
	// Sizes that make the headline fill the width (Fraunces is about 0.5em a letter).
	const longest = $derived(Math.max(halves[0]!.length, halves[1]!.length, 3));
	const fsSplit = $derived(`${Math.min(14, 92 / (title.length * 0.5 + 2.8)).toFixed(2)}vw`);
	const fsStack = $derived(`${Math.min(17, 88 / (longest * 0.52 + 0.6)).toFixed(2)}vw`);

	const text = $derived(
		current?.subtitle || subtitle || 'Browse our products and order online in a few taps.'
	);
</script>

<section
	class="relative isolate overflow-hidden"
	aria-roledescription="carousel"
	aria-label="Featured from {storeName}"
>
	<div
		class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70%] bg-[radial-gradient(50rem_26rem_at_50%_30%,color-mix(in_srgb,var(--color-brand-soft)_85%,transparent),transparent_70%)]"
		aria-hidden="true"
	></div>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="mx-auto flex min-h-[calc(100svh-4.5rem)] max-w-[100rem] flex-col justify-center px-4 pt-6 pb-10 sm:px-8 md:max-h-[64rem]"
		style:--fs-split={fsSplit}
		style:--fs-stack={fsStack}
		role="region"
		{...auto.region}
	>
		<h1 class="lotus-title text-ink {split ? 'is-split' : ''}">
			<span class="sr-only">{title}</span>
			<span class="lotus-row" aria-hidden="true">
				<span class="lotus-half lotus-a">{halves[0]}</span>
				<a class="lotus-pill" href={current?.href ?? '/products'} tabindex="-1">
					{#each slides as s, i (s.id)}
						{@const active = i === auto.index}
						<span class="lotus-shot {active ? 'is-active' : ''}">
							{#if s.layout === 'product'}
								<img
									src={s.image}
									alt=""
									class="absolute inset-0 size-full scale-125 object-cover blur-2xl"
								/>
								<span class="absolute inset-0 bg-surface/30"></span>
								<img
									src={s.image}
									alt=""
									loading={i === 0 ? 'eager' : 'lazy'}
									class="lotus-img absolute inset-0 size-full object-contain p-[6%] drop-shadow-xl"
								/>
							{:else}
								<img
									src={s.image}
									alt=""
									loading={i === 0 ? 'eager' : 'lazy'}
									fetchpriority={i === 0 ? 'high' : 'auto'}
									class="lotus-img absolute inset-0 size-full object-cover"
								/>
							{/if}
						</span>
					{:else}
						<span
							class="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,var(--color-brand-soft),var(--color-brand)_75%)]"
						></span>
					{/each}
				</a>
				<span class="lotus-half lotus-b"><em>{halves[1]}</em></span>
			</span>
		</h1>

		<div
			class="lotus-foot mx-auto mt-10 grid w-full max-w-[76rem] items-end gap-7 sm:mt-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)] md:gap-10"
		>
			{#key text}
				<p class="lotus-drop max-w-sm text-[15px] leading-relaxed text-ink-soft">{text}</p>
			{/key}

			<div class="order-last md:order-none">
				<div class="flex items-center justify-between gap-4 text-xs text-ink-mute">
					{#key auto.index}
						<p class="lotus-caption min-w-0 truncate">
							<span class="font-semibold text-ink tabular-nums">{pad2(auto.index + 1)}</span>
							<span class="mx-1.5">—</span>
							<span class="font-[family-name:var(--sf-display)] text-[15px] text-ink-soft italic">
								{current?.title || storeName}
							</span>
						</p>
					{/key}
					{#if auto.many}
						<div class="flex shrink-0 items-center gap-1">
							<button
								type="button"
								class="lotus-ctl"
								onclick={auto.prev}
								aria-label="Previous slide"
							>
								<Icon name="west" size={17} />
							</button>
							<button
								type="button"
								class="lotus-ctl"
								onclick={auto.toggle}
								aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
							>
								<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={17} filled />
							</button>
							<button type="button" class="lotus-ctl" onclick={auto.next} aria-label="Next slide">
								<Icon name="east" size={17} />
							</button>
						</div>
					{/if}
				</div>
				<div class="relative mt-3 h-px bg-line-2">
					<span
						class="absolute inset-y-0 left-0 bg-ink"
						style:width="{auto.many ? auto.progress * 100 : 100}%"
					></span>
				</div>
				{#if auto.many}
					<div class="mt-3 flex gap-1.5">
						{#each slides as s, i (s.id)}
							<button
								type="button"
								class="h-6 flex-1 text-left text-[11px] tabular-nums transition-colors {i ===
								auto.index
									? 'text-ink'
									: 'text-ink-faint hover:text-ink-mute'}"
								onclick={() => auto.go(i)}
								aria-label="Show slide {i + 1}"
								aria-current={i === auto.index}
							>
								{pad2(i + 1)}
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<div class="md:justify-self-end">
				<a
					href={current?.href ?? '/products'}
					class="group inline-flex h-13 items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-6 text-[15px] font-medium text-white shadow-[0_14px_30px_-14px_rgb(18_22_20/0.6)] transition-all duration-300 hover:-translate-y-0.5"
				>
					{current?.button ?? button}
					<span
						class="grid size-10 place-items-center rounded-full bg-white/12 transition-transform duration-500 ease-(--ease-spring) group-hover:rotate-45 group-hover:bg-white group-hover:text-ink"
					>
						<Icon name="north_east" size={18} />
					</span>
				</a>
			</div>
		</div>
	</div>
</section>

<style>
	.lotus-title {
		font-family: var(--sf-display);
		font-weight: 330;
		font-variation-settings: 'opsz' 144;
		line-height: 0.95;
		letter-spacing: -0.04em;
		font-size: clamp(1.9rem, var(--fs-stack), 7.5rem);
	}
	.lotus-row {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14em;
	}
	.lotus-half {
		text-align: center;
		text-wrap: balance;
		animation: lotus-rise 1.3s var(--ease-spring) both;
		animation-delay: 0.95s;
	}
	.lotus-b {
		animation-delay: 1.08s;
	}
	.lotus-b em {
		font-style: italic;
		font-weight: 300;
		color: var(--color-brand-strong);
	}
	.lotus-pill {
		--pill-h: min(48vw, 17rem);
		--pill-w: min(100%, 44rem);
		position: relative;
		display: block;
		flex: none;
		overflow: hidden;
		isolation: isolate;
		border-radius: 999px;
		width: var(--pill-w);
		height: var(--pill-h);
		background: var(--color-surface-2);
		box-shadow: 0 30px 60px -36px rgb(18 22 20 / 0.55);
		animation: lotus-open 1.9s cubic-bezier(0.7, 0, 0.2, 1) 0.2s both;
	}
	@media (min-width: 768px) {
		.is-split {
			font-size: min(var(--fs-split), 22vh, 12rem);
		}
		.is-split .lotus-half {
			white-space: nowrap;
		}
		.is-split .lotus-row {
			flex-direction: row;
			justify-content: center;
			gap: 0.16em;
		}
		.is-split .lotus-pill {
			--pill-h: 0.78em;
			--pill-w: 1.9em;
			translate: 0 0.04em;
		}
	}
	@keyframes lotus-open {
		0% {
			width: 2px;
			height: 2px;
			opacity: 0;
		}
		22% {
			width: 2px;
			height: var(--pill-h);
			opacity: 1;
		}
		55% {
			width: var(--pill-h);
			height: var(--pill-h);
		}
		100% {
			width: var(--pill-w);
			height: var(--pill-h);
		}
	}
	@keyframes lotus-rise {
		from {
			opacity: 0;
			transform: translateY(0.22em);
			filter: blur(10px);
		}
	}

	.lotus-shot {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 1.2s var(--ease-out-soft);
	}
	.lotus-shot.is-active {
		opacity: 1;
	}
	.lotus-img {
		transform: scale(1.14);
		transition: transform 0s linear 1.3s;
	}
	.lotus-shot.is-active .lotus-img {
		transform: scale(1);
		transition: transform 8s cubic-bezier(0.2, 0.6, 0.3, 1);
	}

	.lotus-foot {
		animation: lotus-fade 1s var(--ease-out-soft) 1.4s both;
	}
	@keyframes lotus-fade {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	.lotus-drop {
		animation: lotus-fade 0.7s var(--ease-out-soft) both;
	}
	.lotus-drop::first-letter {
		float: left;
		font-family: var(--sf-display);
		font-style: italic;
		font-size: 3.6em;
		line-height: 0.82;
		padding: 0.06em 0.12em 0 0;
		color: var(--color-brand-strong);
	}
	.lotus-caption {
		animation: lotus-fade 0.6s var(--ease-out-soft) both;
	}
	.lotus-ctl {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		color: var(--color-ink-soft);
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.lotus-ctl:hover {
		background: var(--color-surface-2);
		color: var(--color-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.lotus-img,
		.lotus-shot.is-active .lotus-img {
			transform: none;
		}
	}
</style>
