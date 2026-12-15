<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { FULFILMENT_STATUS, PAYMENT_STATUS, refundLabel } from '$lib/commerce/order-status';
	import { formatDateTime, formatINR, formatNumber } from '$lib/format';

	let { data } = $props();

	const STATUS = PAYMENT_STATUS;
	const TABS = [
		{ id: 'paid', label: 'Paid' },
		{ id: 'pending', label: 'Awaiting payment' },
		{ id: 'all', label: 'All' }
	];

	const from = $derived((data.page - 1) * data.pageSize + 1);
	const to = $derived(Math.min(data.page * data.pageSize, data.total));
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));

	function href(changes: Record<string, string | number>) {
		const params = new URLSearchParams(page.url.searchParams);
		for (const [k, v] of Object.entries(changes)) {
			if (v === '' || v === 1 || (k === 'status' && v === 'paid')) params.delete(k);
			else params.set(k, String(v));
		}
		if (!('page' in changes)) params.delete('page');
		const s = params.toString();
		return `/admin/orders${s ? `?${s}` : ''}`;
	}
</script>

<svelte:head><title>Orders · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Orders"
		description="Orders placed on your storefront: payment, shipping and refunds."
	/>

	<div class="flex flex-wrap items-center gap-3">
		<nav class="flex gap-1 rounded-xl border border-line bg-surface p-1" aria-label="Order status">
			{#each TABS as t (t.id)}
				<a
					href={href({ status: t.id })}
					class="rounded-lg px-3 py-1.5 text-xs font-semibold {data.filters.status === t.id
						? 'bg-brand text-white'
						: 'text-ink-soft hover:bg-surface-2'}"
					aria-current={data.filters.status === t.id ? 'page' : undefined}
				>
					{t.label}
				</a>
			{/each}
		</nav>
		<form
			class="flex h-9 min-w-60 flex-1 items-center gap-2 rounded-xl border border-line-2 bg-surface px-2.5 focus-within:border-brand"
			role="search"
			onsubmit={(e) => {
				e.preventDefault();
				const q = new FormData(e.currentTarget).get('q');
				goto(href({ q: String(q ?? '').trim() }), { keepFocus: true });
			}}
		>
			<Icon name="search" size={18} class="text-ink-mute" />
			<input
				name="q"
				type="search"
				value={data.filters.q}
				placeholder="Order number, customer, email or invoice"
				aria-label="Search orders"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ui text-ink focus:ring-0"
			/>
		</form>
	</div>

	{#if data.rows.length}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr
							class="bg-surface-2 text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
						>
							<th class="px-3.5 py-2.5">Order</th>
							<th class="px-3.5 py-2.5">Customer</th>
							<th class="px-3.5 py-2.5">Status</th>
							<th class="px-3.5 py-2.5">Placed</th>
							<th class="px-3.5 py-2.5 text-right">Total</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line text-ui text-ink-soft">
						{#each data.rows as o (o.id)}
							<tr class="hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<a href="/admin/orders/{o.id}" class="font-semibold text-ink hover:underline">
										#{o.number}
									</a>
									{#if o.invoiceNumber}<p class="font-mono text-[11px] text-ink-mute">
											{o.invoiceNumber}
										</p>{/if}
								</td>
								<td class="px-3.5 py-3">
									<p class="text-ink">{o.customerName}</p>
									<p class="text-xs text-ink-mute">{o.email}</p>
								</td>
								<td class="px-3.5 py-3">
									<div class="flex flex-wrap gap-1.5">
										<Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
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
								<td class="px-3.5 py-3 whitespace-nowrap">{formatDateTime(o.createdAt)}</td>
								<td class="num px-3.5 py-3 font-medium text-ink">{formatINR(o.totalPaise)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
		{#if pages > 1}
			<div class="flex items-center justify-between text-xs text-ink-mute">
				<span class="tabular-nums">
					{formatNumber(from)}–{formatNumber(to)} of {formatNumber(data.total)} orders
				</span>
				<div class="flex gap-2">
					{#if data.page > 1}<Button
							variant="secondary"
							size="sm"
							href={href({ page: data.page - 1 })}
							icon="chevron_left"
						>
							Previous
						</Button>{/if}
					{#if data.page < pages}<Button
							variant="secondary"
							size="sm"
							href={href({ page: data.page + 1 })}
							trailingIcon="chevron_right"
						>
							Next
						</Button>{/if}
				</div>
			</div>
		{/if}
	{:else}
		<EmptyState
			icon="receipt_long"
			title={data.filters.q ? 'No matching orders' : 'No orders here yet'}
		>
			{#if data.filters.q}
				Try another search.
			{:else if data.store.status !== 'live'}
				Orders appear here once your store is published and customers start buying.
			{:else}
				New orders appear here as soon as customers pay.
			{/if}
			{#snippet action()}
				{#if data.store.status !== 'live' && !data.filters.q}
					<Button href="/admin/settings/storefront" variant="secondary">
						Go to storefront settings
					</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{/if}
</div>
