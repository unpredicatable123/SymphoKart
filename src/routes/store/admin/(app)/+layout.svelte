<script lang="ts">
	import ConsoleShell from '$lib/components/ConsoleShell.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import { merchantNav } from '$lib/navigation';
	import { navFor } from '$lib/identity/merchant-access';

	let { data, children } = $props();
	// Only the sections this person's role can open.
	const nav = $derived(navFor(merchantNav, data.user.access));
</script>

<ConsoleShell {nav} logoSubtitle={data.store.name} user={data.user} logoutAction="/admin/logout">
	{#snippet headerExtra()}
		<span class="hidden sm:inline-flex"><StoreStatusBadge status={data.store.status} /></span>
	{/snippet}
	{@render children()}
</ConsoleShell>
