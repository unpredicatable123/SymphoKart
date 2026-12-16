<script lang="ts">
	import ConsoleShell from '$lib/components/ConsoleShell.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Toaster from '$lib/components/Toaster.svelte';
	import { merchantNav } from '$lib/navigation';
	import { navFor } from '$lib/identity/merchant-access';
	import { formatDateTime } from '$lib/format';

	let { data, children } = $props();
	// Only the sections this person's role can open.
	const nav = $derived(navFor(merchantNav, data.user.access));
</script>

<ConsoleShell
	{nav}
	logoSubtitle={data.store.name}
	user={data.user}
	logoutAction={data.support ? '/admin/support/exit' : '/admin/logout'}
>
	{#snippet headerExtra()}
		<span class="hidden sm:inline-flex"><StoreStatusBadge status={data.store.status} /></span>
	{/snippet}
	{#if data.support}
		<div
			role="status"
			class="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-warning/40 bg-warn-soft px-4 py-2.5 text-ui text-warn-ink"
		>
			<Icon name="support_agent" />
			<p class="min-w-0 flex-1">
				<strong>Support access, read-only.</strong>
				You are viewing {data.store.name} as {data.support.name} from SymphoKart until
				{formatDateTime(data.support.expiresAt)}. Nothing can be changed, and every page you open is
				logged for the owner.
			</p>
			<form method="POST" action="/admin/support/exit">
				<button
					type="submit"
					class="interactive rounded-lg border border-warning/50 px-3 py-1 text-xs font-semibold hover:bg-warning/10"
				>
					Leave store
				</button>
			</form>
		</div>
	{/if}
	{@render children()}
</ConsoleShell>
<Toaster />
