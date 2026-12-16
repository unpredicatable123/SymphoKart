<script lang="ts">
	import StorefrontShell from '$lib/components/storefront/StorefrontShell.svelte';
	import Toaster from '$lib/components/Toaster.svelte';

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
		referral={data.referral}
	>
		{@render children()}
		<!-- Inside the shell, so toasts wear the theme's colours. -->
		<Toaster />
	</StorefrontShell>
{:else}
	{@render children()}
{/if}
