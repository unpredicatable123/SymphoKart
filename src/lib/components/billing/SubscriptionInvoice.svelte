<script lang="ts">
	import { formatDate, formatINR } from '$lib/format';
	import { rupeesInWords } from '$lib/commerce/words';
	import { formatGstRate, stateName } from '$lib/tenant/gst';
	import type { InvoiceBuyer, InvoiceSeller } from '$lib/server/db/schema';

	/**
	 * SymphoKart's GST tax invoice to a merchant for their subscription
	 * (CGST Rules, rule 46): supplier and recipient with GSTINs, number and
	 * date, place of supply, SAC, taxable value, CGST + SGST or IGST, total
	 * in words. Paper is always light, on screen and in print.
	 */
	type Props = {
		invoice: {
			number: string;
			issuedAt: Date | string;
			seller: InvoiceSeller;
			buyer: InvoiceBuyer;
			placeOfSupply: string;
			sacCode: string;
			description: string;
			periodStart: Date | string;
			periodEnd: Date | string;
			gstRateBp: number;
			/** Taken off before the taxable value; 0 on invoices from before discounts. */
			discountPaise?: number;
			taxablePaise: number;
			cgstPaise: number;
			sgstPaise: number;
			igstPaise: number;
			totalPaise: number;
			paymentReference: string;
			upiTransactionId: string | null;
		};
	};
	let { invoice: inv }: Props = $props();

	const inter = $derived(inv.igstPaise > 0);
	const half = $derived(formatGstRate(inv.gstRateBp / 2));
	const place = $derived(
		inv.placeOfSupply ? `${stateName(inv.placeOfSupply)} (${inv.placeOfSupply})` : '—'
	);
</script>

<article
	class="mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 text-[13px] text-paper-ink shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
