<script lang="ts">
	import { formatDate, formatINR } from '$lib/format';
	import { refundTax } from '$lib/commerce/refund';
	import { rupeesInWords } from '$lib/commerce/words';
	import { stateName } from '$lib/tenant/gst';
	import type { OrderAddress, OrderSeller, RefundLine } from '$lib/server/db/schema-store';

	/**
	 * A GST credit note (CGST Rules, rule 53) for a refund: supplier and
	 * recipient, credit note number and date, the original invoice, place of
	 * supply, and the taxable value and tax reversed. The tax is in the same
	 * proportion as the invoice. Printed from the browser (paper is light).
	 */
	type Props = {
		order: {
			number: number;
			invoiceNumber: string | null;
			paidAt: Date | string | null;
			email: string;
			seller: OrderSeller;
			shippingAddress: OrderAddress;
			customerGstin: string | null;
			placeOfSupply: string;
			totalPaise: number;
			cgstPaise: number;
			sgstPaise: number;
			igstPaise: number;
			source?: string;
		};
		refund: {
			creditNoteNumber: string | null;
			amountPaise: number;
			reason: string;
			items: RefundLine[];
			status: string;
			cancelsOrder: boolean;
			createdAt: Date | string;
		};
		items: { id: string; name: string; variantLabel: string; hsnSac: string }[];
	};
	let { order, refund, items }: Props = $props();

	const tax = $derived(refundTax(order, refund.amountPaise));
	const inter = $derived(tax.igstPaise > 0 || order.placeOfSupply !== order.seller.stateCode);
	const lines = $derived(
		refund.items
			.map((l) => ({ ...l, item: items.find((i) => i.id === l.orderItemId) }))
			.filter((l) => l.item)
	);
	const a = $derived(order.shippingAddress);
	const description = $derived(
		refund.cancelsOrder
			? 'Order cancelled: full refund'
			: refund.reason || (lines.length ? 'Goods returned' : 'Refund')
	);
</script>

<article
	class="mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 text-[13px] text-paper-ink shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
>
	{#if refund.status === 'failed'}
		<p
			class="mb-6 rounded-lg bg-danger-faint px-3 py-2 text-center font-semibold text-danger-strong"
		>
			This refund failed at Razorpay. The credit note is void.
		</p>
	{/if}
	<header class="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
		<div class="max-w-sm">
			<p class="text-lg font-semibold text-ink">{order.seller.legalName}</p>
			{#if order.seller.storeName !== order.seller.legalName}
				<p class="text-ink-mute">Trading as {order.seller.storeName}</p>
			{/if}
			<p class="mt-1 text-ink-soft">{order.seller.address}</p>
			{#if order.seller.gstin}
				<p class="mt-1 font-mono text-[12px]">GSTIN: {order.seller.gstin}</p>
			{/if}
		</div>
		<div class="text-right">
			<h1 class="text-xl font-semibold tracking-[-0.02em] text-ink uppercase">Credit note</h1>
			<dl class="mt-2 grid grid-cols-[auto_auto] justify-end gap-x-4 gap-y-0.5 text-left">
				<dt class="text-ink-mute">Credit note no.</dt>
				<dd class="font-mono text-[12px]">{refund.creditNoteNumber}</dd>
				<dt class="text-ink-mute">Date</dt>
				<dd>{formatDate(refund.createdAt)}</dd>
				<dt class="text-ink-mute">Against invoice</dt>
				<dd class="font-mono text-[12px]">{order.invoiceNumber}</dd>
				<dt class="text-ink-mute">Invoice date</dt>
				<dd>{formatDate(order.paidAt)}</dd>
				<dt class="text-ink-mute">Place of supply</dt>
				<dd>{stateName(order.placeOfSupply)} ({order.placeOfSupply})</dd>
			</dl>
		</div>
	</header>

	<section class="border-b border-line py-6">
		<p class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">Recipient</p>
		<p class="mt-1 font-medium text-ink">{a.name}</p>
		<p class="text-ink-soft">
			{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}<br />
			{stateName(a.stateCode)}
			{a.pincode}
		</p>
		<p class="text-ink-mute">{order.email}</p>
		{#if order.customerGstin}
			<p class="mt-1 font-mono text-[12px]">GSTIN: {order.customerGstin}</p>
		{/if}
	</section>

	<div class="overflow-x-auto py-6">
		<table class="w-full min-w-[560px] border-collapse">
			<thead>
				<tr
					class="border-b border-line-2 text-left text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
				>
					<th class="py-2 pr-2">Description</th>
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
					<td class="py-2.5 pr-2">
						<p class="text-ink">{description}</p>
						{#each lines as l (l.orderItemId)}
							<p class="text-[11.5px] text-ink-mute">
								{l.quantity} × {l.item!.name}{l.item!.variantLabel
									? ` (${l.item!.variantLabel})`
									: ''} · HSN/SAC {l.item!.hsnSac}
							</p>
						{/each}
					</td>
					<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(tax.taxablePaise)}</td>
					{#if inter}
						<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(tax.igstPaise)}</td>
					{:else}
						<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(tax.cgstPaise)}</td>
						<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(tax.sgstPaise)}</td>
					{/if}
					<td class="py-2.5 text-right font-medium tabular-nums">
						{formatINR(refund.amountPaise)}
					</td>
				</tr>
			</tbody>
		</table>
	</div>

	<section class="flex flex-wrap items-end justify-between gap-6">
		<p class="max-w-sm text-ink-soft">
			<span class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">
				Amount in words
			</span><br />
			{rupeesInWords(refund.amountPaise)}
		</p>
		<dl class="w-full max-w-xs space-y-1">
			<div class="flex justify-between">
				<dt class="text-ink-mute">Taxable value</dt>
				<dd class="tabular-nums">{formatINR(tax.taxablePaise)}</dd>
			</div>
			{#if inter}
				<div class="flex justify-between">
					<dt class="text-ink-mute">IGST</dt>
					<dd class="tabular-nums">{formatINR(tax.igstPaise)}</dd>
				</div>
			{:else}
				<div class="flex justify-between">
					<dt class="text-ink-mute">CGST</dt>
					<dd class="tabular-nums">{formatINR(tax.cgstPaise)}</dd>
				</div>
				<div class="flex justify-between">
					<dt class="text-ink-mute">SGST</dt>
					<dd class="tabular-nums">{formatINR(tax.sgstPaise)}</dd>
				</div>
			{/if}
			<div
				class="flex justify-between border-t border-line-2 pt-2 text-base font-semibold text-ink"
			>
				<dt>Total credited</dt>
				<dd class="tabular-nums">{formatINR(refund.amountPaise)}</dd>
			</div>
		</dl>
	</section>

	<footer class="mt-8 border-t border-line pt-4 text-[11.5px] text-ink-mute">
		Issued for order #{order.number}. {order.source === 'manual'
			? 'Refunded by the store.'
			: 'Refunded through Razorpay to the original payment method.'} This is a computer-generated credit
		note and needs no signature.
	</footer>
</article>
