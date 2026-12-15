<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import { formatDateTime, formatINR } from '$lib/format';
	import { stateName } from '$lib/tenant/gst';

	let { data, form } = $props();
	const o = $derived(data.order);
	const a = $derived(o.shippingAddress);
	const STATUS = {
		paid: { label: 'Paid', tone: 'success' },
		pending: { label: 'Awaiting payment', tone: 'warning' },
		cancelled: { label: 'Cancelled', tone: 'neutral' }
	} as const;
</script>

<svelte:head><title>Order #{o.number} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<a href="/admin/orders" class="text-xs font-medium text-ink-mute hover:text-ink">← All orders</a>
	<PageHeader title="Order #{o.number}" description="Placed {formatDateTime(o.createdAt)}">
		{#snippet actions()}
			<div class="flex flex-wrap items-center gap-2">
				<Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
				{#if o.gatewayMode === 'test'}<Badge tone="neutral" dot={false}>Test mode</Badge>{/if}
				{#if o.invoiceNumber}
					<Button href="/admin/orders/{o.id}/invoice" variant="secondary" icon="receipt_long">
						Invoice
					</Button>
				{/if}
			</div>
		{/snippet}
	</PageHeader>

	{#if form && 'cancelled' in form}<Alert tone="info">Order cancelled.</Alert>{/if}
	{#if form && 'message' in form}<Alert tone="danger">{form.message}</Alert>{/if}
	{#if o.gatewayMode === 'test' && o.status === 'paid'}
		<Alert tone="warning">
			Paid in Razorpay test mode: no real money moved. Do not ship this order.
		</Alert>
	{/if}

	<div class="grid gap-6 lg:grid-cols-[1fr_20rem]">
		<section class="card overflow-hidden">
			<h2 class="section-title px-5 pt-5 sm:px-6">Items</h2>
			<table class="mt-3 w-full text-left">
				<thead>
					<tr
						class="bg-surface-2 text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
					>
						<th class="px-5 py-2.5 sm:px-6">Product</th>
						<th class="px-3 py-2.5">SKU</th>
						<th class="px-3 py-2.5 text-right">Qty</th>
						<th class="px-5 py-2.5 text-right sm:px-6">Amount</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-line text-ui text-ink-soft">
					{#each data.items as i (i.id)}
						<tr>
							<td class="px-5 py-3 sm:px-6">
								<p class="text-ink">{i.name}</p>
								{#if i.variantLabel}<p class="text-xs text-ink-mute">{i.variantLabel}</p>{/if}
								<p class="text-xs text-ink-mute tabular-nums">{formatINR(i.unitPricePaise)} each</p>
							</td>
							<td class="px-3 py-3 font-mono text-[11.5px]">{i.sku}</td>
							<td class="num px-3 py-3">{i.quantity}</td>
							<td class="num px-5 py-3 text-ink sm:px-6">{formatINR(i.totalPaise)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<div class="border-t border-line px-5 py-4 sm:px-6">
				<OrderTotals
					totals={o}
					gstRegistered={o.gstRegistered}
					pricesIncludeGst={o.pricesIncludeGst}
				/>
			</div>
		</section>

		<div class="space-y-6">
			<section class="card p-5 text-ui">
				<h2 class="section-title">Customer</h2>
				<p class="mt-2 text-ink">{a.name}</p>
				<p class="text-ink-mute">{o.email}</p>
				<p class="text-ink-mute">+91 {a.phone}</p>
				{#if o.customerGstin}<p class="mt-1 font-mono text-[12px]">GSTIN {o.customerGstin}</p>{/if}
				<p class="mt-1 text-xs text-ink-mute">
					{o.customerUserId ? 'Has an account' : 'Guest checkout'}
				</p>
			</section>
			<section class="card p-5 text-ui">
				<h2 class="section-title">Deliver to</h2>
				<p class="mt-2 text-ink-soft">
					{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}<br />{stateName(a.stateCode)}
					{a.pincode}
				</p>
			</section>
			<section class="card p-5 text-ui">
				<h2 class="section-title">Payment</h2>
				<dl class="mt-2 space-y-1.5">
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">Razorpay order</dt>
						<dd class="font-mono text-[11.5px] break-all">{o.razorpayOrderId ?? '—'}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">Payment</dt>
						<dd class="font-mono text-[11.5px] break-all">{o.razorpayPaymentId ?? '—'}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">Paid</dt>
						<dd>{formatDateTime(o.paidAt)}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">Invoice</dt>
						<dd class="font-mono text-[11.5px]">{o.invoiceNumber ?? '—'}</dd>
					</div>
				</dl>
				{#if o.status === 'pending'}
					<p class="mt-3 text-xs text-ink-mute">
						The customer started paying but Razorpay has not confirmed it. If they gave up, you can
						cancel the order.
					</p>
					<form method="POST" action="?/cancel" use:enhance class="mt-3">
						<Button
							type="submit"
							variant="destructive"
							size="sm"
							onclick={(e: MouseEvent) => {
								if (!confirm('Cancel this unpaid order?')) e.preventDefault();
							}}
						>
							Cancel order
						</Button>
					</form>
				{/if}
			</section>
		</div>
	</div>
	<p class="text-xs text-ink-mute">
		Packing, shipping and refunds arrive with order operations (Phase 3).
	</p>
</div>
