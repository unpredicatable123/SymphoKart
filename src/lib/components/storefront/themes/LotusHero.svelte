<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { Autoplay, pad2 } from '$lib/storefront/autoplay.svelte';
	import { fitLines, splitHeadline } from '$lib/storefront/headline';
	import { fitWindow, photoShape } from '$lib/storefront/motion';
	import type { StorefrontSlide } from '$lib/storefront/slides';

	/**
	 * Lotus home hero, exactly one window tall. Each slide's headline is split
	 * in two around a petal-shaped frame that opens on load. The frame takes
	 * the shape of the photo in it, so a photo is shown whole whether it is
	 * tall, square or wide, and it glides to the next shape as slides change.
	 * On phones the two halves stack above and below the frame.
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

	/** Each photo's own width ÷ height, filled in as it loads. */
	let shapes = $state<Record<string, number>>({});
	const shape = $derived(
		(current && shapes[current.id]) || (current?.layout === 'product' ? 1 : 1.4)
	);

	const headline = $derived(current?.title || title);
	const halves = $derived(splitHeadline(headline, current?.eyebrow));
	const wide = $derived(halves.map((h) => fitLines(h, 'lotus', 0.75)));
	const tall = $derived(halves.map((h) => fitLines(h, 'lotus', 3.5, 2)));
	const widest = (fits: { em: number }[]) => Math.max(...fits.map((f) => f.em), 1.2);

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
		class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_34rem_at_50%_40%,color-mix(in_srgb,var(--color-brand-soft)_90%,transparent),transparent_70%)]"
		aria-hidden="true"
	></div>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="lotus-hero mx-auto flex max-w-[110rem] flex-col gap-5 px-4 pt-3 pb-5 sm:px-8 sm:pb-7"
		data-hero
		use:fitWindow
		role="region"
		{...auto.region}
	>
		<div class="lotus-stage min-h-0 flex-1">
			<div
				class="lotus-row"
				style:--r={shape}
				style:--wl={Math.max(wide[0]!.lines, wide[1]!.lines)}
				style:--wc={widest(wide)}
				style:--tl={tall[0]!.lines + (halves[1] ? tall[1]!.lines : 0)}
				style:--tc={widest(tall)}
				style:--wait={auto.previous < 0 ? '0.95s' : '0.15s'}
			>
				{#key headline}
					<span class="lotus-half lotus-a" aria-hidden="true">{halves[0]}</span>
				{/key}
				<a class="lotus-frame" href={current?.href ?? '/products'} tabindex="-1" aria-hidden="true">
					{#each slides as s, i (s.id)}
						<img
							src={s.image}
							alt=""
							loading={i === 0 ? 'eager' : 'lazy'}
							fetchpriority={i === 0 ? 'high' : 'auto'}
							class="lotus-shot {i === auto.index ? 'is-active' : ''}"
							use:photoShape={(r) => (shapes[s.id] = r)}
						/>
					{:else}
						<span
							class="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,var(--color-brand-soft),var(--color-brand)_80%)]"
						></span>
					{/each}
				</a>
				{#if halves[1]}
					{#key headline}
						<span class="lotus-half lotus-b" aria-hidden="true"><em>{halves[1]}</em></span>
					{/key}
				{/if}
			</div>
		</div>
		<h1 class="sr-only">{headline}</h1>

		<div
			class="lotus-foot mx-auto grid w-full max-w-[76rem] grid-cols-[1fr_auto] items-center gap-x-2 gap-y-3 sm:gap-x-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]"
		>
			{#key text}
				<p
					class="lotus-text col-span-2 line-clamp-2 max-w-sm font-[family-name:var(--sf-display)] text-[17px] leading-snug text-ink-soft italic md:col-span-1"
				>
					{text}
				</p>
			{/key}

			<div class="order-last flex items-center gap-3 md:order-none md:w-full">
				{#if auto.many}
					<span class="hidden text-xs font-semibold text-ink tabular-nums md:inline">
						{pad2(auto.index + 1)}
					</span>
					<div class="relative hidden h-px flex-1 bg-line-2 md:block">
						<span class="absolute inset-y-0 left-0 bg-ink" style:width="{auto.progress * 100}%"
						></span>
					</div>
					<span class="hidden text-xs text-ink-mute tabular-nums md:inline">
						{pad2(slides.length)}
					</span>
					<div class="flex shrink-0 items-center">
						<button type="button" class="lotus-ctl" onclick={auto.prev} aria-label="Previous slide">
							<Icon name="west" size={18} />
						</button>
						<button
							type="button"
							class="lotus-ctl"
							onclick={auto.toggle}
							aria-label={auto.stopped ? 'Play slides' : 'Pause slides'}
						>
							<Icon name={auto.stopped ? 'play_arrow' : 'pause'} size={18} filled />
						</button>
						<button type="button" class="lotus-ctl" onclick={auto.next} aria-label="Next slide">
							<Icon name="east" size={18} />
						</button>
					</div>
				{/if}
			</div>

			<div class="min-w-0 md:justify-self-end">
				<a
					href={current?.href ?? '/products'}
					class="group inline-flex h-13 max-w-full items-center gap-2.5 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-[15px] font-medium text-white shadow-[0_14px_30px_-14px_rgb(18_22_20/0.6)] transition-all duration-300 hover:-translate-y-0.5 sm:gap-3 sm:pl-6"
				>
					<span class="truncate">{current?.button ?? button}</span>
					<span
						class="grid size-10 shrink-0 place-items-center rounded-full bg-white/12 transition-all duration-500 ease-(--ease-spring) group-hover:rotate-45 group-hover:bg-white group-hover:text-ink"
					>
						<Icon name="north_east" size={18} />
					</span>
				</a>
			</div>
		</div>
	</div>
</section>

<style>
	/* One window tall: whatever is above the hero is taken off (fitWindow). */
	.lotus-hero {
		height: calc(100svh - var(--hero-top, 4.5rem));
		min-height: 26rem;
	}
	.lotus-stage {
		container-type: size;
	}
	/* Phones and upright tablets: half, frame, half. The frame gets the height the words leave. */
	.lotus-row {
		--fs: min(calc(96cqw / var(--tc)), calc(34cqh / var(--tl)), 8rem);
		--gap: 0.9rem;
		--h: min(calc(100cqh - var(--tl) * 1.06 * var(--fs) - 2 * var(--gap)), calc(100cqw / var(--r)));
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--gap);
	}
	.lotus-half {
		font-family: var(--sf-display);
		font-weight: 330;
		font-variation-settings: 'opsz' 144;
		font-size: var(--fs);
		line-height: 0.94;
		letter-spacing: -0.04em;
		text-align: center;
		text-wrap: balance;
		color: var(--color-ink);
		animation: lotus-rise 1.2s var(--ease-spring) var(--wait) both;
	}
	.lotus-b {
		animation-delay: calc(var(--wait) + 0.12s);
	}
	.lotus-b em {
		font-weight: 300;
		color: var(--color-brand-strong);
	}

	/* The petal: two wide corners, two tight ones, in the photo's own shape. */
	.lotus-frame {
		position: relative;
		display: block;
		flex: none;
		overflow: hidden;
		isolation: isolate;
		height: var(--h);
		width: calc(var(--h) * var(--r));
		border-radius: min(4.5rem, calc(var(--h) * 0.14)) 1.25rem min(4.5rem, calc(var(--h) * 0.14))
			1.25rem;
		background: var(--color-surface);
		box-shadow:
			0 0 0 1px var(--color-line),
			0 40px 70px -44px rgb(18 22 20 / 0.6);
		transition:
			width 1.1s var(--ease-spring),
			height 1.1s var(--ease-spring),
			border-radius 0.8s var(--ease-spring);
		animation: lotus-open 1.7s cubic-bezier(0.7, 0, 0.2, 1) 0.15s both;
	}
	.lotus-frame:hover {
		border-radius: 1.25rem min(4.5rem, calc(var(--h) * 0.14)) 1.25rem
			min(4.5rem, calc(var(--h) * 0.14));
	}
	@media (min-width: 768px) and (min-aspect-ratio: 1/1) {
		/* Wide windows: the halves sit either side of the frame. */
		.lotus-row {
			--side: calc(26cqw - 1.75rem);
			--fs: min(calc(var(--side) / var(--wc)), calc(80cqh / var(--wl)), 12rem);
			--gap: 1.75rem;
			--h: min(98cqh, calc(48cqw / var(--r)));
			flex-direction: row;
		}
		.lotus-half {
			max-width: var(--side);
		}
		.lotus-a {
			text-align: right;
		}
		.lotus-b {
			text-align: left;
		}
	}
	@keyframes lotus-open {
		0% {
			clip-path: inset(50% 49.8% 50% 49.8% round 2rem);
		}
		35% {
			clip-path: inset(0 49.8% 0 49.8% round 2rem);
		}
		100% {
			clip-path: inset(-6rem);
		}
	}
	@keyframes lotus-rise {
		from {
			opacity: 0;
			transform: translateY(0.2em);
			filter: blur(10px);
		}
	}

	.lotus-shot {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transform: scale(1.1);
		transition:
			opacity 0.9s var(--ease-out-soft),
			transform 0s linear 1s;
	}
	.lotus-shot.is-active {
		opacity: 1;
		transform: none;
		transition:
			opacity 0.9s var(--ease-out-soft),
			transform 2.6s var(--ease-out-soft);
	}

	.lotus-foot {
		animation: lotus-fade 1s var(--ease-out-soft) 1.2s both;
	}
	.lotus-text {
		animation: lotus-fade 0.7s var(--ease-out-soft) both;
	}
	@keyframes lotus-fade {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	.lotus-ctl {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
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
</style>
