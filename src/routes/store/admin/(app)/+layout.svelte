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

	// A support visit closes by itself as soon as the owner declines access, the
	// ticket is resolved or the time runs out, without waiting for a click.
	$effect(() => {
		if (!data.support) return;
		let stopped = false;
		async function check() {
			if (stopped) return;
			try {
				const res = await fetch('/admin/support/status', { cache: 'no-store' });
				const { active, back } = (await res.json()) as { active: boolean; back: string | null };
				if (!active && back && !stopped) {
					stopped = true;
					window.location.replace(back);
				}
			} catch {
				// Offline for a moment: the next check, or the next click, closes it.
			}
		}
		const timer = setInterval(check, 10_000);
		const untilExpiry = new Date(data.support.expiresAt).getTime() - Date.now() + 1_000;
		const expiry = setTimeout(check, Math.max(1_000, Math.min(untilExpiry, 2 ** 31 - 1)));
		const onFocus = () => document.visibilityState === 'visible' && check();
		document.addEventListener('visibilitychange', onFocus);
		return () => {
			stopped = true;
			clearInterval(timer);
			clearTimeout(expiry);
			document.removeEventListener('visibilitychange', onFocus);
		};
	});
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
