<script lang="ts">
	import { formatDate, formatINR } from '$lib/format';
	import { splitGst, splitTax } from '$lib/commerce/tax';
	import { rupeesInWords } from '$lib/commerce/words';
	import { PAYMENT_METHODS, isPaymentMethod } from '$lib/commerce/manual-order';
	import { formatGstRate, stateName, taxCodeKind } from '$lib/tenant/gst';
	import type { OrderAddress, OrderSeller } from '$lib/server/db/schema-store';

	/**
	 * A GST tax invoice (CGST Rules, rule 46): supplier and recipient,
	 * invoice number and date, place of supply, HSN/SAC, taxable value, and
	 * the rate and amount of CGST + SGST or IGST per line. A seller who is
	 * not registered for GST gets a plain invoice with no tax columns.
	 * Printed from the browser (paper is always light).
	 */
	type Props = {
		order: {
			number: number;
			invoiceNumber: string | null;
			paidAt: Date | string | null;
			createdAt: Date | string;
			email: string;
			seller: OrderSeller;
			shippingAddress: OrderAddress;
			customerGstin: string | null;
			placeOfSupply: string;
			gstRegistered: boolean;
			pricesIncludeGst: boolean;
			discountPaise: number;
			offerCode: string | null;
			offerLabel: string | null;
			shippingPaise: number;
			taxablePaise: number;
			cgstPaise: number;
			sgstPaise: number;
			igstPaise: number;
			totalPaise: number;
			/** manual: entered by the store, paid outside SymphoKart. */
			source?: string;
			paymentMethod?: string | null;
		};
		items: {
			id: string;
			name: string;
			variantLabel: string;
			sku: string;
			hsnSac: string;
			gstRateBp: number;
			quantity: number;
			unitPricePaise: number;
			totalPaise: number;
			discountPaise: number;
			taxablePaise: number;
			taxPaise: number;
		}[];
	};
	let { order, items }: Props = $props();

	const gst = $derived(order.gstRegistered);
	const inter = $derived(
		order.igstPaise > 0 || (gst && order.placeOfSupply !== order.seller.stateCode)
	);
	const discounted = $derived(items.some((i) => i.discountPaise > 0));
	const rows = $derived(
		items.map((i) => {
			// The line's value before the discount: on a GST invoice, before tax.
			const value = gst
				? splitTax(i.unitPricePaise * i.quantity, i.gstRateBp, order.pricesIncludeGst).taxablePaise
				: i.unitPricePaise * i.quantity;
			const off = gst ? value - i.taxablePaise : i.discountPaise;
			return { ...i, ...splitGst(i.taxPaise, inter), value, off };
		})
	);

	// Delivery is taxed with the goods; its tax is whatever the items do not account for.
	const shippingTax = $derived(
		order.cgstPaise + order.sgstPaise + order.igstPaise - items.reduce((s, i) => s + i.taxPaise, 0)
	);
	const shippingRate = $derived(gst ? Math.max(0, ...items.map((i) => i.gstRateBp)) : 0);
	const shipping = $derived({
		taxablePaise: order.shippingPaise - shippingTax,
		...splitGst(shippingTax, inter)
	});

	const a = $derived(order.shippingAddress);
	const half = (bp: number) => formatGstRate(bp / 2);
</script>

<article
	class="mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 text-[13px] text-paper-ink shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
