<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import { FULFILMENT_STATUS, PAYMENT_STATUS, refundLabel } from '$lib/commerce/order-status';
	import { formatDate, formatDateTime, formatINR, formatNumber } from '$lib/format';
	import { stateName } from '$lib/tenant/gst';

	let { data } = $props();
	const c = $derived(data.customer);
	const a = $derived(c.address);
</script>

<svelte:head><title>{c.name || c.email} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<a href="/admin/customers" class="text-xs font-medium text-ink-mute hover:text-ink">
		← Customers
	</a>
	<PageHeader title={c.name || c.email} description={c.email}>
		{#snippet actions()}
			{#if c.account}<Badge tone="success">Has an account</Badge>{:else}<Badge tone="neutral">
					Guest
				</Badge>{/if}
		{/snippet}
	</PageHeader>

	<div class="grid gap-4 sm:grid-cols-3">
		<StatTile label="Paid orders" value={formatNumber(c.stats.orders)} icon="receipt_long" />
		<StatTile
			label="Spent"
			value={formatINR(c.stats.spentPaise)}
			icon="payments"
			hint="After refunds"
		/>
		<StatTile
			label="Customer since"
			value={formatDate(c.stats.firstOrderAt ?? c.account?.createdAt ?? null)}
			icon="event"
		/>
	</div>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
		<section class="card overflow-hidden">
			<h2 class="section-title px-5 pt-5 sm:px-6">Orders</h2>
			{#if c.orders.length}
				<div class="overflow-x-auto">
					<table class="mt-3 w-full text-left">
						<thead>
							<tr
								class="bg-surface-2 text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
							>
								<th class="px-5 py-2.5 sm:px-6">Order</th>
								<th class="px-3 py-2.5">Status</th>
								<th class="px-3 py-2.5">Placed</th>
								<th class="px-5 py-2.5 text-right sm:px-6">Total</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-line text-ui text-ink-soft">
							{#each c.orders as o (o.id)}
								<tr class="hover:bg-surface-2">
									<td class="px-5 py-3 sm:px-6">
										<a href="/admin/orders/{o.id}" class="font-semibold text-ink hover:underline">
											#{o.number}
										</a>
									</td>
									<td class="px-3 py-3">
										<div class="flex flex-wrap gap-1.5">
											<Badge tone={PAYMENT_STATUS[o.status].tone}>
												{PAYMENT_STATUS[o.status].label}
											</Badge>
											{#if o.status === 'paid'}
												<Badge tone={FULFILMENT_STATUS[o.fulfilment].tone}>
													{FULFILMENT_STATUS[o.fulfilment].label}
												</Badge>
											{/if}
											{#if refundLabel(o)}<Badge tone="neutral" dot={false}>
													{refundLabel(o)}
												</Badge>{/if}
											{#if o.gatewayMode === 'test'}<Badge tone="neutral" dot={false}>
													Test
												</Badge>{/if}
										</div>
									</td>
									<td class="px-3 py-3 text-xs">{formatDateTime(o.createdAt)}</td>
									<td class="num px-5 py-3 text-ink sm:px-6">{formatINR(o.totalPaise)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="px-5 py-6 text-ui text-ink-mute sm:px-6">No orders yet.</p>
			{/if}
		</section>

		<div class="space-y-6">
			<section class="card p-5 text-ui">
				<h2 class="section-title">Contact</h2>
				<p class="mt-2 text-ink-soft">{c.email}</p>
				{#if c.phone}<p class="text-ink-mute">+91 {c.phone}</p>{/if}
				{#if c.account}
					<p class="mt-2 text-xs text-ink-mute">
						Account opened {formatDate(c.account.createdAt)}{c.account.lastLoginAt
							? ` · last signed in ${formatDate(c.account.lastLoginAt)}`
							: ''}
					</p>
				{/if}
			</section>
			{#if a}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Latest delivery address</h2>
					<p class="mt-2 text-ink-soft">
						{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}<br />{stateName(a.stateCode)}
						{a.pincode}
					</p>
				</section>
			{/if}
		</div>
	</div>
</div>
