<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import OrderTimeline from '$lib/components/OrderTimeline.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import ShipmentFields from '$lib/components/merchant/ShipmentFields.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import {
		FULFILMENT_STATUS,
		PAYMENT_STATUS,
		REFUND_STATUS,
		RETURN_STATUS,
		refundLabel
	} from '$lib/commerce/order-status';
	import { suggestedRefund } from '$lib/commerce/refund';
	import { formatDate, formatDateTime, formatINR } from '$lib/format';
	import { paiseToInput } from '$lib/money';
	import { stateName } from '$lib/tenant/gst';

	let { data, form } = $props();
	const o = $derived(data.order);
	const a = $derived(o.shippingAddress);
	const remaining = $derived(o.totalPaise - o.refundedPaise);
	const canRefund = $derived(!!o.paidAt && !!o.razorpayPaymentId && remaining > 0);
	const canCancel = $derived(
		o.status === 'paid' && (o.fulfilment === 'unfulfilled' || o.fulfilment === 'packed')
	);
	const refunded = $derived(refundLabel(o));
	const shipErrors = $derived(form && 'shipErrors' in form ? form.shipErrors : {});
	const shipValues = $derived(
		form && 'shipValues' in form
			? (form.shipValues as Record<string, string>)
			: { courier: o.courier, awb: o.awb, trackingUrl: o.trackingUrl }
	);

	// Partial refund: units chosen per line suggest an amount, which the merchant can change.
	let qty = $state<Record<string, number>>({});
	let amountInput = $state('');
	let amountEdited = $state(false);
	const suggested = $derived(
		suggestedRefund(
			data.items,
			Object.entries(qty).map(([orderItemId, quantity]) => ({ orderItemId, quantity })),
			{ shippingPaise: o.shippingPaise, includeShipping: false, remainingPaise: remaining }
		)
	);
	const amountShown = $derived(amountEdited ? amountInput : paiseToInput(suggested || null));

	function confirmSubmit(message: string) {
		return (e: MouseEvent) => {
			if (!confirm(message)) e.preventDefault();
		};
	}
	const unitsOf = (items: { quantity: number }[]) => items.reduce((s, i) => s + i.quantity, 0);
</script>

