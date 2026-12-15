<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import OrderTimeline from '$lib/components/OrderTimeline.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import { REFUND_STATUS, RETURN_STATUS } from '$lib/commerce/order-status';
	import { RETURN_REASONS, returnReasonLabel } from '$lib/commerce/refund';
	import { formatDate, formatDateTime, formatINR } from '$lib/format';
	import { stateName } from '$lib/tenant/gst';

	let { data, form } = $props();
	const o = $derived(data.order);
	const a = $derived(o.shippingAddress);
	const e = $derived(data.eligibility);
	// Keeps the email link's token on links and form posts from this page.
	const search = $derived(page.url.search);
	const token = $derived(page.url.searchParams.get('t'));
	const returnAction = $derived(token ? `?t=${encodeURIComponent(token)}&/return` : '?/return');
	const itemName = (id: string) => {
		const i = data.items.find((x) => x.id === id);
		return i ? `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''}` : 'Item';
	};

	let showReturnForm = $state(false);
	let submitting = $state(false);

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
		{#if o.status === 'paid' && o.fulfilment === 'shipped'}
			<span class="mx-auto grid size-12 place-items-center rounded-full bg-info-soft text-info">
				<Icon name="local_shipping" size={24} />
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink">
				Your order is on its way
			</h1>
			<p class="mt-2 text-sm text-ink-mute">
				Order #{o.number} shipped {formatDate(o.shippedAt)} with {o.courier}{#if o.awb}{' · AWB '}
					<span class="font-mono">{o.awb}</span>{/if}.
			</p>
		{:else if o.status === 'paid' && o.fulfilment === 'delivered'}
			<span
				class="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand-strong"
			>
				<Icon name="where_to_vote" size={24} />
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink">Delivered</h1>
			<p class="mt-2 text-sm text-ink-mute">
				Order #{o.number} was delivered {formatDate(o.deliveredAt)}.
			</p>
		{:else if o.status === 'paid'}
			<span
				class="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand-strong"
			>
				<Icon name="check" size={26} />
			</span>
			<h1 class="mt-4 text-2xl font-semibold tracking-[-0.025em] text-ink">
				Thank you, your order is confirmed
			</h1>
			<p class="mt-2 text-sm text-ink-mute">
				Order #{o.number} · paid {formatDateTime(o.paidAt)}.
				{o.fulfilment === 'packed'
					? 'It is packed and will ship soon.'
					: `A confirmation is on its way to ${o.email}.`}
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
			<p class="mt-2 text-sm text-ink-mute">
				{o.paidAt
					? `${formatINR(o.refundedPaise)} has been refunded to the way you paid.`
					: `No payment was taken for order #${o.number}.`}
			</p>
		{/if}
		{#if o.paidAt}
			<div class="mt-5 flex flex-wrap justify-center gap-2">
				{#if o.fulfilment === 'shipped' && o.trackingUrl}
					<Button href={o.trackingUrl} icon="open_in_new" target="_blank" rel="noopener noreferrer">
						Track parcel
					</Button>
				{/if}
				{#if o.invoiceNumber}
					<Button href={data.invoicePath} variant="secondary" icon="receipt_long">
						View invoice
					</Button>
				{/if}
				<Button href="/products" variant="ghost">Continue shopping</Button>
			</div>
		{/if}
	</div>

	{#if form && 'requested' in form}
		<div class="mt-6">
			<Alert tone="success">
				Your request has been sent to {data.store.name}. They will email you with next steps.
			</Alert>
		</div>
	{/if}

	<div class="mt-6 grid gap-6 sm:grid-cols-[1fr_16rem]">
		<div class="min-w-0 space-y-6">
			<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
				<h2 class="mb-3 font-semibold text-ink">Items</h2>
				<ul class="divide-y divide-line text-sm">
					{#each data.items as item (item.id)}
						<li class="flex justify-between gap-3 py-2.5">
							<div>
								<p class="text-ink">{item.quantity} × {item.name}</p>
								{#if item.variantLabel}<p class="text-xs text-ink-mute">{item.variantLabel}</p>{/if}
								{#if item.refundedQuantity}
									<p class="text-xs text-ink-mute">{item.refundedQuantity} refunded</p>
								{/if}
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
						totalLabel={o.paidAt ? 'Total paid' : 'Total'}
					/>
					{#if o.refundedPaise}
						<div class="mt-2 flex justify-between border-t border-line pt-2 text-sm">
							<span class="text-ink-mute">Refunded</span>
							<span class="text-ink tabular-nums">−{formatINR(o.refundedPaise)}</span>
						</div>
					{/if}
				</div>
			</section>

			{#if data.refunds.length}
				<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
					<h2 class="mb-1 font-semibold text-ink">Refunds</h2>
					<p class="mb-3 text-xs text-ink-mute">
						Refunds go back to the card, UPI or bank account you paid with, usually within 5 to 7
						working days.
					</p>
					<ul class="divide-y divide-line text-sm">
						{#each data.refunds as r (r.id)}
							<li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
								<span class="flex-1 text-ink tabular-nums">
									{formatINR(r.amountPaise)}
									<span class="text-xs text-ink-mute">· {formatDate(r.createdAt)}</span>
								</span>
								<Badge tone={REFUND_STATUS[r.status]!.tone}>{REFUND_STATUS[r.status]!.label}</Badge>
								{#if r.creditNoteNumber}
									<a
										href="/orders/{o.id}/credit-notes/{r.id}{search}"
										class="text-xs font-medium text-brand-strong hover:underline"
									>
										Credit note
									</a>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if data.returns.length}
				<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
					<h2 class="mb-3 font-semibold text-ink">Returns and exchanges</h2>
					<ul class="space-y-4 text-sm">
						{#each data.returns as r (r.id)}
							<li class="rounded-xl border border-line p-4">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<p class="font-medium text-ink">
										{r.kind === 'exchange' ? 'Exchange' : 'Return'} R-{r.number}
									</p>
									<Badge tone={RETURN_STATUS[r.status]!.tone}>
										{RETURN_STATUS[r.status]!.label}
									</Badge>
								</div>
								<p class="mt-1 text-xs text-ink-mute">
									{returnReasonLabel(r.reason)} · asked {formatDate(r.createdAt)}
								</p>
								<ul class="mt-2 text-xs text-ink-soft">
									{#each r.items as l (l.orderItemId)}<li>
											{l.quantity} × {itemName(l.orderItemId)}
										</li>{/each}
								</ul>
								{#if r.merchantNote}
									<p
										class="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-xs whitespace-pre-line text-ink-soft"
									>
										<span class="font-semibold text-ink">{data.store.name}:</span>
										{r.merchantNote}
									</p>
								{/if}
								{#if r.replacementCourier}
									<p class="mt-2 text-xs text-ink-soft">
										Replacement shipped with {r.replacementCourier}{#if r.replacementAwb}{' · AWB '}
											<span class="font-mono">{r.replacementAwb}</span>{/if}
										{#if r.replacementTrackingUrl}
											·
											<a
												href={r.replacementTrackingUrl}
												target="_blank"
												rel="noopener noreferrer"
												class="font-medium text-brand-strong hover:underline"
											>
												Track
											</a>
										{/if}
									</p>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if e.canRequest}
				<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
					<h2 class="font-semibold text-ink">Something not right?</h2>
					<p class="mt-1 text-sm text-ink-mute">
						You can ask for a return or an exchange until {formatDate(e.until)}.
					</p>
					{#if form && 'returnError' in form}
						<div class="mt-3"><Alert tone="danger">{form.returnError}</Alert></div>
					{/if}
					{#if !showReturnForm && !(form && 'returnError' in form)}
						<Button
							variant="secondary"
							icon="assignment_return"
							class="mt-4"
							onclick={() => (showReturnForm = true)}
						>
							Return or exchange items
						</Button>
					{:else}
						<form
							method="POST"
							action={returnAction}
							class="mt-4 space-y-4"
							use:enhance={() => {
								submitting = true;
								return async ({ update }) => {
									await update();
									submitting = false;
								};
							}}
						>
							<fieldset class="grid gap-2 sm:grid-cols-2">
								<legend class="mb-2 text-ui font-medium text-ink-soft">What would you like?</legend>
								<label
									class="flex cursor-pointer items-start gap-2 rounded-xl border border-line p-3 text-sm has-checked:border-brand has-checked:bg-brand-soft"
								>
									<input type="radio" name="kind" value="return" checked class="mt-0.5" />
									<span>
										<span class="font-medium text-ink">Return</span><br /><span
											class="text-xs text-ink-mute"
										>
											Send it back for a refund
										</span>
									</span>
								</label>
								<label
									class="flex cursor-pointer items-start gap-2 rounded-xl border border-line p-3 text-sm has-checked:border-brand has-checked:bg-brand-soft"
								>
									<input type="radio" name="kind" value="exchange" class="mt-0.5" />
									<span>
										<span class="font-medium text-ink">Exchange</span><br /><span
											class="text-xs text-ink-mute"
										>
											Get a replacement
										</span>
									</span>
								</label>
							</fieldset>
							<fieldset class="space-y-2">
								<legend class="mb-2 text-ui font-medium text-ink-soft">Items</legend>
								{#each data.items as item (item.id)}
									{@const max = e.returnable[item.id] ?? 0}
									{#if max > 0}
										<label class="flex items-center justify-between gap-3 text-sm">
											<span class="min-w-0 text-ink-soft">
												{item.name}{item.variantLabel ? ` · ${item.variantLabel}` : ''}
											</span>
											<select
												name="qty_{item.id}"
												class="h-9 w-20 rounded-lg border-line-2 bg-surface text-sm"
												aria-label="How many of {item.name}"
											>
												{#each Array.from({ length: max + 1 }, (_, n) => n) as n (n)}
													<option value={n} selected={data.items.length === 1 && n === max}>
														{n}
													</option>
												{/each}
											</select>
										</label>
									{/if}
								{/each}
							</fieldset>
							<SelectField
								label="Reason"
								name="reason"
								placeholder="Choose a reason"
								options={RETURN_REASONS.map((r) => ({ value: r.value, label: r.label }))}
								required
							/>
							<TextareaField
								label="Anything the store should know?"
								name="note"
								rows={3}
								maxlength={1000}
								hint="Optional, unless you chose “Something else”."
							/>
							<div class="flex flex-wrap gap-2">
								<Button type="submit" loading={submitting}>Send request</Button>
								<Button variant="ghost" onclick={() => (showReturnForm = false)}>Not now</Button>
							</div>
						</form>
					{/if}
				</section>
			{:else if o.fulfilment === 'delivered' && e.days > 0 && !e.hasOpen && e.until && e.until < new Date()}
				<p class="text-xs text-ink-mute">
					The return window for this order closed on {formatDate(e.until)}.
				</p>
			{/if}

			{#if data.events.length}
				<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
					<h2 class="mb-4 font-semibold text-ink">Order updates</h2>
					<OrderTimeline placedAt={o.createdAt} events={data.events} />
				</section>
			{/if}
		</div>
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
