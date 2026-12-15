<script lang="ts">
	import { formatINR } from '$lib/format';

	/** Subtotal, discount, delivery, GST split and total: the same block on cart, checkout and order pages. */
	let {
		totals,
		gstRegistered,
		pricesIncludeGst,
		addressKnown = true,
		totalLabel = 'Total',
		discountLabel = null
	}: {
		totals: {
			subtotalPaise: number;
			discountPaise?: number;
			shippingWaivedPaise?: number;
			shippingPaise: number;
			cgstPaise: number;
			sgstPaise: number;
			igstPaise: number;
			totalPaise: number;
		};
		gstRegistered: boolean;
		pricesIncludeGst: boolean;
		/** Before an address is chosen the CGST/SGST vs IGST split is not known yet. */
		addressKnown?: boolean;
		totalLabel?: string;
		/** The offer's name, shown with the discount. */
		discountLabel?: string | null;
	} = $props();

	const tax = $derived(totals.cgstPaise + totals.sgstPaise + totals.igstPaise);
</script>

<dl class="space-y-2 text-sm">
	<div class="flex justify-between gap-4">
		<dt class="text-ink-mute">Subtotal</dt>
		<dd class="text-ink tabular-nums">{formatINR(totals.subtotalPaise)}</dd>
	</div>
	{#if totals.discountPaise}
		<div class="flex justify-between gap-4">
			<dt class="text-ink-mute">Discount{discountLabel ? ` (${discountLabel})` : ''}</dt>
			<dd class="font-medium text-brand-strong tabular-nums">
				−{formatINR(totals.discountPaise)}
			</dd>
		</div>
	{/if}
	<div class="flex justify-between gap-4">
		<dt class="text-ink-mute">Delivery</dt>
		<dd class="text-ink tabular-nums">
			{#if totals.shippingWaivedPaise}<s class="mr-1 text-ink-mute">
					{formatINR(totals.shippingWaivedPaise)}
				</s>{/if}{totals.shippingPaise ? formatINR(totals.shippingPaise) : 'Free'}
		</dd>
	</div>
	{#if gstRegistered && tax > 0}
		{#if !addressKnown}
			<div class="flex justify-between gap-4">
				<dt class="text-ink-mute">GST {pricesIncludeGst ? '(included)' : ''}</dt>
				<dd class="text-ink tabular-nums">{formatINR(tax)}</dd>
			</div>
		{:else if totals.igstPaise}
			<div class="flex justify-between gap-4">
				<dt class="text-ink-mute">IGST {pricesIncludeGst ? '(included)' : ''}</dt>
				<dd class="text-ink tabular-nums">{formatINR(totals.igstPaise)}</dd>
			</div>
		{:else}
			<div class="flex justify-between gap-4">
				<dt class="text-ink-mute">CGST {pricesIncludeGst ? '(included)' : ''}</dt>
				<dd class="text-ink tabular-nums">{formatINR(totals.cgstPaise)}</dd>
			</div>
			<div class="flex justify-between gap-4">
				<dt class="text-ink-mute">SGST {pricesIncludeGst ? '(included)' : ''}</dt>
				<dd class="text-ink tabular-nums">{formatINR(totals.sgstPaise)}</dd>
			</div>
		{/if}
	{/if}
	<div class="flex justify-between gap-4 border-t border-line pt-3 text-base font-semibold">
		<dt class="text-ink">{totalLabel}</dt>
		<dd class="text-ink tabular-nums">{formatINR(totals.totalPaise)}</dd>
	</div>
</dl>
