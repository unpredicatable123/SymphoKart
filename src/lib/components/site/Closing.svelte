<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { scenePhoto } from '$lib/site-photos';
	import { scrollProgress } from '$lib/scroll-progress';
	import type { SiteCta } from '$lib/site';

	/** The last screen: a photo opens to the edges and the big type returns. */
	let { cta, line }: { cta: SiteCta; line: string } = $props();
</script>

<section id="end" class="closing" use:scrollProgress={{ mode: 'pass' }} aria-labelledby="end-title">
	<div class="window">
		<img {...scenePhoto('yarn')} alt="" loading="lazy" />
		<div class="inside">
			<h2 id="end-title"><span>Open</span> <span class="light">your shop</span></h2>
			<p>{line}</p>
			<a
				href={cta.href}
				class="interactive mt-7 inline-flex h-13 items-center gap-2 rounded-full bg-white px-7 text-base font-semibold text-slate-deep hover:bg-on-dark"
			>
				{cta.label}
				<Icon name="arrow_forward" size={19} />
			</a>
		</div>
	</div>
</section>

<style>
	.closing {
		position: relative;
		overflow: clip;
	}
	.window {
		--open: clamp(0, var(--p, 1) / 0.46, 1);
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		min-height: 100svh;
		padding: 5rem 1.25rem;
		background: var(--color-slate-deep);
		color: var(--color-on-dark);
		clip-path: inset(calc((1 - var(--open)) * 14%) calc((1 - var(--open)) * 22%));
	}
	.window::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: rgb(10 14 12 / 0.58);
	}
	img {
		position: absolute;
		inset: 0;
		z-index: -2;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transform: scale(calc(1.2 - var(--open) * 0.18));
	}
	.inside {
		text-align: center;
	}
	h2 {
		font-size: min(16vw, 27svh);
		font-weight: 650;
		line-height: 0.86;
		letter-spacing: -0.055em;
		text-transform: uppercase;
	}
	h2 span {
		display: block;
		white-space: nowrap;
	}
	.light {
		font-weight: 300;
		color: var(--color-on-dark-brand);
	}
	p {
		margin: 1.75rem auto 0;
		max-width: 30rem;
		text-wrap: balance;
		font-size: 1.125rem;
		line-height: 1.5;
	}
</style>
