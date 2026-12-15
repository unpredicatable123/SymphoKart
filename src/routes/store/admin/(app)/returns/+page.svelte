<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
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
		description="Return and exchange requests customers send from their order page, within the return window you set in Storefront settings."
	/>

	<nav
		class="flex w-fit gap-1 rounded-xl border border-line bg-surface p-1"
		aria-label="Return status"
	>
		{#each TABS as t (t.id)}
			<a
				href="/admin/returns{t.id === 'open' ? '' : `?tab=${t.id}`}"
				class="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold {data.tab ===
				t.id
					? 'bg-brand text-white'
					: 'text-ink-soft hover:bg-surface-2'}"
				aria-current={data.tab === t.id ? 'page' : undefined}
			>
				{t.label}
				{#if t.id === 'open'}
					<span
						class="rounded-full px-1.5 tabular-nums {data.tab === t.id
							? 'bg-white/20'
							: 'bg-surface-2 text-ink-mute'}"
					>
						{data.open}
					</span>
				{/if}
			</a>
		{/each}
	</nav>

	{#if data.rows.length}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr
							class="bg-surface-2 text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
						>
							<th class="px-3.5 py-2.5">Request</th>
							<th class="px-3.5 py-2.5">Order</th>
							<th class="px-3.5 py-2.5">Reason</th>
							<th class="px-3.5 py-2.5">Status</th>
							<th class="px-3.5 py-2.5">Asked</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line text-ui text-ink-soft">
						{#each data.rows as r (r.id)}
							<tr class="hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<a href="/admin/returns/{r.id}" class="font-semibold text-ink hover:underline">
										R-{r.number}
									</a>
									<p class="text-xs text-ink-mute">
										{r.kind === 'exchange' ? 'Exchange' : 'Return'} · {units(r.items)} unit{units(
											r.items
										) === 1
											? ''
											: 's'}
									</p>
								</td>
								<td class="px-3.5 py-3">
									<a href="/admin/orders/{r.orderId}" class="text-ink hover:underline">
										#{r.orderNumber}
									</a>
									<p class="text-xs text-ink-mute">{r.customerName}</p>
								</td>
								<td class="px-3.5 py-3">{returnReasonLabel(r.reason)}</td>
								<td class="px-3.5 py-3">
									<Badge tone={RETURN_STATUS[r.status]!.tone}>
										{RETURN_STATUS[r.status]!.label}
									</Badge>
								</td>
								<td class="px-3.5 py-3 text-xs">{formatDateTime(r.createdAt)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<EmptyState
			icon="assignment_return"
			title={data.tab === 'open' ? 'No open requests' : 'No requests here yet'}
		>
			Customers can ask for a return or exchange from their order page after delivery.
		</EmptyState>
	{/if}
</div>
