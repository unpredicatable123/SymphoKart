<script lang="ts">
	import Badge from './Badge.svelte';

	let { status }: { status: 'setup' | 'live' | 'suspended' } = $props();
</script>

{#if status === 'live'}
	<Badge tone="live">Live</Badge>
{:else if status === 'suspended'}
	<Badge tone="danger">Suspended</Badge>
{:else}
	<Badge tone="neutral">Setting up</Badge>
{/if}
