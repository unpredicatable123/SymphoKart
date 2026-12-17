<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import OrderTimeline from '$lib/components/OrderTimeline.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
	import OrderSteps from '$lib/components/merchant/OrderSteps.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import {
		FULFILMENT_STATUS,
		PAYMENT_STATUS,
		REFUND_STATUS,
		RETURN_STATUS,
		refundLabel
	} from '$lib/commerce/order-status';
	import { deliveryPaidBy } from '$lib/commerce/expenses';
	import { returnReasonLabel, suggestedRefund } from '$lib/commerce/refund';
	import { formatDate, formatDateTime, formatINR } from '$lib/format';
	import { blockedReason, findLink, type Link } from '$lib/links';
	import { paiseToInput } from '$lib/money';
	import { stateName } from '$lib/tenant/gst';
	import { PAYMENT_METHODS, isPaymentMethod } from '$lib/commerce/manual-order';

	let { data, form } = $props();
	const o = $derived(data.order);
	const a = $derived(o.shippingAddress);
	const remaining = $derived(o.totalPaise - o.refundedPaise);
	const refunded = $derived(refundLabel(o));

	// What can be done comes from the server with the order; this page only places it.
	const pick = (...rels: string[]) =>
		rels.map((rel) => findLink(data.links, rel)).filter((l): l is Link => !!l);
	const steps = $derived(pick('pack', 'ship', 'deliver'));
	const refundLink = $derived(findLink(data.links, 'refund'));
	const refundBlocked = $derived(blockedReason(data.links, 'refund'));
	const stopLinks = $derived(pick('cancel', 'cancel-refund'));
	const openReturns = $derived(
		data.returns.filter((r) => ['requested', 'approved', 'received'].includes(r.status))
	);
	const itemOf = (id: string) => data.items.find((i) => i.id === id);
	const kind = (r: { kind: string }) => (r.kind === 'exchange' ? 'Exchange' : 'Return');

	const manual = $derived(o.source === 'manual');
	const paidBy = $derived(
		o.paymentMethod && isPaymentMethod(o.paymentMethod) ? PAYMENT_METHODS[o.paymentMethod] : 'Other'
	);

	const advice = $derived.by(() => {
		if (o.status === 'pending')
			return 'The customer started paying but Razorpay has not confirmed it.';
		if (o.status === 'cancelled') return 'This order was cancelled. Nothing more to do.';
		if (data.cancelling) return 'A cancellation is waiting for Razorpay. Do not ship this order.';
		if (openReturns.length) return 'The customer asked for a return. It is open below.';
		return {
			unfulfilled: 'Pack the items below, then hand them to a courier.',
			packed: 'Packed. Hand it to any courier and enter the tracking number.',
			shipped: 'On its way. Mark it delivered when it arrives.',
			delivered: 'Delivered. Nothing more to do.'
		}[o.fulfilment];
	});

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
				{#if !manual && o.gatewayMode === 'test'}<Badge tone="neutral" dot={false}>
						Test mode
					</Badge>{/if}
				{#each pick('invoice') as link (link.rel)}<ActionLink {link} />{/each}
				{#if data.nextOrder}
					<Button
						href={data.nextOrder.href}
						variant="ghost"
						size="sm"
						trailingIcon={data.nextOrder.icon}
					>
						{data.nextOrder.label}
					</Button>
				{/if}
			</div>
		{/snippet}
	</PageHeader>

	<Notify on={form} message={form && 'done' in form ? form.done : null} />
	<Notify param="created" value="1" message="Order saved." />
	{#if form && 'message' in form}<Alert tone="danger">{form.message}</Alert>{/if}
	{#if !manual && o.gatewayMode === 'test' && steps.length}
		<Alert tone="warning">
			Paid in Razorpay test mode: no real money moved. Do not send real goods for this order.
		</Alert>
	{/if}

	<!-- Where the order is, and the step that comes next -->
	<section class="card overflow-hidden">
		<div class="px-3 py-5 sm:px-6"><OrderSteps order={o} /></div>
		<div
			class="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-5 py-3.5 sm:px-6"
		>
			<p class="min-w-48 flex-1 text-ui text-ink-soft">{advice}</p>
			<div class="flex flex-wrap gap-2">
				{#each stopLinks as link (link.rel)}
					<ActionLink {link} variant="ghost" size="md" title="Cancel order #{o.number}" />
				{/each}
				{#each [...steps].reverse() as link (link.rel)}
					<ActionLink
						{link}
						size="md"
						title="{link.rel === 'deliver' ? 'Deliver' : 'Ship'} order #{o.number}"
					/>
				{/each}
			</div>
		</div>
	</section>

	{#each openReturns as r (r.id)}
		{@render returnCard(r)}
	{/each}

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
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

			{#each data.returns.filter((r) => !openReturns.includes(r)) as r (r.id)}
				{@render returnCard(r)}
			{/each}

			<section class="card p-5 sm:p-6">
				<h2 class="section-title mb-4">Timeline</h2>
				<OrderTimeline placedAt={o.createdAt} events={data.events} />
			</section>
		</div>

		<div class="space-y-6">
			{#if o.shippedAt}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Shipment</h2>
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
					</dl>
					<div class="mt-3 flex flex-wrap gap-2">
						{#each pick('track', 'tracking') as link (link.rel)}<ActionLink {link} />{/each}
					</div>
					<dl class="mt-4 space-y-1.5 border-t border-line pt-3">
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Delivery paid by</dt>
							<dd class="text-right">
								{deliveryPaidBy(o.shippingPaise) === 'customer'
									? `Customer, ${formatINR(o.shippingPaise)}`
									: 'Your store (free delivery)'}
							</dd>
						</div>
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Courier cost</dt>
							<dd class="num">
								{data.courierCostPaise == null ? 'Not entered' : formatINR(data.courierCostPaise)}
							</dd>
						</div>
						{#if data.courierCostPaise != null && o.shippingPaise}
							{@const over = data.courierCostPaise - o.shippingPaise}
							<div class="flex justify-between gap-3">
								<dt class="text-ink-mute">{over > 0 ? 'Your store covers' : 'Left over'}</dt>
								<dd class="num">{formatINR(Math.abs(over))}</dd>
							</div>
						{/if}
					</dl>
					<div class="mt-3 flex flex-wrap gap-2">
						{#each pick('delivery-cost') as link (link.rel)}
							<ActionLink {link} title="Courier cost, order #{o.number}" />
						{/each}
					</div>
				</section>
			{/if}

			<section class="card p-5 text-ui">
				<h2 class="section-title">Customer</h2>
				<p class="mt-2 text-ink">{a.name}</p>
				{#if o.email}<p class="text-ink-mute">{o.email}</p>{/if}
				<p class="text-ink-mute">+91 {a.phone}</p>
				{#if o.customerGstin}<p class="mt-1 font-mono text-[12px]">GSTIN {o.customerGstin}</p>{/if}
				<p class="mt-2 text-ink-soft">
					{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}<br />{stateName(a.stateCode)}
					{a.pincode}
				</p>
				<div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
					{#each pick('customer') as link (link.rel)}<ActionLink {link} />{/each}
					<span class="text-xs text-ink-mute">
						{o.customerUserId
							? 'Has an account'
							: manual
								? 'Entered by the store'
								: 'Guest checkout'}
					</span>
				</div>
			</section>
			<section class="card p-5 text-ui">
				<h2 class="section-title">Payment</h2>
				<dl class="mt-2 space-y-1.5">
					{#if manual}
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Paid by</dt>
							<dd>{paidBy}</dd>
						</div>
						{#if o.paymentReference}
							<div class="flex justify-between gap-3">
								<dt class="text-ink-mute">Reference</dt>
								<dd class="font-mono text-[11.5px] break-all">{o.paymentReference}</dd>
							</div>
						{/if}
					{:else}
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Razorpay order</dt>
							<dd class="font-mono text-[11.5px] break-all">{o.razorpayOrderId ?? '—'}</dd>
						</div>
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Payment</dt>
							<dd class="font-mono text-[11.5px] break-all">{o.razorpayPaymentId ?? '—'}</dd>
						</div>
					{/if}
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
			</section>

			{#if refundBlocked}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Refund</h2>
					<p class="mt-1 text-xs text-ink-mute">{refundBlocked}</p>
				</section>
			{:else if refundLink}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Refund</h2>
					<p class="mt-1 text-xs text-ink-mute">
						{manual
							? `Paid by ${paidBy}, outside SymphoKart: give the money back yourself, then record it here.`
							: 'Refunds go back through your Razorpay account to how the customer paid.'} Up to
						<span class="num">{formatINR(remaining)}</span> left.
					</p>
					<details class="mt-3" open={!!(form && 'message' in form)}>
						<summary class="cursor-pointer text-xs font-medium text-ink-mute hover:text-ink">
							{refundLink.label}
						</summary>
						<form method="POST" action={refundLink.href} use:enhance class="mt-3 space-y-3">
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

{#snippet returnCard(r: (typeof data.returns)[number])}
	<section
		id="return-{r.id}"
		class="card scroll-mt-20 overflow-hidden target:ring-2 target:ring-brand/40"
	>
		<div class="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 sm:px-6">
			<h2 class="section-title">{kind(r)} R-{r.number}</h2>
			<Badge tone={RETURN_STATUS[r.status]!.tone}>{RETURN_STATUS[r.status]!.label}</Badge>
		</div>
		<dl class="grid gap-x-6 gap-y-3 px-5 py-4 text-ui sm:grid-cols-2 sm:px-6">
			<div>
				<dt class="text-xs text-ink-mute">Items</dt>
				{#each r.items as l (l.orderItemId)}
					{@const i = itemOf(l.orderItemId)}
					<dd class="text-ink">
						{l.quantity} × {i?.name ?? 'Item'}{i?.variantLabel ? ` · ${i.variantLabel}` : ''}
					</dd>
				{/each}
			</div>
			<div>
				<dt class="text-xs text-ink-mute">Reason, {formatDate(r.createdAt)}</dt>
				<dd class="text-ink">{returnReasonLabel(r.reason)}</dd>
				{#if r.note}<dd class="whitespace-pre-line text-ink-soft">{r.note}</dd>{/if}
			</div>
			{#if r.merchantNote}
				<div class="sm:col-span-2">
					<dt class="text-xs text-ink-mute">Your note to the customer</dt>
					<dd class="whitespace-pre-line text-ink-soft">{r.merchantNote}</dd>
				</div>
			{/if}
			{#if r.replacementCourier}
				<div class="sm:col-span-2">
					<dt class="text-xs text-ink-mute">Replacement</dt>
					<dd class="text-ink">
						Shipped with {r.replacementCourier}{r.replacementAwb
							? `, AWB ${r.replacementAwb}`
							: ''}{r.courierCostPaise
							? `. The courier cost you ${formatINR(r.courierCostPaise)}`
							: ''}
					</dd>
				</div>
			{/if}
		</dl>
		{#if r.links.length}
			<div
				class="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3 sm:px-6"
			>
				{#each [...r.links].reverse() as link (link.rel)}
					<ActionLink
						{link}
						size="md"
						variant={link.tone === 'destructive' ? 'ghost' : undefined}
						title="{link.label}: R-{r.number}"
					/>
				{/each}
			</div>
		{/if}
	</section>
{/snippet}
