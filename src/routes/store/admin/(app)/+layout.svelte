<script lang="ts">
	import { page } from '$app/state';
	import ConsoleShell from '$lib/components/ConsoleShell.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import SetupBar from '$lib/components/merchant/SetupBar.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Toaster from '$lib/components/Toaster.svelte';
	import WorkspaceTabs from '$lib/components/merchant/WorkspaceTabs.svelte';
	import { currentTab, findCurrent } from '$lib/navigation';
	import { formatDateTime } from '$lib/format';

	let { data, children } = $props();
	// The server sends the menu: only what this person's role can open.
	const workspace = $derived(findCurrent(data.nav, page.url.pathname)?.item);
	const tabs = $derived((workspace?.tabs?.length ?? 0) > 1 ? workspace!.tabs! : null);
</script>

<ConsoleShell
	nav={data.nav}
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
	{#if data.setupBar}<SetupBar {...data.setupBar} />{/if}
	{#if tabs}
		<WorkspaceTabs
			label={workspace!.name}
			{tabs}
			current={currentTab(tabs, page.url.pathname, page.data.openTab)}
		/>
	{/if}
	<Notify param="setup" value="done" message="Business details saved." />
	{@render children()}
</ConsoleShell>
<Toaster />
