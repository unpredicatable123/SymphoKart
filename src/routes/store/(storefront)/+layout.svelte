<script lang="ts">
	import StorefrontShell from '$lib/components/storefront/StorefrontShell.svelte';

	let { data, children } = $props();
</script>

{#if data.open}
	<StorefrontShell
		store={data.store}
		theme={data.theme}
		settings={data.settings}
		categories={data.categories}
		announcement={data.announcement}
		cartCount={data.cartCount}
		customer={data.customer}
		preview={data.preview}
	>
		{@render children()}
	</StorefrontShell>
{:else}
	{@render children()}
{/if}
