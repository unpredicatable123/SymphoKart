<script lang="ts">
	import ConsoleShell from '$lib/components/ConsoleShell.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data, children } = $props();
</script>

<ConsoleShell
	nav={merchantNav}
	logoSubtitle={data.store.name}
	user={data.user}
	logoutAction="/admin/logout"
>
	{#snippet headerExtra()}
		<span class="hidden sm:inline-flex"><StoreStatusBadge status={data.store.status} /></span>
	{/snippet}
	{@render children()}
</ConsoleShell>
