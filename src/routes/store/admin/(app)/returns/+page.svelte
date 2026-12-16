<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
	import { RETURN_STATUS } from '$lib/commerce/order-status';
	import { returnReasonLabel } from '$lib/commerce/refund';
	import { formatDateTime } from '$lib/format';

	let { data } = $props();

	const TABS = [
		{ id: 'open', label: 'Open' },
		{ id: 'closed', label: 'Closed' },
		{ id: 'all', label: 'All' }
	] as const;
	const units = (items: { quantity: number }[]) => items.reduce((s, i) => s + i.quantity, 0);
</script>

<svelte:head><title>Returns · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Returns"
		description="Requests customers send from their order page. Approve, receive the parcel, then refund or send a replacement."
	/>

	<nav
		class="flex w-fit gap-1 rounded-xl border border-line bg-surface p-1"
		aria-label="Return status"
	>
		{#each TABS as t (t.id)}
			<a
				href="/admin/returns{t.id === 'open' ? '' : `?tab=${t.id}`}"
				class="rounded-lg px-3 py-1.5 text-xs font-semibold {data.tab === t.id
					? 'bg-surface-3 text-ink'
					: 'text-ink-mute hover:text-ink'}"
				aria-current={data.tab === t.id ? 'page' : undefined}
			>
				{t.label}
			</a>
		{/each}
	</nav>

	{#if data.rows.length}
		<ul class="card divide-y divide-line overflow-hidden text-ui text-ink-soft">
			{#each data.rows as r (r.id)}
				<li
					class="grid gap-x-5 gap-y-2.5 px-4 py-3.5 hover:bg-surface-2 sm:px-5 md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center"
				>
					<div>
						<a
							href="/admin/orders/{r.orderId}#return-{r.id}"
							class="font-semibold text-ink hover:underline"
						>
							R-{r.number}
						</a>
						<p class="text-xs text-ink-mute">
							{r.kind === 'exchange' ? 'Exchange' : 'Return'} · {units(r.items)} unit{units(
								r.items
							) === 1
								? ''
								: 's'}
						</p>
					</div>
					<div class="min-w-0">
						<p class="truncate text-ink">{returnReasonLabel(r.reason)}</p>
						<p class="truncate text-xs text-ink-mute">
							Order #{r.orderNumber} · {r.customerName}
						</p>
					</div>
					<div>
						<Badge tone={RETURN_STATUS[r.status]!.tone}>{RETURN_STATUS[r.status]!.label}</Badge>
						<p class="mt-1 text-xs text-ink-mute">{formatDateTime(r.createdAt)}</p>
					</div>
					<div class="flex flex-wrap gap-2 md:justify-end">
						{#each r.links.filter((l) => l.tone === 'primary' && !l.blocked) as link (link.rel)}
							<ActionLink {link} title="{link.label}: R-{r.number}" />
						{/each}
						<a
							href="/admin/orders/{r.orderId}#return-{r.id}"
							class="interactive inline-flex h-8 items-center rounded-xl px-3 text-xs font-semibold text-ink-soft hover:bg-surface-3"
						>
							Open
						</a>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<EmptyState
			icon="assignment_return"
			title={data.tab === 'open' ? 'No open requests' : 'No requests here yet'}
		>
			Customers can ask for a return or exchange from their order page after delivery.
		</EmptyState>
	{/if}
</div>
