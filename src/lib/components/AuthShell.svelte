<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from './Logo.svelte';

	/**
	 * Login layout (design.md §5.4): form pane on the left, a quiet brand pane
	 * on the right from 1024px. Used by all three logins, each on its own host.
	 */
	let {
		eyebrow,
		title,
		subtitle,
		logoSubtitle,
		aside,
		children
	}: {
		eyebrow?: string;
		title: string;
		subtitle?: string;
		logoSubtitle?: string;
		aside?: Snippet;
		children: Snippet;
	} = $props();
</script>

<div class="grid min-h-dvh bg-surface lg:grid-cols-[minmax(28rem,1fr)_1.1fr]">
	<main id="main-content" class="flex flex-col px-6 py-8 sm:px-10">
		<Logo height={36} subtitle={logoSubtitle} />
		<div class="flex flex-1 items-center justify-center py-10">
			<div class="reveal w-full max-w-[360px]">
				{#if eyebrow}
					<p class="mb-2 text-ui font-medium text-brand-strong">{eyebrow}</p>
				{/if}
				<h1 class="text-[28px] leading-tight font-semibold text-ink">{title}</h1>
				{#if subtitle}
					<p class="mt-2 text-sm leading-relaxed text-ink-mute">{subtitle}</p>
				{/if}
				<div class="mt-8">{@render children()}</div>
			</div>
		</div>
		<p class="text-xs text-ink-mute">© {new Date().getFullYear()} SymphoZen Labs</p>
	</main>

	<aside
		class="relative hidden overflow-hidden border-l border-line bg-canvas lg:flex lg:flex-col lg:justify-end"
		aria-hidden="true"
	>
		<div class="art absolute inset-0"></div>
		<div class="relative m-10 max-w-md">
			{#if aside}
				{@render aside()}
			{/if}
		</div>
	</aside>
</div>

<style>
	/* A quiet field of storefront "tiles": the only decoration on the page. */
	.art {
		background-image:
			radial-gradient(circle at 1px 1px, var(--color-line-2) 1px, transparent 0),
			linear-gradient(to top, var(--color-canvas) 15%, transparent 60%);
		background-size:
			24px 24px,
			100% 100%;
		mask-image: linear-gradient(to bottom, black 30%, transparent 95%);
	}
</style>
