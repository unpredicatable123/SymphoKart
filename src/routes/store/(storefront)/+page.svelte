<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';

	/**
	 * Placeholder storefront. The real storefront and its themes arrive in
	 * Phase 2; until a store is published, visitors see this page.
	 */
	let { data } = $props();
	const suspended = $derived(data.store.status === 'suspended');
</script>

<svelte:head>
	<title>{data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main
	id="main-content"
	class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center"
>
	<span class="grid size-14 place-items-center rounded-2xl border border-line bg-surface shadow-sm">
		<Icon name={suspended ? 'storefront' : 'construction'} size={26} class="text-brand-strong" />
	</span>
	<div class="reveal">
		<h1
			class="text-[clamp(1.75rem,8vw,2.3rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
		>
			{data.store.name}
		</h1>
		<p class="mt-3 text-sm leading-relaxed text-ink-mute">
			{#if suspended}
				This store is not available right now.
			{:else}
				This store is getting ready. Please check back soon.
			{/if}
		</p>
	</div>
	<p class="text-xs text-ink-mute">
		Powered by Sympho<span class="text-brand-strong">Kart</span>
	</p>
</main>
