<script lang="ts">
	import Badge from './Badge.svelte';

	let { status }: { status: 'setup' | 'live' | 'suspended' | 'awaiting_payment' } = $props();
</script>

{#if status === 'live'}
	<Badge tone="live">Live</Badge>
{:else if status === 'awaiting_payment'}
	<Badge tone="warning">Awaiting payment</Badge>
{:else if status === 'suspended'}
	<Badge tone="danger">Offline</Badge>
{:else}
	<Badge tone="neutral">Setting up</Badge>
{/if}