>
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
			{#if order.seller.phone || order.seller.email}
				<p class="text-ink-mute">
					{[order.seller.phone ? `+91 ${order.seller.phone}` : '', order.seller.email ?? '']
						.filter(Boolean)
						.join(' · ')}
				</p>
			{/if}
		</div>
		<div class="text-right">
			<h1 class="text-xl font-semibold tracking-[-0.02em] text-ink uppercase">
				{gst ? 'Tax invoice' : 'Invoice'}
			</h1>
			<dl class="mt-2 grid grid-cols-[auto_auto] justify-end gap-x-4 gap-y-0.5 text-left">
				<dt class="text-ink-mute">Invoice no.</dt>
				<dd class="font-mono text-[12px]">{order.invoiceNumber ?? 'Not issued: unpaid'}</dd>
				<dt class="text-ink-mute">Invoice date</dt>
				<dd>{formatDate(order.paidAt ?? order.createdAt)}</dd>
				<dt class="text-ink-mute">Order</dt>
				<dd>#{order.number}</dd>
				{#if gst}
					<dt class="text-ink-mute">Place of supply</dt>
					<dd>{stateName(order.placeOfSupply)} ({order.placeOfSupply})</dd>
				{/if}
			</dl>
		</div>
	</header>

	<section class="grid gap-6 border-b border-line py-6 sm:grid-cols-2">
		<div>
			<p class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">
				Bill to / ship to
			</p>
			<p class="mt-1 font-medium text-ink">{a.name}</p>
			<p class="text-ink-soft">
				{[a.line1, a.line2, a.city].filter(Boolean).join(', ')}<br />
				{stateName(a.stateCode)}
				{a.pincode}
			</p>
			<p class="text-ink-mute">+91 {a.phone}{order.email ? ` · ${order.email}` : ''}</p>
			{#if order.customerGstin}
				<p class="mt-1 font-mono text-[12px]">GSTIN: {order.customerGstin}</p>
			{/if}
		</div>
	</section>

	<div class="overflow-x-auto py-6">
		<table class="w-full min-w-[640px] border-collapse">
			<thead>
				<tr
					class="border-b border-line-2 text-left text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
				>
					<th class="py-2 pr-2">#</th>
					<th class="py-2 pr-2">Item</th>
					{#if gst}<th class="py-2 pr-2">HSN/SAC</th>{/if}
					<th class="py-2 pr-2 text-right">Qty</th>
					{#if !gst}<th class="py-2 pr-2 text-right">Rate</th>{/if}
					{#if discounted}
						<th class="py-2 pr-2 text-right">Value</th>
						<th class="py-2 pr-2 text-right">Discount</th>
					{/if}
					{#if gst}<th class="py-2 pr-2 text-right">Taxable value</th>{/if}
					{#if gst}
						{#if inter}
							<th class="py-2 pr-2 text-right">IGST</th>
						{:else}
							<th class="py-2 pr-2 text-right">CGST</th>
							<th class="py-2 pr-2 text-right">SGST</th>
						{/if}
					{/if}
					<th class="py-2 text-right">Amount</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as r, n (r.id)}
					<tr class="border-b border-line align-top">
						<td class="py-2.5 pr-2 text-ink-mute tabular-nums">{n + 1}</td>
						<td class="py-2.5 pr-2">
							<p class="text-ink">{r.name}</p>
							<p class="text-[11.5px] text-ink-mute">
								{r.variantLabel ? `${r.variantLabel} · ` : ''}SKU {r.sku}
							</p>
						</td>
						{#if gst}
							<td class="py-2.5 pr-2 font-mono text-[11.5px]">
								{r.hsnSac} <span class="text-ink-mute">{taxCodeKind(r.hsnSac)}</span>
							</td>
						{/if}
						<td class="py-2.5 pr-2 text-right tabular-nums">{r.quantity}</td>
						{#if !gst}
							<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(r.unitPricePaise)}</td>
						{/if}
						{#if discounted}
							<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(r.value)}</td>
							<td class="py-2.5 pr-2 text-right tabular-nums">
								{r.off ? `−${formatINR(r.off)}` : '—'}
							</td>
						{/if}
						{#if gst}
							<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(r.taxablePaise)}</td>
						{/if}
						{#if gst}
							{#if inter}
								<td class="py-2.5 pr-2 text-right tabular-nums">
									{formatINR(r.igstPaise)}<br /><span class="text-[11px] text-ink-mute">
										{formatGstRate(r.gstRateBp)}
									</span>
								</td>
							{:else}
								<td class="py-2.5 pr-2 text-right tabular-nums">
									{formatINR(r.cgstPaise)}<br /><span class="text-[11px] text-ink-mute">
										{half(r.gstRateBp)}
									</span>
								</td>
								<td class="py-2.5 pr-2 text-right tabular-nums">
									{formatINR(r.sgstPaise)}<br /><span class="text-[11px] text-ink-mute">
										{half(r.gstRateBp)}
									</span>
								</td>
							{/if}
						{/if}
						<td class="py-2.5 text-right font-medium tabular-nums">{formatINR(r.totalPaise)}</td>
					</tr>
				{/each}
				{#if order.shippingPaise > 0}
					<tr class="border-b border-line align-top">
						<td class="py-2.5 pr-2"></td>
						<td class="py-2.5 pr-2 text-ink">Delivery charges</td>
						{#if gst}<td class="py-2.5 pr-2 font-mono text-[11.5px]">
								996812 <span class="text-ink-mute">SAC</span>
							</td>{/if}
						<td class="py-2.5 pr-2"></td>
						{#if !gst}
							<td class="py-2.5 pr-2 text-right tabular-nums">{formatINR(order.shippingPaise)}</td>
						{/if}
						{#if discounted}<td class="py-2.5 pr-2"></td><td class="py-2.5 pr-2"></td>{/if}
						{#if gst}
							<td class="py-2.5 pr-2 text-right tabular-nums">
								{formatINR(shipping.taxablePaise)}
							</td>
						{/if}
						{#if gst}
							{#if inter}
								<td class="py-2.5 pr-2 text-right tabular-nums">
									{formatINR(shipping.igstPaise)}<br /><span class="text-[11px] text-ink-mute">
										{formatGstRate(shippingRate)}
									</span>
								</td>
							{:else}
								<td class="py-2.5 pr-2 text-right tabular-nums">
									{formatINR(shipping.cgstPaise)}<br /><span class="text-[11px] text-ink-mute">
										{half(shippingRate)}
									</span>
								</td>
								<td class="py-2.5 pr-2 text-right tabular-nums">
									{formatINR(shipping.sgstPaise)}<br /><span class="text-[11px] text-ink-mute">
										{half(shippingRate)}
									</span>
								</td>
							{/if}
						{/if}
						<td class="py-2.5 text-right font-medium tabular-nums">
							{formatINR(order.shippingPaise)}
						</td>
					</tr>
				{/if}
			</tbody>
		</table>
	</div>

	<section class="flex flex-wrap items-end justify-between gap-6">
		<p class="max-w-sm text-ink-soft">
			<span class="text-[11px] font-semibold tracking-[0.05em] text-ink-mute uppercase">
				Amount in words
			</span><br />
			{rupeesInWords(order.totalPaise)}
		</p>
		<dl class="w-full max-w-xs space-y-1">
			{#if order.discountPaise && !gst}
				<!-- Line amounts are already after the discount: this row only says how much. -->
				<div class="flex justify-between">
					<dt class="text-ink-mute">
						Includes discount{order.offerCode || order.offerLabel
							? ` (${order.offerCode ?? order.offerLabel})`
							: ''}
					</dt>
					<dd class="tabular-nums">{formatINR(order.discountPaise)}</dd>
				</div>
			{/if}
			{#if gst}
				<div class="flex justify-between">
					<dt class="text-ink-mute">Taxable value</dt>
					<dd class="tabular-nums">{formatINR(order.taxablePaise)}</dd>
				</div>
				{#if inter}
					<div class="flex justify-between">
						<dt class="text-ink-mute">IGST</dt>
						<dd class="tabular-nums">{formatINR(order.igstPaise)}</dd>
					</div>
				{:else}
					<div class="flex justify-between">
						<dt class="text-ink-mute">CGST</dt>
						<dd class="tabular-nums">{formatINR(order.cgstPaise)}</dd>
					</div>
					<div class="flex justify-between">
						<dt class="text-ink-mute">SGST</dt>
						<dd class="tabular-nums">{formatINR(order.sgstPaise)}</dd>
					</div>
				{/if}
			{/if}
			<div
				class="flex justify-between border-t border-line-2 pt-2 text-base font-semibold text-ink"
			>
				<dt>Total</dt>
				<dd class="tabular-nums">{formatINR(order.totalPaise)}</dd>
			</div>
		</dl>
	</section>

	<footer class="mt-8 border-t border-line pt-4 text-[11.5px] text-ink-mute">
		{#if gst}Tax is not payable on reverse charge basis.
		{/if}{#if gst && order.discountPaise}The discount is given on this invoice and GST is charged on
			the value after it.
		{/if}This is a computer-generated invoice and needs no signature.
		{#if order.paidAt}{order.source === 'manual'
				? `Paid to the store${order.paymentMethod && isPaymentMethod(order.paymentMethod) ? ` by ${PAYMENT_METHODS[order.paymentMethod]}` : ''}.`
				: 'Paid online through Razorpay.'}{/if}
	</footer>
</article>
