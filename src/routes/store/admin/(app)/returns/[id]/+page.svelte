<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import ShipmentFields from '$lib/components/merchant/ShipmentFields.svelte';
	import { RETURN_STATUS } from '$lib/commerce/order-status';
	import { returnReasonLabel } from '$lib/commerce/refund';
	import { formatDateTime, formatINR } from '$lib/format';
	import { paiseToInput } from '$lib/money';

	let { data, form } = $props();
	const r = $derived(data.ret);
	const o = $derived(data.order);
	const kindLabel = $derived(r.kind === 'exchange' ? 'Exchange' : 'Return');
	const open = $derived(r.status === 'approved' || r.status === 'received');
	const itemOf = (id: string) => data.items.find((i) => i.id === id);
	const shipErrors = $derived(form && 'shipErrors' in form ? form.shipErrors : {});
	const shipValues = $derived(
		form && 'shipValues' in form ? (form.shipValues as Record<string, string>) : {}
	);
	const confirmSubmit = (message: string) => (e: MouseEvent) => {
		if (!confirm(message)) e.preventDefault();
	};
</script>

<svelte:head><title>{kindLabel} R-{r.number} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<a href="/admin/returns" class="text-xs font-medium text-ink-mute hover:text-ink">
		← All returns
	</a>
	<PageHeader title="{kindLabel} R-{r.number}" description="Asked {formatDateTime(r.createdAt)}">
		{#snippet actions()}
			<div class="flex flex-wrap items-center gap-2">
				<Badge tone={RETURN_STATUS[r.status]!.tone}>{RETURN_STATUS[r.status]!.label}</Badge>
				<Button href="/admin/orders/{o.id}" variant="secondary" icon="receipt_long">
					Order #{o.number}
				</Button>
			</div>
		{/snippet}
	</PageHeader>

	<Notify on={form} message={form && 'done' in form ? form.done : null} />
	{#if form && 'message' in form}<Alert tone="danger">{form.message}</Alert>{/if}

	<div class="grid gap-6 lg:grid-cols-[1fr_20rem]">
		<div class="min-w-0 space-y-6">
			<section class="card overflow-hidden">
				<h2 class="section-title px-5 pt-5 sm:px-6">
					Items to {r.kind === 'exchange' ? 'exchange' : 'return'}
				</h2>
				<ul class="mt-3 divide-y divide-line border-t border-line text-ui">
					{#each r.items as l (l.orderItemId)}
						{@const i = itemOf(l.orderItemId)}
						<li class="flex justify-between gap-3 px-5 py-3 sm:px-6">
							<div>
								<p class="text-ink">{l.quantity} × {i?.name ?? 'Item'}</p>
								<p class="text-xs text-ink-mute">
									{i?.variantLabel ? `${i.variantLabel} · ` : ''}SKU {i?.sku}
								</p>
							</div>
							{#if i}
								<p class="text-ink-mute tabular-nums">{formatINR(i.unitPricePaise)} each</p>
							{/if}
						</li>
					{/each}
				</ul>
				<dl class="space-y-2 border-t border-line px-5 py-4 text-ui sm:px-6">
					<div>
						<dt class="text-xs text-ink-mute">Reason</dt>
						<dd class="text-ink">{returnReasonLabel(r.reason)}</dd>
					</div>
					{#if r.note}
						<div>
							<dt class="text-xs text-ink-mute">Customer’s note</dt>
							<dd class="whitespace-pre-line text-ink-soft">{r.note}</dd>
						</div>
					{/if}
					{#if r.merchantNote}
						<div>
							<dt class="text-xs text-ink-mute">Your note to the customer</dt>
							<dd class="whitespace-pre-line text-ink-soft">{r.merchantNote}</dd>
						</div>
					{/if}
				</dl>
			</section>

			{#if r.status === 'completed'}
				<Alert tone="success">
					{#if r.kind === 'exchange'}
						Replacement shipped with {r.replacementCourier}{r.replacementAwb
							? `, AWB ${r.replacementAwb}`
							: ''}.
					{:else}
						Refunded. See the refund and credit note on <a
							href="/admin/orders/{o.id}"
							class="font-medium underline"
						>
							order #{o.number}
						</a>.
					{/if}
				</Alert>
			{:else if r.status === 'rejected'}
				<Alert tone="info">You declined this request.</Alert>
			{/if}
		</div>

		<div class="space-y-6">
			<section class="card p-5 text-ui">
				<h2 class="section-title">Customer</h2>
				<p class="mt-2 text-ink">{o.customerName}</p>
				<p class="text-ink-mute">{o.email}</p>
				<p class="text-ink-mute">+91 {o.phone}</p>
				<p class="mt-2 text-xs text-ink-mute">Delivered {formatDateTime(o.deliveredAt)}</p>
			</section>

			{#if r.status === 'requested'}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Approve</h2>
					<form method="POST" action="?/approve" use:enhance class="mt-3 space-y-3">
						<TextareaField
							label="Instructions for the customer"
							name="merchantNote"
							rows={4}
							maxlength={1000}
							placeholder="e.g. Pack the item in its box. Our courier will pick it up in 2 days."
							hint="Emailed to the customer and shown on their order page."
						/>
						<Button type="submit" size="sm" icon="thumb_up" block>Approve request</Button>
					</form>
				</section>
			{/if}

			{#if r.status === 'approved'}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Parcel back?</h2>
					<p class="mt-1 text-xs text-ink-mute">Mark it received once the items reach you.</p>
					<form method="POST" action="?/received" use:enhance class="mt-3">
						<Button type="submit" variant="secondary" size="sm" icon="move_to_inbox" block>
							Mark received
						</Button>
					</form>
				</section>
			{/if}

			{#if open && r.kind === 'return' && !data.canRefund}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Refund</h2>
					<p class="mt-1 text-xs text-ink-mute">
						The store owner or a manager refunds the customer and completes the return.
					</p>
				</section>
			{:else if open && r.kind === 'return'}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Refund</h2>
					<p class="mt-1 text-xs text-ink-mute">
						Goes back through your Razorpay account to how the customer paid, and completes the
						return.
					</p>
					{#if form && 'refundError' in form}
						<div class="mt-3"><Alert tone="danger">{form.refundError}</Alert></div>
					{/if}
					<form method="POST" action="?/refund" use:enhance class="mt-3 space-y-3">
						<TextField
							label="Amount"
							name="amount"
							inputmode="decimal"
							value={paiseToInput(data.suggestedPaise || null)}
							hint="The value of the returned units. Up to {formatINR(
								o.totalPaise - o.refundedPaise
							)} left on the order."
							required
						>
							{#snippet prefix()}₹{/snippet}
						</TextField>
						<label class="flex items-start gap-2 text-xs text-ink-soft">
							<input
								type="checkbox"
								name="restock"
								checked={r.status === 'received'}
								class="mt-0.5 rounded border-line-2"
							/>
							Put the returned units back in stock
						</label>
						<Button
							type="submit"
							size="sm"
							icon="currency_rupee"
							block
							onclick={confirmSubmit('Refund the customer now? This cannot be undone.')}
						>
							Refund and complete
						</Button>
					</form>
				</section>
			{/if}

			{#if open && r.kind === 'exchange'}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Ship the replacement</h2>
					<p class="mt-1 text-xs text-ink-mute">
						If the replacement is a different size or colour, adjust stock in Inventory.
					</p>
					<form method="POST" action="?/replacement" use:enhance class="mt-3">
						<ShipmentFields values={shipValues} errors={shipErrors} />
						<Button type="submit" size="sm" icon="local_shipping" block class="mt-4">
							Mark replacement shipped
						</Button>
					</form>
				</section>
			{/if}

			{#if r.status === 'requested' || open}
				<section class="card p-5 text-ui">
					<h2 class="section-title">Decline</h2>
					<form method="POST" action="?/reject" use:enhance class="mt-3 space-y-3">
						<TextareaField
							label="Reason for the customer"
							name="merchantNote"
							rows={3}
							maxlength={1000}
							required
							error={form && 'rejectError' in form ? form.rejectError : null}
						/>
						<Button type="submit" variant="destructive" size="sm" block>Decline request</Button>
					</form>
				</section>
			{/if}
		</div>
	</div>
</div>
