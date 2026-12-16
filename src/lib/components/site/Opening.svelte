<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { photo, smallPhoto, type SitePhoto } from '$lib/site-photos';
	import { scrollProgress } from '$lib/scroll-progress';
	import type { SiteCta } from '$lib/site';

	/** The first screen: a headline as big as the window, with shop photos scattered over it. */
	let { cta }: { cta: SiteCta } = $props();

	/**
	 * [centre x %, centre y %, width vw] on a wide screen, then on an upright
	 * one. `depth` is how fast the photo leaves as the page scrolls, so near
	 * ones pass far ones.
	 */
	const tiles: {
		name: SitePhoto;
		at: [number, number, number];
		tall: [number, number, number];
		depth: number;
	}[] = [
		{ name: 'potter', at: [13, 62, 20], tall: [24, 64, 46], depth: 34 },
		{ name: 'bangles', at: [90, 26, 16], tall: [80, 15, 34], depth: 22 },
		{ name: 'tea', at: [8, 21, 9], tall: [14, 20, 24], depth: 12 },
		{ name: 'spices', at: [88, 73, 18], tall: [80, 58, 38], depth: 42 },
		{ name: 'thread', at: [61, 13, 8], tall: [49, 14, 18], depth: 8 },
		{ name: 'sewing', at: [95, 49, 8], tall: [93, 71, 22], depth: 16 },
		{ name: 'soap', at: [31, 76, 8], tall: [55, 70, 20], depth: 26 }
	];
	const chips = [
		{ x: 27, y: 13, tone: 'var(--color-brand)', depth: 18 },
		{ x: 71, y: 80, tone: 'var(--color-warning)', depth: 30 },
		{ x: 4, y: 40, tone: 'var(--color-brand-soft)', depth: 10 }
	];

	/** The photos lean a little with the pointer; far ones less than near ones. */
	function lean(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (e.pointerType !== 'mouse') return;
		const el = e.currentTarget;
		el.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
		el.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
	}
</script>

<section
	class="opening"
	use:scrollProgress={{ mode: 'pass' }}
	onpointermove={lean}
	aria-labelledby="opening-title"
>
	<h1 id="opening-title" class="title">
		{#each ['Sell from', 'your own', 'address'] as line, i (line)}
			<span class="line" class:is-light={i === 1}>
				<span style="--i: {i}">{line}</span>
			</span>{' '}
		{/each}
	</h1>

	<div class="tiles" aria-hidden="true">
		{#each tiles as t, i (t.name)}
			<img
				src={t.at[2] > 12 ? photo(t.name) : smallPhoto(t.name)}
				alt=""
				style="--x: {t.at[0]}; --y: {t.at[1]}; --w: {t.at[2]}; --tx: {t.tall[0]}; --ty: {t
					.tall[1]}; --tw: {t.tall[2]}; --depth: {t.depth}; --i: {i}"
				fetchpriority={i < 4 ? 'high' : undefined}
			/>
		{/each}
		{#each chips as c, i (c.x)}
			<span
				class="chip"
				style="--x: {c.x}; --y: {c.y}; --depth: {c.depth}; --i: {i + 4}; background: {c.tone}"
			></span>
		{/each}
	</div>

	<div class="foot">
		<p>
			An online store for your business, with GST invoices built in. Customers pay into your own
			Razorpay account, and we take no commission.
		</p>
		<div class="flex flex-wrap items-center gap-3">
			<a
				href={cta.href}
				class="interactive inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-[15px] font-semibold text-white hover:bg-brand-mid"
			>
				{cta.label}
				<Icon name="arrow_forward" size={18} />
			</a>
			<a
				href="#why"
				class="interactive inline-flex h-12 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-ink hover:bg-ink/6"
			>
				See how
				<Icon name="arrow_downward" size={18} />
			</a>
		</div>
	</div>
</section>

<style>
	.opening {
		position: relative;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		min-height: max(100svh, 34rem);
		padding: 4.5rem 1.25rem 1.75rem;
		overflow: clip;
	}
	.title {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		font-size: min(18.6vw, 26.5svh);
		font-weight: 650;
		line-height: 0.86;
		letter-spacing: -0.055em;
		text-transform: uppercase;
		white-space: nowrap;
		color: var(--color-ink);
	}
	.line {
		display: block;
		overflow: hidden;
		/* Room for the tight tracking, which would clip the last letter. */
		padding: 0.02em 0.08em 0 0.02em;
	}
	.line > span {
		display: block;
		animation: rise 1.1s cubic-bezier(0.2, 0.8, 0.1, 1) calc(var(--i) * 0.09s) both;
	}
	.is-light {
		font-weight: 300;
		color: var(--color-brand-strong);
	}

	.tiles {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		/* The headline stays readable through the photos, like ink through tissue. */
		mix-blend-mode: multiply;
	}
	.tiles > * {
		--shift: calc((0.5 - var(--p, 0.5)) * var(--depth) * 2vh);
		position: absolute;
		left: calc(var(--x) * 1%);
		top: calc(var(--y) * 1%);
		width: calc(var(--w) * 1vw);
		max-width: none;
		translate: calc(-50% + var(--mx, 0) * var(--depth) * -0.9px)
			calc(-50% + var(--my, 0) * var(--depth) * -0.9px);
		transform: translateY(var(--shift));
		transition: translate 0.9s var(--ease-out-soft);
		animation: pop 0.9s cubic-bezier(0.2, 0.8, 0.1, 1) calc(0.45s + var(--i) * 0.08s) both;
	}

	.foot {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1.25rem 3rem;
		animation: foot 0.8s var(--ease-out-soft) 0.7s both;
	}
	.foot p {
		max-width: 29rem;
		font-size: 1.0625rem;
		line-height: 1.5;
		color: var(--color-ink-soft);
	}

	@media (min-width: 640px) {
		.opening {
			padding-inline: 2rem;
		}
	}
	@media (max-width: 767px), (max-aspect-ratio: 1/1) {
		.title {
			font-size: min(17.6vw, 22svh);
		}
		.tiles > * {
			left: calc(var(--tx, var(--x)) * 1%);
			top: calc(var(--ty, var(--y)) * 1%);
			width: calc(var(--tw, 3) * 1vw);
		}
		.foot {
			flex-direction: column;
			align-items: flex-start;
		}
	}
	.tiles > .chip {
		width: clamp(0.8rem, 1.5vw, 1.5rem);
		aspect-ratio: 1.15;
	}
	/* On a phone the second one would land on the text below the headline. */
	@media (max-width: 767px), (max-aspect-ratio: 1/1) {
		.tiles > .chip:nth-of-type(2) {
			display: none;
		}
	}

	@keyframes rise {
		from {
			transform: translateY(102%);
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			scale: 0.5;
		}
	}
	@keyframes foot {
		from {
			opacity: 0;
			transform: translateY(16px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.line > span,
		.tiles > *,
		.foot {
			animation: none;
		}
	}
</style>
