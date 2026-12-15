<script lang="ts">
	import { onMount } from 'svelte';

	/**
	 * Studio's "About us": a black band where the merchant's own words light up
	 * from grey to white, word by word, as the band scrolls through the screen.
	 * Shoppers who prefer reduced motion see all of it lit at once.
	 */
	let { title, body, storeName }: { title: string; body: string; storeName: string } = $props();

	const paragraphs = $derived(
		body
			.split(/\n{2,}/)
			.map((p) => p.trim().split(/\s+/).filter(Boolean))
			.filter((p) => p.length)
	);
	const total = $derived(paragraphs.reduce((n, p) => n + p.length, 0));
	/** Each paragraph's first word's number, so words count across paragraphs. */
	const starts = $derived(
		paragraphs.reduce<number[]>(
			(acc, _p, i) => [...acc, i ? acc[i - 1]! + paragraphs[i - 1]!.length : 0],
			[]
		)
	);

	let band = $state<HTMLElement>();
	let lit = $state(0);
	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			lit = Infinity;
			return;
		}
		let raf = 0;
		const measure = () => {
			raf = 0;
			if (!band) return;
			const r = band.getBoundingClientRect();
			const h = window.innerHeight;
			// 0 when the band's top reaches 85% of the screen, 1 when its bottom passes 55%.
			const p = (h * 0.85 - r.top) / (r.height + h * 0.3);
			lit = Math.max(0, Math.min(1, p)) * total * 1.08;
		};
		const onScroll = () => (raf ||= requestAnimationFrame(measure));
		measure();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll);
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
			cancelAnimationFrame(raf);
		};
	});
</script>

<section bind:this={band} class="bg-ink text-white">
	<div
		class="mx-auto grid max-w-[110rem] gap-10 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_3fr]"
	>
		<div class="text-[10.5px] font-semibold tracking-[0.22em] text-white/60 uppercase">
			<p>{title}</p>
			<p class="mt-2 text-white/40">{storeName}</p>
		</div>
		<div class="space-y-8">
			{#each paragraphs as words, pi (pi)}
				<p class="studio-words">
					{#each words as w, wi (wi)}
						<span class={starts[pi]! + wi < lit ? 'is-lit' : ''}>{w}</span>{' '}
					{/each}
				</p>
			{/each}
		</div>
	</div>
</section>

<style>
	.studio-words {
		font-family: var(--sf-display);
		font-weight: 560;
		font-stretch: 104%;
		font-size: clamp(1.5rem, 3.6vw, 3.2rem);
		line-height: 1.12;
		letter-spacing: -0.03em;
	}
	.studio-words span {
		color: rgb(255 255 255 / 0.2);
		transition: color 0.35s ease;
	}
	.studio-words span.is-lit {
		color: #fff;
	}
</style>