>
	<header class="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
		<div class="max-w-sm">
			<p class="text-lg font-semibold text-ink">{inv.seller.legalName}</p>
			{#if inv.seller.address}
				<p class="mt-1 whitespace-pre-line text-ink-soft">{inv.seller.address}</p>
			{/if}
			{#if inv.seller.stateCode}
				<p class="text-ink-soft">
					{stateName(inv.seller.stateCode)} · State code {inv.seller.stateCode}
				</p>
			{/if}
			{#if inv.seller.gstin}
				<p class="mt-1 font-mono text-[12px]">GSTIN: {inv.seller.gstin}</p>
			{/if}
		</div>
		<div class="text-right">
			<h1 class="text-xl font-semibold tracking-[-0.02em] text-ink uppercase">Tax invoice</h1>
			<dl class="mt-2 grid grid-cols-[auto_auto] justify-end gap-x-4 gap-y-0.5 text-left">
				<dt class="text-ink-mute">Invoice no.</dt>
				<dd class="font-mono text-[12px]">{inv.number}</dd>
				<dt class="text-ink-mute">Invoice date</dt>
				<dd>{formatDate(inv.issuedAt)}</dd>
				<dt class="text-ink-mute">Place of supply</dt>
				<dd>{place}</dd>
			</dl>
		</div>
	</header>

	<section class="grid gap-6 border-b border-line py-6 sm:grid-cols-2">
		<div>
			<p class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">Bill to</p>
			<p class="mt-1 font-medium text-ink">{inv.buyer.name}</p>
			{#if inv.buyer.name !== inv.buyer.storeName}
				<p class="text-ink-mute">Store: {inv.buyer.storeName}</p>
			{/if}
			{#if inv.buyer.address}
				<p class="whitespace-pre-line text-ink-soft">{inv.buyer.address}</p>
			{/if}
			{#if inv.buyer.stateCode}
				<p class="text-ink-soft">
					{stateName(inv.buyer.stateCode)} · State code {inv.buyer.stateCode}
				</p>
			{/if}
			<p class="text-ink-mute">
				{[inv.buyer.contactName, inv.buyer.email].filter(Boolean).join(' · ')}
			</p>
			{#if inv.buyer.gstin}
				<p class="mt-1 font-mono text-[12px]">GSTIN: {inv.buyer.gstin}</p>
			{:else}
				<p class="mt-1 text-[12px] text-ink-mute">GSTIN: not registered (B2C)</p>
			{/if}
		</div>
		<div>
			<p class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">Payment</p>
			<p class="mt-1 text-ink-soft">Paid in full by UPI on {formatDate(inv.issuedAt)}</p>
			{#if inv.upiTransactionId}
				<p class="font-mono text-[12px] text-ink-soft">UTR {inv.upiTransactionId}</p>
			{/if}
			<p class="font-mono text-[12px] text-ink-mute">Ref {inv.paymentReference}</p>
		</div>
	</section>

	<div class="overflow-x-auto py-6">
		<table class="w-full min-w-[600px] border-collapse">
			<thead>
				<tr
					class="border-b border-line-2 text-left text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
				>
					<th class="py-2 pr-2">#</th>
					<th class="py-2 pr-2">Description</th>
					<th class="py-2 pr-2">SAC</th>
					<th class="py-2 pr-2 text-right">Taxable value</th>
					{#if inter}
						<th class="py-2 pr-2 text-right">IGST</th>
					{:else}
						<th class="py-2 pr-2 text-right">CGST</th>
						<th class="py-2 pr-2 text-right">SGST</th>
					{/if}
					<th class="py-2 text-right">Amount</th>
				</tr>
			</thead>
			<tbody>
				<tr class="border-b border-line align-top">
					<td class="py-2.5 pr-2 text-ink-mute tabular-nums">1</td>
					<td class="py-2.5 pr-2">
						<p class="text-ink">{inv.description}</p>
						<p class="text-[11.5px] text-ink-mute">
							{formatDate(inv.periodStart)} – {formatDate(inv.periodEnd)}
						</p>
						{#if inv.discountPaise}
							<p class="text-[11.5px] text-ink-mute tabular-nums">
								Price {formatINR(inv.taxablePaise + inv.discountPaise)}, less discount
								{formatINR(inv.discountPaise)}
							</p>
						{/if}
					</td>
					<td class="py-2.5 pr-2 font-mono text-[11.5px]">{inv.sacCode}</td>
					<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(inv.taxablePaise)}</td>
					{#if inter}
						<td class="py-2.5 pr-2 text-right tabular-nums">
							{formatINR(inv.igstPaise)}<br /><span class="text-[11px] text-ink-mute">
								{formatGstRate(inv.gstRateBp)}
							</span>
						</td>
					{:else}
						<td class="py-2.5 pr-2 text-right tabular-nums">
							{formatINR(inv.cgstPaise)}<br /><span class="text-[11px] text-ink-mute">{half}</span>
						</td>
						<td class="py-2.5 pr-2 text-right tabular-nums">
							{formatINR(inv.sgstPaise)}<br /><span class="text-[11px] text-ink-mute">{half}</span>
						</td>
					{/if}
					<td class="py-2.5 text-right font-medium tabular-nums">{formatINR(inv.totalPaise)}</td>
				</tr>
			</tbody>
		</table>
	</div>

	<section class="flex flex-wrap items-end justify-between gap-6">
		<p class="max-w-sm text-ink-soft">
			<span class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">
				Amount in words
			</span><br />
			{rupeesInWords(inv.totalPaise)}
		</p>
		<dl class="w-full max-w-xs space-y-1">
			{#if inv.discountPaise}
				<div class="flex justify-between">
					<dt class="text-ink-mute">Price</dt>
					<dd class="tabular-nums">{formatINR(inv.taxablePaise + inv.discountPaise)}</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-ink-mute">Discount</dt>
					<dd class="tabular-nums">− {formatINR(inv.discountPaise)}</dd>
				</div>
			{/if}
			<div class="flex justify-between">
				<dt class="text-ink-mute">Taxable value</dt>
				<dd class="tabular-nums">{formatINR(inv.taxablePaise)}</dd>
			</div>
			{#if inter}
				<div class="flex justify-between">
					<dt class="text-ink-mute">IGST @ {formatGstRate(inv.gstRateBp)}</dt>
					<dd class="tabular-nums">{formatINR(inv.igstPaise)}</dd>
				</div>
			{:else}
				<div class="flex justify-between">
					<dt class="text-ink-mute">CGST @ {half}</dt>
					<dd class="tabular-nums">{formatINR(inv.cgstPaise)}</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-ink-mute">SGST @ {half}</dt>
					<dd class="tabular-nums">{formatINR(inv.sgstPaise)}</dd>
				</div>
			{/if}
			<div
				class="flex justify-between border-t border-line-2 pt-2 text-base font-semibold text-ink"
			>
				<dt>Total</dt>
				<dd class="tabular-nums">{formatINR(inv.totalPaise)}</dd>
			</div>
		</dl>
	</section>

	<footer class="mt-8 border-t border-line pt-4 text-[11.5px] text-ink-mute">
		Tax is not payable on reverse charge basis. This is a computer-generated invoice and needs no
		signature.
	</footer>
</article>