<svelte:head><title>Order #{o.number} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<a href="/admin/orders" class="text-xs font-medium text-ink-mute hover:text-ink">← All orders</a>
	<PageHeader title="Order #{o.number}" description="Placed {formatDateTime(o.createdAt)}">
		{#snippet actions()}
			<div class="flex flex-wrap items-center gap-2">
				<Badge tone={PAYMENT_STATUS[o.status].tone}>{PAYMENT_STATUS[o.status].label}</Badge>
				{#if o.status === 'paid'}
					<Badge tone={FULFILMENT_STATUS[o.fulfilment].tone}>
						{FULFILMENT_STATUS[o.fulfilment].label}
					</Badge>
				{/if}
				{#if refunded}<Badge tone="neutral">{refunded}</Badge>{/if}
				{#if o.gatewayMode === 'test'}<Badge tone="neutral" dot={false}>Test mode</Badge>{/if}
				{#if o.invoiceNumber}
					<!-- Full page load: paper pages are always light, even in a dark admin. -->
					<Button
						href="/admin/orders/{o.id}/invoice"
						variant="secondary"
						icon="receipt_long"
						data-sveltekit-reload
					>
						Invoice
					</Button>
				{/if}
			</div>
		{/snippet}
	</PageHeader>

	<Notify on={form} message={form && 'done' in form ? form.done : null} />
	{#if form && 'message' in form}<Alert tone="danger">{form.message}</Alert>{/if}
	{#if o.gatewayMode === 'test' && canCancel}
		<Alert tone="warning">
			Paid in Razorpay test mode: no real money moved. Do not send real goods for this order.
		</Alert>
	{/if}

	<div class="grid gap-6 lg:grid-cols-[1fr_20rem]">
		<div class="min-w-0 space-y-6">
			<section class="card overflow-hidden">
				<h2 class="section-title px-5 pt-5 sm:px-6">Items</h2>
				<div class="overflow-x-auto">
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
										<p class="text-xs text-ink-mute tabular-nums">
											{formatINR(i.unitPricePaise)} each
										</p>
									</td>
									<td class="px-3 py-3 font-mono text-[11.5px]">{i.sku}</td>
									<td class="num px-3 py-3">
										{i.quantity}
										{#if i.refundedQuantity}
											<p class="text-xs text-ink-mute">{i.refundedQuantity} refunded</p>
										{/if}
									</td>
									<td class="num px-5 py-3 text-ink sm:px-6">
										{formatINR(i.totalPaise + i.discountPaise)}
										{#if i.discountPaise}
											<p class="text-xs text-ink-mute">
												{formatINR(i.totalPaise)} after offer
											</p>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<div class="border-t border-line px-5 py-4 sm:px-6">
					<OrderTotals
						totals={o}
						gstRegistered={o.gstRegistered}
						pricesIncludeGst={o.pricesIncludeGst}
						discountLabel={o.offerCode ?? o.offerLabel}
					/>
					{#if o.refundedPaise}
						<dl class="mt-2 space-y-1 border-t border-line pt-2 text-ui">
							<div class="flex justify-between">
								<dt class="text-ink-mute">Refunded</dt>
								<dd class="num">−{formatINR(o.refundedPaise)}</dd>
							</div>
							<div class="flex justify-between font-semibold text-ink">
								<dt>Net</dt>
								<dd class="num">{formatINR(remaining)}</dd>
							</div>
						</dl>
					{/if}
				</div>
			</section>

			{#if data.refunds.length}
				<section class="card overflow-hidden">
					<h2 class="section-title px-5 pt-5 sm:px-6">Refunds</h2>
					<ul class="mt-3 divide-y divide-line border-t border-line">
						{#each data.refunds as r (r.id)}
							<li class="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-ui sm:px-6">
								<div class="min-w-0 flex-1">
									<p class="font-semibold text-ink tabular-nums">
										{formatINR(r.amountPaise)}
										{#if r.cancelsOrder}<span class="font-normal text-ink-mute">
												· cancellation
											</span>{/if}
									</p>
									<p class="text-xs text-ink-mute">
										{formatDateTime(r.createdAt)}
										{#if r.items.length}· {unitsOf(r.items)} unit{unitsOf(r.items) === 1
												? ''
												: 's'}{r.restock ? ', back in stock' : ''}{/if}
										{#if r.reason}· {r.reason}{/if}
									</p>
								</div>
								<Badge tone={REFUND_STATUS[r.status]!.tone}>{REFUND_STATUS[r.status]!.label}</Badge>
								{#if r.creditNoteNumber}
									<a
										href="/admin/orders/{o.id}/credit-notes/{r.id}"
										data-sveltekit-reload
										class="font-mono text-[11.5px] text-brand hover:underline"
									>
										{r.creditNoteNumber}
									</a>
								{/if}
							</li>
						{/each}
					</ul>
					{#if data.refunds.some((r) => r.status === 'pending')}
						<p class="border-t border-line px-5 py-3 text-xs text-ink-mute sm:px-6">
							Razorpay usually confirms refunds within minutes. This page checks again each time you
							open it.
						</p>
					{/if}
				</section>
			{/if}

			{#if data.returns.length}
				<section class="card overflow-hidden">
					<h2 class="section-title px-5 pt-5 sm:px-6">Returns and exchanges</h2>
					<ul class="mt-3 divide-y divide-line border-t border-line">
						{#each data.returns as r (r.id)}
							<li class="flex items-center gap-4 px-5 py-3 text-ui sm:px-6">
								<a href="/admin/returns/{r.id}" class="font-semibold text-ink hover:underline">
									R-{r.number}
								</a>
								<span class="flex-1 text-ink-mute">
									{r.kind === 'exchange' ? 'Exchange' : 'Return'} · {unitsOf(r.items)} unit{unitsOf(
										r.items
									) === 1
										? ''
										: 's'} · {formatDate(r.createdAt)}
								</span>
								<Badge tone={RETURN_STATUS[r.status]!.tone}>{RETURN_STATUS[r.status]!.label}</Badge>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<section class="card p-5 sm:p-6">
				<h2 class="section-title mb-4">Timeline</h2>
				<OrderTimeline placedAt={o.createdAt} events={data.events} />
			</section>
		</div>

		<div class="space-y-6">
			{#if o.status === 'paid'}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Shipping</h2>
					{#if o.fulfilment === 'unfulfilled' || o.fulfilment === 'packed'}
						{#if o.fulfilment === 'unfulfilled'}
							<p class="mt-1 text-xs text-ink-mute">Pack the items, then ship with any courier.</p>
							<form method="POST" action="?/pack" use:enhance class="mt-3">
								<Button type="submit" variant="secondary" size="sm" icon="inventory_2" block>
									Mark packed
								</Button>
							</form>
						{:else}
							<p class="mt-1 text-xs text-ink-mute">Packed {formatDateTime(o.packedAt)}.</p>
						{/if}
						<form method="POST" action="?/ship" use:enhance class="mt-4 border-t border-line pt-4">
							<ShipmentFields values={shipValues} errors={shipErrors} />
							<Button type="submit" size="sm" icon="local_shipping" block class="mt-4">
								Mark shipped
							</Button>
						</form>
					{:else}
						<dl class="mt-2 space-y-1.5">
							<div class="flex justify-between gap-3">
								<dt class="text-ink-mute">Courier</dt>
								<dd class="text-right">{o.courier}</dd>
							</div>
							{#if o.awb}
								<div class="flex justify-between gap-3">
									<dt class="text-ink-mute">AWB</dt>
									<dd class="font-mono text-[11.5px] break-all">{o.awb}</dd>
								</div>
							{/if}
							<div class="flex justify-between gap-3">
								<dt class="text-ink-mute">Shipped</dt>
								<dd>{formatDateTime(o.shippedAt)}</dd>
							</div>
							{#if o.deliveredAt}
								<div class="flex justify-between gap-3">
									<dt class="text-ink-mute">Delivered</dt>
									<dd>{formatDateTime(o.deliveredAt)}</dd>
								</div>
							{/if}
						</dl>
						{#if o.trackingUrl}
							<a
								href={o.trackingUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="mt-2 inline-block text-xs font-medium text-brand hover:underline"
							>
								Open tracking page ↗
							</a>
						{/if}
						{#if o.fulfilment === 'shipped'}
							<form method="POST" action="?/deliver" use:enhance class="mt-4">
								<Button
									type="submit"
									size="sm"
									icon="where_to_vote"
									block
									onclick={confirmSubmit('Mark this order as delivered? The customer is emailed.')}
								>
									Mark delivered
								</Button>
							</form>
							<details class="mt-3" open={!!(form && 'shipErrors' in form)}>
								<summary class="cursor-pointer text-xs font-medium text-ink-mute hover:text-ink">
									Change tracking details
								</summary>
								<form
									method="POST"
									action="?/tracking"
									use:enhance={() =>
										({ update }) =>
											update({ reset: false })}
									class="mt-3"
								>
									<ShipmentFields values={shipValues} errors={shipErrors} />
									<Button type="submit" variant="secondary" size="sm" block class="mt-3">
										Save tracking
									</Button>
								</form>
							</details>
						{/if}
					{/if}
				</section>
			{/if}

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
					{#if o.refundedPaise}
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Refunded</dt>
							<dd class="num">{formatINR(o.refundedPaise)}</dd>
						</div>
					{/if}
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
							onclick={confirmSubmit('Cancel this unpaid order?')}
						>
							Cancel order
						</Button>
					</form>
				{/if}
			</section>

			{#if canRefund && !data.canRefund}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Refund</h2>
					<p class="mt-1 text-xs text-ink-mute">
						Refunds and cancellations are done by the store owner or a manager.
					</p>
				</section>
			{:else if canRefund}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Refund</h2>
					<p class="mt-1 text-xs text-ink-mute">
						Refunds go back through your Razorpay account to how the customer paid. Up to
						<span class="num">{formatINR(remaining)}</span> left.
					</p>
					{#if form && 'refundError' in form}
						<div class="mt-3"><Alert tone="danger">{form.refundError}</Alert></div>
					{/if}
					{#if canCancel}
						<form method="POST" action="?/refund" use:enhance class="mt-3">
							<input type="hidden" name="cancel" value="1" />
							<Button
								type="submit"
								variant="destructive"
								size="sm"
								icon="block"
								block
								onclick={confirmSubmit(
									`Cancel order #${o.number} and refund ${formatINR(remaining)}? Its items go back into stock.`
								)}
							>
								Cancel order and refund
							</Button>
						</form>
					{/if}
					<details class="mt-3" open={!!(form && 'refundError' in form) && !canCancel}>
						<summary class="cursor-pointer text-xs font-medium text-ink-mute hover:text-ink">
							Refund part of this order
						</summary>
						<form method="POST" action="?/refund" use:enhance class="mt-3 space-y-3">
							<fieldset class="space-y-2">
								<legend class="text-ui font-medium text-ink-soft">Units</legend>
								{#each data.items as i (i.id)}
									{@const left = i.quantity - i.refundedQuantity}
									<label class="flex items-center justify-between gap-3 text-xs">
										<span class="min-w-0 truncate text-ink-soft">
											{i.name}{i.variantLabel ? ` · ${i.variantLabel}` : ''}
										</span>
										<input
											type="number"
											name="qty_{i.id}"
											min="0"
											max={left}
											value={qty[i.id] ?? 0}
											disabled={left === 0}
											oninput={(e) => (qty[i.id] = Math.max(0, Number(e.currentTarget.value) || 0))}
											class="h-8 w-16 rounded-lg border-line-2 bg-surface px-2 text-right text-ui tabular-nums"
											aria-label="Units of {i.name} to refund"
										/>
									</label>
								{/each}
							</fieldset>
							<TextField
								label="Amount"
								name="amount"
								inputmode="decimal"
								value={amountShown}
								oninput={(e: Event) => {
									amountEdited = true;
									amountInput = (e.currentTarget as HTMLInputElement).value;
								}}
								hint="Filled in from the units chosen. Change it for a goodwill or delivery refund."
								required
							>
								{#snippet prefix()}₹{/snippet}
							</TextField>
							<label class="flex items-start gap-2 text-xs text-ink-soft">
								<input type="checkbox" name="restock" class="mt-0.5 rounded border-line-2" />
								Put these units back in stock
							</label>
							<TextField label="Reason" name="reason" maxlength={300} placeholder="Optional" />
							<Button
								type="submit"
								variant="secondary"
								size="sm"
								icon="currency_rupee"
								block
								onclick={confirmSubmit(
									`Refund ₹${amountShown || '0'} to the customer? This cannot be undone.`
								)}
							>
								Refund
							</Button>
						</form>
					</details>
				</section>
			{/if}
		</div>
	</div>
</div>
