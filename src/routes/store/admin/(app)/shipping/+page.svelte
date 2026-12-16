<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { formatDateTime, formatINR } from '$lib/format';
	import { stateName } from '$lib/tenant/gst';

	let { data, form } = $props();

	const TABS = [
		{ id: 'pack', label: 'To pack', empty: 'Nothing to pack. New paid orders appear here.' },
		{ id: 'ship', label: 'To ship', empty: 'No packed orders waiting for a courier.' },
		{ id: 'transit', label: 'In transit', empty: 'No orders on the way right now.' }
	] as const;
	const current = $derived(TABS.find((t) => t.id === data.tab)!);
</script>

<svelte:head><title>Shipping · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Shipping"
		description="Pack paid orders, ship them with any courier, then mark them delivered. Customers get an email at each step."
	/>

	<Notify on={form} message={form && 'done' in form ? form.done : null} />
	{#if form && 'message' in form}<Alert tone="danger">{form.message}</Alert>{/if}

	<nav
		class="flex w-fit gap-1 rounded-xl border border-line bg-surface p-1"
		aria-label="Shipping stage"
	>
		{#each TABS as t (t.id)}
			<a
				href="/admin/shipping{t.id === 'pack' ? '' : `?tab=${t.id}`}"
				class="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold {data.tab ===
				t.id
					? 'bg-brand text-white'
					: 'text-ink-soft hover:bg-surface-2'}"
				aria-current={data.tab === t.id ? 'page' : undefined}
			>
				{t.label}
				<span
					class="rounded-full px-1.5 tabular-nums {data.tab === t.id
						? 'bg-white/20'
						: 'bg-surface-2 text-ink-mute'}"
				>
					{data.counts[t.id]}
				</span>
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
							<th class="px-3.5 py-2.5">Order</th>
							<th class="px-3.5 py-2.5">Deliver to</th>
							<th class="px-3.5 py-2.5 text-right">Units</th>
							<th class="px-3.5 py-2.5">
								{data.tab === 'transit' ? 'Shipment' : data.tab === 'ship' ? 'Packed' : 'Paid'}
							</th>
							<th class="px-3.5 py-2.5 text-right"><span class="sr-only">Action</span></th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line text-ui text-ink-soft">
						{#each data.rows as o (o.id)}
							<tr class="hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<a href="/admin/orders/{o.id}" class="font-semibold text-ink hover:underline">
										#{o.number}
									</a>
									<p class="text-xs text-ink-mute tabular-nums">{formatINR(o.totalPaise)}</p>
									{#if o.gatewayMode === 'test'}<Badge tone="neutral" dot={false}>Test</Badge>{/if}
								</td>
								<td class="px-3.5 py-3">
									<p class="text-ink">{o.customerName}</p>
									<p class="text-xs text-ink-mute">
										{o.city}, {stateName(o.stateCode)}
										<span class="tabular-nums">{o.pincode}</span>
									</p>
								</td>
								<td class="num px-3.5 py-3">{o.units}</td>
								<td class="px-3.5 py-3 text-xs">
									{#if data.tab === 'transit'}
										<p class="text-ink">{o.courier}</p>
										{#if o.awb}<p class="font-mono text-[11px] text-ink-mute">{o.awb}</p>{/if}
										<p class="text-ink-mute">Shipped {formatDateTime(o.shippedAt)}</p>
									{:else}
										{formatDateTime(data.tab === 'ship' ? o.packedAt : o.paidAt)}
									{/if}
								</td>
								<td class="px-3.5 py-3 text-right">
									{#if data.tab === 'pack'}
										<form method="POST" action="?/pack" use:enhance class="inline">
											<input type="hidden" name="orderId" value={o.id} />
											<Button type="submit" variant="secondary" size="sm" icon="inventory_2">
												Mark packed
											</Button>
										</form>
									{:else if data.tab === 'ship'}
										<Button href="/admin/orders/{o.id}" size="sm" icon="local_shipping">
											Ship
										</Button>
									{:else}
										<form method="POST" action="?/deliver" use:enhance class="inline">
											<input type="hidden" name="orderId" value={o.id} />
											<Button
												type="submit"
												variant="secondary"
												size="sm"
												icon="where_to_vote"
												onclick={(e: MouseEvent) => {
													if (!confirm(`Mark order #${o.number} as delivered?`)) e.preventDefault();
												}}
											>
												Delivered
											</Button>
										</form>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<EmptyState icon="local_shipping" title={current.empty} />
	{/if}
	<p class="text-xs text-ink-mute">
		Ship with any courier you like. Enter its name, the AWB and the tracking link on the order, and
		the customer gets them by email.
	</p>
</div>
