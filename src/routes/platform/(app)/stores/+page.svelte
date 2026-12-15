<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import StoresTable from './StoresTable.svelte';
	import { formatNumber } from '$lib/format';

	let { data, form } = $props();
</script>

<svelte:head><title>Stores · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<PageHeader
		title="Stores"
		description="Every merchant store, with its status and whether the owner has accepted their invite."
	>
		{#snippet actions()}
			<span class="text-ui text-ink-mute tabular-nums">
				{formatNumber(data.stores.length)}
				{data.stores.length === 1 ? 'store' : 'stores'}
			</span>
			<Button href="/stores/new" icon="add_business">Onboard merchant</Button>
		{/snippet}
	</PageHeader>

	{#if form?.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{:else if data.deleted}
		<Alert tone="success">The store was deleted. Its address is free again.</Alert>
	{/if}

	{#if data.stores.length}
		<StoresTable stores={data.stores} now={data.now} />
	{:else}
		<EmptyState icon="storefront" title="No stores yet">
			Stores appear here as soon as a merchant is onboarded.
		</EmptyState>
	{/if}
</div>
