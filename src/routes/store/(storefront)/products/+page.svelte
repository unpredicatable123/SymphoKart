<script lang="ts">
	import { page } from '$app/state';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Button from '$lib/components/Button.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import { formatNumber } from '$lib/format';

	let { data } = $props();
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const title = $derived(
		data.q ? `Results for “${data.q}”` : data.category ? data.category.name : 'All products'
	);

	function pageHref(n: number) {
		const params = new URLSearchParams(page.url.searchParams);
		if (n === 1) params.delete('page');
		else params.set('page', String(n));
		const s = params.toString();
		return `/products${s ? `?${s}` : ''}`;
	}
</script>

<svelte:head><title>{title} · {data.store.name}</title></svelte:head>

<div class="mx-auto px-4 pt-8 sm:px-8 {data.theme.columns === 3 ? 'max-w-6xl' : 'max-w-7xl'}">
	<div class="mb-6">
		<h1 class="text-2xl font-semibold tracking-[-0.025em] text-ink">{title}</h1>
		<p class="mt-1 text-sm text-ink-mute tabular-nums">
			{formatNumber(data.total)} product{data.total === 1 ? '' : 's'}
			{#if data.q && data.category}in {data.category.name}{/if}
		</p>
	</div>

	{#if data.cards.length}
		<ProductGrid products={data.cards} theme={data.theme} />
		{#if pages > 1}
			<nav class="mt-10 flex items-center justify-center gap-2" aria-label="Pages">
				{#if data.page > 1}
					<Button variant="secondary" href={pageHref(data.page - 1)} icon="chevron_left">
						Previous
					</Button>
				{/if}
				<span class="px-2 text-sm text-ink-mute tabular-nums">Page {data.page} of {pages}</span>
				{#if data.page < pages}
					<Button variant="secondary" href={pageHref(data.page + 1)} trailingIcon="chevron_right">
						Next
					</Button>
				{/if}
			</nav>
		{/if}
	{:else}
		<EmptyState icon="search_off" title="Nothing found">
			{#if data.q}Try a different word, or browse everything.{:else}There are no products here yet.{/if}
			{#snippet action()}
				<Button variant="secondary" href="/products">See all products</Button>
			{/snippet}
		</EmptyState>
	{/if}
</div>
