<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
	import NextStep from '$lib/components/merchant/NextStep.svelte';
	import { FULFILMENT_STATUS, PAYMENT_STATUS, refundLabel } from '$lib/commerce/order-status';
	import { formatDateTime, formatINR, formatNumber } from '$lib/format';
	import type { ActionDone } from '$lib/links';
	import { stateName } from '$lib/tenant/gst';

	let { data } = $props();

	const STAGES = {
		pack: {
			title: 'To pack',
			description: 'Paid orders, the longest waiting first. Pack the items, then ship them.',
			empty: 'Nothing to pack',
			emptyBody: 'New paid orders appear here.'
		},
		ship: {
			title: 'To ship',
			description: 'Packed and ready. Hand them to any courier and enter the tracking number.',
			empty: 'Nothing to ship',
			emptyBody: 'Orders you mark as packed wait here for a courier.'
		},
		transit: {
			title: 'On the way',
			description: 'With the courier. Mark each one delivered when it arrives.',
			empty: 'Nothing on the way',
			emptyBody: 'Shipped orders stay here until they are delivered.'
		},
		all: {
			title: 'All orders',
			description: 'Every order placed in your store. Search by number, customer or invoice.',
			empty: 'No orders yet',
			emptyBody: 'New orders appear here as soon as customers pay.'
		}
	} as const;
	const stage = $derived(STAGES[data.stage]);
	const searching = $derived(!!(data.filters.q || data.filters.status));

	const from = $derived((data.page - 1) * data.pageSize + 1);
	const to = $derived(Math.min(data.page * data.pageSize, data.total));
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));

	/** What the last action said, with the steps that can follow it. */
	let done = $state<ActionDone | null>(null);
	const follow = (r: ActionDone) => {
		if (!r.next?.length) return false;
		done = r;
		return true;
	};

	function href(changes: Record<string, string | number>) {
		const params = new URLSearchParams(page.url.searchParams);
		for (const [k, v] of Object.entries(changes)) {
			if (v === '' || v === 1) params.delete(k);
			else params.set(k, String(v));
		}
		if (!('page' in changes)) params.delete('page');
		if ('q' in changes || 'status' in changes) params.set('stage', 'all');
		return `/admin/orders?${params}`;
	}

	type Row = (typeof data.rows)[number];
	/** On a list each order shows its next steps; the rest are on the order itself. */
	const rowLinks = (o: Row) => o.links.filter((l) => ['pack', 'ship', 'deliver'].includes(l.rel));
	const when = (o: Row) =>
		data.stage === 'ship'
			? `Packed ${formatDateTime(o.packedAt)}`
			: data.stage === 'transit'
				? `Shipped ${formatDateTime(o.shippedAt)}`
				: o.paidAt
					? `Paid ${formatDateTime(o.paidAt)}`
					: `Placed ${formatDateTime(o.createdAt)}`;
</script>

<svelte:head><title>{stage.title} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader title={stage.title} description={stage.description}>
		{#snippet actions()}
			<Button href="/admin/orders/new" icon="add">New order</Button>
		{/snippet}
	</PageHeader>

	<NextStep result={done} onclose={() => (done = null)} ondone={follow} />

	<div class="flex flex-wrap items-center gap-2">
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
				placeholder="Find any order: number, customer, email or invoice"
				aria-label="Search orders"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ui text-ink focus:ring-0"
			/>
		</form>
		{#if data.stage === 'all'}
			<select
				aria-label="Status"
				class="h-9 rounded-xl border-line-2 bg-surface text-ui text-ink focus:border-brand focus:ring-0"
				value={data.filters.status}
				onchange={(e) => goto(href({ status: e.currentTarget.value }))}
			>
				<option value="">All statuses</option>
				<option value="paid">Paid</option>
				<option value="delivered">Delivered</option>
				<option value="pending">Awaiting payment</option>
				<option value="cancelled">Cancelled</option>
			</select>
		{/if}
		{#if searching}
			<Button href="/admin/orders?stage=all" variant="ghost" size="sm" icon="close">Clear</Button>
		{/if}
	</div>

	{#if data.rows.length}
		<ul class="card divide-y divide-line overflow-hidden text-ui text-ink-soft">
			{#each data.rows as o (o.id)}
				{@const steps = rowLinks(o)}
				<li
					class="grid gap-x-5 gap-y-2.5 px-4 py-3.5 hover:bg-surface-2 sm:px-5 md:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center"
				>
					<div class="flex items-baseline justify-between gap-3 md:block">
						<a href="/admin/orders/{o.id}" class="font-semibold text-ink hover:underline">
							#{o.number}
						</a>
						<p class="text-xs text-ink-mute tabular-nums">
							{formatINR(o.totalPaise)} · {formatNumber(o.units)}
							{o.units === 1 ? 'item' : 'items'}
						</p>
					</div>
					<div class="min-w-0">
						<p class="truncate text-ink">{o.customerName}</p>
						<p class="truncate text-xs text-ink-mute">
							{o.city}, {stateName(o.stateCode)} <span class="tabular-nums">{o.pincode}</span>
						</p>
					</div>
					<div class="min-w-0 text-xs">
						{#if data.stage === 'all'}
							<div class="mb-1 flex flex-wrap gap-1.5">
								{#if o.status === 'paid'}
									<Badge tone={FULFILMENT_STATUS[o.fulfilment].tone}>
										{FULFILMENT_STATUS[o.fulfilment].label}
									</Badge>
								{:else}
									<Badge tone={PAYMENT_STATUS[o.status].tone}>
										{PAYMENT_STATUS[o.status].label}
									</Badge>
								{/if}
								{#if refundLabel(o)}<Badge tone="neutral" dot={false}>{refundLabel(o)}</Badge>{/if}
							</div>
						{/if}
						<p class="text-ink-mute">
							{when(o)}
							{#if o.source === 'manual'}· By hand{:else if o.gatewayMode === 'test'}· Test mode{/if}
						</p>
						{#if data.stage === 'transit'}
							<p class="truncate text-ink-mute">
								{o.courier}{#if o.awb}<span class="font-mono text-[11px]"> · {o.awb}</span>{/if}
							</p>
						{/if}
						{#if o.cancelling}<p class="text-warn-ink">Being cancelled</p>{/if}
					</div>
					<div class="flex flex-wrap items-center gap-2 md:justify-end">
						{#each steps as link (link.rel)}
							<ActionLink
								{link}
								title="{link.rel === 'deliver' ? 'Deliver' : 'Ship'} order #{o.number}"
								ondone={follow}
							/>
						{:else}
							<Button href="/admin/orders/{o.id}" variant="ghost" size="sm">Open</Button>
						{/each}
					</div>
				</li>
			{/each}
		</ul>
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
		<EmptyState icon="receipt_long" title={searching ? 'No matching orders' : stage.empty}>
			{searching ? 'Try another search, or clear it.' : stage.emptyBody}
		</EmptyState>
	{/if}
</div>
