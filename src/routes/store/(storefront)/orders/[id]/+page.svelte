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
	import Stars from '$lib/components/storefront/Stars.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { REVIEW_LIMITS } from '$lib/commerce/review';
	import { REFUND_STATUS, RETURN_STATUS } from '$lib/commerce/order-status';
	import { RETURN_REASONS, returnReasonLabel } from '$lib/commerce/refund';
	import { formatDate, formatDateTime, formatINR, formatRupees } from '$lib/format';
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

	const reviewAction = $derived(token ? `?t=${encodeURIComponent(token)}&/review` : '?/review');
	/** The product whose review form is open, and the stars chosen in it. */
	// svelte-ignore state_referenced_locally
	let reviewing = $state<string | null>(
		form && 'reviewError' in form ? (form.reviewFor ?? null) : null
	);
	let stars = $state(0);
	let hoverStars = $state(0);
	let savingReview = $state(false);
	function openReview(productId: string) {
		reviewing = productId;
		stars = data.reviewables.find((r) => r.productId === productId)?.review?.rating ?? 0;
		hoverStars = 0;
	}
	const STAR_WORDS = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent'];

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

	{#if data.referral && o.status === 'paid'}
		<a
			href="/account/refer"
			class="group mt-6 flex items-center gap-4 rounded-2xl bg-brand-soft p-4 text-brand-ink sm:px-5"
		>
			<Icon name="redeem" size={24} class="shrink-0" />
			<span class="min-w-0 flex-1 text-sm">
				<span class="block font-semibold">
					Give {formatRupees(data.referral.friendPaise)}, get {formatRupees(
						data.referral.rewardPaise
					)}
				</span>
				Invite a friend to {data.store.name} and earn a coupon when their order arrives.
			</span>
			<Icon
				name="arrow_forward"
				size={20}
				class="shrink-0 transition-transform duration-300 group-hover:translate-x-1"
			/>
		</a>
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
							<p class="text-ink tabular-nums">
								{formatINR(item.totalPaise + item.discountPaise)}
							</p>
						</li>
					{/each}
				</ul>
				<div class="mt-3 border-t border-line pt-3">
					<OrderTotals
						totals={o}
						gstRegistered={o.gstRegistered}
						pricesIncludeGst={o.pricesIncludeGst}
						totalLabel={o.paidAt ? 'Total paid' : 'Total'}
						discountLabel={o.offerCode ?? o.offerLabel}
					/>
					{#if o.refundedPaise}
						<div class="mt-2 flex justify-between border-t border-line pt-2 text-sm">
							<span class="text-ink-mute">Refunded</span>
							<span class="text-ink tabular-nums">−{formatINR(o.refundedPaise)}</span>
						</div>
					{/if}
				</div>
			</section>

			{#if data.reviewables.length}
				<section id="reviews" class="rounded-2xl border border-line bg-surface p-5 shadow-sm">
					<h2 class="font-semibold text-ink">Review your items</h2>
					<p class="mt-1 text-sm text-ink-mute">
						Your review helps other shoppers. It shows on the product page with a Verified buyer
						badge.
					</p>
					<ul class="mt-4 divide-y divide-line">
						{#each data.reviewables as r (r.productId)}
							<li class="py-3">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div class="min-w-0">
										<a
											href="/products/{r.slug}"
											class="text-sm font-medium text-ink hover:underline"
										>
											{r.name}
										</a>
										{#if r.review}
											<div class="mt-0.5 flex items-center gap-2">
												<Stars rating={r.review.rating} size={14} />
												{#if r.review.hidden}
													<span class="text-xs text-ink-mute">Hidden by the store</span>
												{/if}
											</div>
										{/if}
									</div>
									{#if reviewing !== r.productId}
										<Button
											size="sm"
											variant={r.review ? 'ghost' : 'secondary'}
											icon={r.review ? 'edit' : 'star'}
											onclick={() => openReview(r.productId)}
										>
											{r.review ? 'Edit review' : 'Write a review'}
										</Button>
									{/if}
								</div>
								{#if form && 'reviewSaved' in form && form.reviewFor === r.productId && reviewing !== r.productId}
									<p class="mt-2 text-xs font-medium text-brand-strong">
										{form.reviewSaved === 'created'
											? 'Thank you, your review is live.'
											: 'Your review is updated.'}
									</p>
								{/if}
								{#if r.review?.reply && reviewing !== r.productId}
									<p
										class="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-xs whitespace-pre-line text-ink-soft"
									>
										<span class="font-semibold text-ink">{data.store.name}:</span>
										{r.review.reply}
									</p>
								{/if}
								{#if reviewing === r.productId}
									<form
										method="POST"
										action={reviewAction}
										class="mt-3 space-y-4"
										use:enhance={() => {
											savingReview = true;
											return async ({ result, update }) => {
												await update({ reset: false });
												savingReview = false;
												if (result.type === 'success') reviewing = null;
											};
										}}
									>
										<input type="hidden" name="productId" value={r.productId} />
										{#if form && 'reviewError' in form && form.reviewFor === r.productId}
											<Alert tone="danger">{form.reviewError}</Alert>
										{/if}
										<fieldset>
											<legend class="mb-1.5 text-ui font-medium text-ink-soft">Your rating</legend>
											<div class="flex items-center gap-3">
												<!-- svelte-ignore a11y_no_static_element_interactions -->
												<div class="flex" onmouseleave={() => (hoverStars = 0)}>
													{#each [1, 2, 3, 4, 5] as n (n)}
														<label
															class="cursor-pointer p-0.5 text-warning"
															onmouseenter={() => (hoverStars = n)}
														>
															<input
																type="radio"
																name="rating"
																value={n}
																class="peer sr-only"
																checked={stars === n}
																onchange={() => (stars = n)}
															/>
															<span
																class="block rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-brand"
															>
																<Icon
																	name="star"
																	size={28}
																	filled={(hoverStars || stars) >= n}
																	class={(hoverStars || stars) >= n ? '' : 'text-line-2'}
																/>
															</span>
															<span class="sr-only">{n} star{n === 1 ? '' : 's'}</span>
														</label>
													{/each}
												</div>
												<span class="text-sm text-ink-mute">{STAR_WORDS[hoverStars || stars]}</span>
											</div>
										</fieldset>
										<TextField
											label="Headline (optional)"
											name="title"
											maxlength={REVIEW_LIMITS.title}
											placeholder="Sum it up in a few words"
											value={r.review?.title ?? ''}
										/>
										<TextareaField
											label="Your review (optional)"
											name="body"
											rows={4}
											maxlength={REVIEW_LIMITS.body}
											placeholder="What did you like or not like? How did you use it?"
											value={r.review?.body ?? ''}
										/>
										<div class="flex flex-wrap gap-2">
											<Button type="submit" loading={savingReview} disabled={!stars}>
												{r.review ? 'Update review' : 'Post review'}
											</Button>
											<Button variant="ghost" onclick={() => (reviewing = null)}>Cancel</Button>
										</div>
									</form>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/if}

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
