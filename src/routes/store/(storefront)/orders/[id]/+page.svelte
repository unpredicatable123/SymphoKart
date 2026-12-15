<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import { formatDateTime, formatINR } from '$lib/format';
	import { stateName } from '$lib/tenant/gst';

	let { data } = $props();
	const o = $derived(data.order);
	const a = $derived(o.shippingAddress);

	// A payment confirmed by webhook a moment later: check again for two minutes.
	onMount(() => {
		if (o.status !== 'pending') return;
		let tries = 0;
		const timer = setInterval(async () => {
			if (++tries > 24 || data.order.status !== 'pending') return clearInterval(timer);
			await invalidateAll();
		}, 5000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>Order #{o.number} · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mx-auto max-w-3xl px-4 pt-8 sm:px-8">
	<div class="rounded-2xl border border-line bg-surface p-6 text-center shadow-sm sm:p-8">
		{#if o.status === 'paid'}
			<span
				class="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand-strong"
			>
				<Icon name="check" size={26} />
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink">
				Thank you, your order is confirmed
			</h1>
			<p class="mt-2 text-sm text-ink-mute">
				Order #{o.number} · paid {formatDateTime(o.paidAt)}. A confirmation is on its way to {o.email}.
			</p>
		{:else if o.status === 'pending'}
			<span class="mx-auto grid size-12 place-items-center rounded-full bg-warn-soft text-warn-ink">
				<Icon name="hourglass_top" size={24} />
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink">
				Waiting for your payment
			</h1>
			<p class="mt-2 text-sm text-ink-mute">
				If you have paid, this page updates by itself within a minute or two. If you closed the
				payment window, your cart is still saved: <a
					href="/cart"
					class="font-medium text-brand-strong hover:underline"
				>
					try again
				</a>.
			</p>
		{:else}
			<span class="mx-auto grid size-12 place-items-center rounded-full bg-surface-2 text-ink-mute">
				<Icon name="block" size={24} />
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink">
				This order was cancelled
			</h1>
			<p class="mt-2 text-sm text-ink-mute">No payment was taken for order #{o.number}.</p>
		{/if}
		{#if o.status === 'paid' && o.invoiceNumber}
			<div class="mt-5 flex flex-wrap justify-center gap-2">
				<Button href={data.invoicePath} variant="secondary" icon="receipt_long">
					View invoice
				</Button>
				<Button href="/products" variant="ghost">Continue shopping</Button>
			</div>
		{/if}
	</div>

	<div class="mt-6 grid gap-6 sm:grid-cols-[1fr_16rem]">
		<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
			<h2 class="mb-3 font-semibold text-ink">Items</h2>
			<ul class="divide-y divide-line text-sm">
				{#each data.items as item (item.id)}
					<li class="flex justify-between gap-3 py-2.5">
						<div>
							<p class="text-ink">{item.quantity} × {item.name}</p>
							{#if item.variantLabel}<p class="text-xs text-ink-mute">{item.variantLabel}</p>{/if}
						</div>
						<p class="text-ink tabular-nums">{formatINR(item.totalPaise)}</p>
					</li>
				{/each}
			</ul>
			<div class="mt-3 border-t border-line pt-3">
				<OrderTotals
					totals={o}
					gstRegistered={o.gstRegistered}
					pricesIncludeGst={o.pricesIncludeGst}
					totalLabel={o.status === 'paid' ? 'Total paid' : 'Total'}
				/>
			</div>
		</section>
		<section class="h-fit rounded-2xl border border-line bg-surface p-5 text-sm shadow-sm">
			<h2 class="mb-2 font-semibold text-ink">Delivering to</h2>
			<p class="text-ink">{a.name}</p>
			<p class="text-ink-soft">
				{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}<br />{stateName(a.stateCode)}
				{a.pincode}
			</p>
			<p class="mt-1 text-ink-mute">+91 {a.phone}</p>
		</section>
	</div>
</div>
