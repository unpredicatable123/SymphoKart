<script lang="ts">
	import { formatINR } from '$lib/format';

	/** Subtotal, delivery, GST split and total: the same block on cart, checkout and order pages. */
	let {
		totals,
		gstRegistered,
		pricesIncludeGst,
		addressKnown = true,
		totalLabel = 'Total'
	}: {
		totals: {
			subtotalPaise: number;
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
	} = $props();

	const tax = $derived(totals.cgstPaise + totals.sgstPaise + totals.igstPaise);
</script>

<dl class="space-y-2 text-sm">
	<div class="flex justify-between gap-4">
		<dt class="text-ink-mute">Subtotal</dt>
		<dd class="text-ink tabular-nums">{formatINR(totals.subtotalPaise)}</dd>
	</div>
	<div class="flex justify-between gap-4">
		<dt class="text-ink-mute">Delivery</dt>
		<dd class="text-ink tabular-nums">
			{totals.shippingPaise ? formatINR(totals.shippingPaise) : 'Free'}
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
