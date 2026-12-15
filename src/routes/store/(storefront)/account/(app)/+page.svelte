<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { customerStatus } from '$lib/commerce/order-status';
	import { formatDate, formatINR } from '$lib/format';

	let { data } = $props();
</script>

<svelte:head><title>Your orders · {data.store.name}</title></svelte:head>

<section>
	<h2 class="sr-only">Your orders</h2>
	{#if data.orders.length}
		<ul class="divide-y divide-line rounded-2xl border border-line bg-surface shadow-sm">
			{#each data.orders as o (o.id)}
				<li>
					<a
						href="/orders/{o.id}"
						class="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-surface-2"
					>
						<div>
							<p class="font-medium text-ink">Order #{o.number}</p>
							<p class="text-xs text-ink-mute">
								{formatDate(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? '' : 's'}
							</p>
						</div>
						<div class="flex items-center gap-3">
							<Badge tone={customerStatus(o).tone}>{customerStatus(o).label}</Badge>
							<span class="text-sm font-semibold text-ink tabular-nums">
								{formatINR(o.totalPaise)}
							</span>
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<EmptyState icon="receipt_long" title="No orders yet">
			When you buy something, it shows up here with its invoice.
			{#snippet action()}<Button href="/products">Start shopping</Button>{/snippet}
		</EmptyState>
	{/if}
</section>
