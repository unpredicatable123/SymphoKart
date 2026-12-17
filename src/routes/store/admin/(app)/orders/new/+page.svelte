<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import {
		PAYMENT_METHODS,
		spreadDiscount,
		type ManualOrderValues
	} from '$lib/commerce/manual-order';
	import { computeTotals } from '$lib/commerce/tax';
	import { formatINR, formatNumber } from '$lib/format';
	import { parseRupees } from '$lib/money';
	import { STATES } from '$lib/tenant/gst';

	let { data, form } = $props();

	// The form owns its values after the first render; a failed save puts them back.
	const start: ManualOrderValues = untrack(() => form?.values ?? data.draft);
	const errors = $derived<Partial<Record<string, string>>>(form?.errors ?? {});

	const v = start;
	let handover = $state(start.handover);
	let email = $state(start.email);
	let stateCode = $state(start.stateCode);
	let shipping = $state(start.shipping);
	let discount = $state(start.discount);
	let method = $state(start.method);
	let submitting = $state(false);

	type Variant = (typeof data.variants)[number];
	const byId = $derived(new Map(data.variants.map((x) => [x.variantId, x])));
	let lines = $state<{ variantId: string; quantity: string }[]>(
		start.lines.filter((l) => untrack(() => data.variants.some((x) => x.variantId === l.variantId)))
	);

	let query = $state('');
	const matches = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const taken = new Set(lines.map((l) => l.variantId));
		const list = data.variants.filter((x) => !taken.has(x.variantId));
		if (!q) return list.slice(0, 8);
		return list
			.filter((x) => `${x.name} ${x.label} ${x.sku}`.toLowerCase().includes(q))
			.slice(0, 8);
	});
	function add(x: Variant) {
		lines.push({ variantId: x.variantId, quantity: '1' });
		query = '';
	}
	const nameOf = (x: Variant) => [x.name, x.label].filter(Boolean).join(' · ');

	// What the order will come to, worked out as the server will.
	const totals = $derived.by(() => {
		const rows = lines
			.map((l) => ({ x: byId.get(l.variantId), q: Number(l.quantity) }))
			.filter((r) => r.x && Number.isInteger(r.q) && r.q > 0);
		if (!rows.length || !data.tax.ready) return null;
		const items = rows.map((r) => ({
			unitPricePaise: r.x!.pricePaise,
			quantity: r.q,
			gstRateBp: r.x!.gstRateBp
		}));
		const off = parseRupees(discount || '0') ?? 0;
		return computeTotals(
			items,
			{
				gstRegistered: data.tax.gstRegistered,
				pricesIncludeGst: data.tax.pricesIncludeGst,
				sellerStateCode: data.tax.sellerStateCode,
				buyerStateCode: handover === 'store' ? data.tax.sellerStateCode : stateCode || null
			},
			{
				feePaise: handover === 'ship' ? (parseRupees(shipping || '0') ?? 0) : 0,
				freeOverPaise: null
			},
			{
				lines: spreadDiscount(
					items.map((i) => i.unitPricePaise * i.quantity),
					off
				)
			}
		);
	});
	const tax = $derived(totals ? totals.cgstPaise + totals.sgstPaise + totals.igstPaise : 0);

	const stateOptions = STATES.map((s) => ({ value: s.code, label: s.name }));
	const methodOptions = Object.entries(PAYMENT_METHODS).map(([value, label]) => ({ value, label }));
	const cell =
		'h-8 w-20 rounded-lg border border-line-2 bg-surface px-2 text-right text-ui text-ink tabular-nums focus:border-brand focus:ring-0';
</script>

<svelte:head><title>New order · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<a href="/admin/orders?stage=all" class="link-underline text-xs text-ink-mute">← Orders</a>
	<PageHeader
		title="New order"
		description="Record a sale made on the phone, on WhatsApp or at your counter, already paid to you. It gets an invoice, takes the stock and counts in your sales."
	/>

	{#if !data.tax.ready}
		<Alert tone="warning">
			Finish your <a href="/admin/settings/business" class="underline">business details</a> first: the
			invoice needs them.
		</Alert>
	{/if}
	{#if form?.message}<Alert tone="danger">{form.message}</Alert>{/if}

	<form
		method="POST"
		action="?/create"
		class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update({ reset: false });
				submitting = false;
			};
		}}
	>
		<div class="space-y-6">
			<!-- Items -->
			<section class="card space-y-4 p-5">
				<h2 class="section-title">Items</h2>
				<div class="relative">
					<div
						class="flex h-9 items-center gap-2 rounded-xl border border-line-2 bg-surface px-2.5 focus-within:border-brand"
					>
						<Icon name="search" size={18} class="text-ink-mute" />
						<input
							type="search"
							bind:value={query}
							placeholder="Find a product by name or SKU"
							aria-label="Find a product"
							class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ui text-ink focus:ring-0"
							onkeydown={(e) => {
								if (e.key === 'Enter') {
									e.preventDefault();
									if (matches[0]) add(matches[0]);
								}
							}}
						/>
					</div>
					{#if query.trim() || !lines.length}
						<ul class="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
							{#each matches as x (x.variantId)}
								<li>
									<button
										type="button"
										class="flex w-full items-center gap-3 px-3 py-2 text-left text-ui hover:bg-surface-2"
										onclick={() => add(x)}
									>
										<Icon name="add" size={18} class="text-ink-mute" />
										<span class="min-w-0 flex-1">
											<span class="block truncate text-ink">{nameOf(x)}</span>
											<span class="block text-xs text-ink-mute">
												{x.sku}{#if x.stock !== null}
													· {formatNumber(x.stock)} in stock{/if}{#if x.draft}
													· Draft{/if}
											</span>
										</span>
										<span class="num text-ink-soft">{formatINR(x.pricePaise)}</span>
									</button>
								</li>
							{:else}
								<li class="px-3 py-2 text-xs text-ink-mute">
									{data.variants.length
										? 'No product matches.'
										: 'Add products to your catalog first.'}
								</li>
							{/each}
						</ul>
					{/if}
				</div>

				{#if lines.length}
					<ul class="divide-y divide-line rounded-xl border border-line">
						{#each lines as l, i (l.variantId)}
							{@const x = byId.get(l.variantId)!}
							{@const q = Number(l.quantity)}
							<li class="flex flex-wrap items-center gap-3 px-3 py-2.5 text-ui">
								<input type="hidden" name="variantId" value={l.variantId} />
								<div class="min-w-0 flex-1">
									<p class="truncate text-ink">{nameOf(x)}</p>
									<p class="text-xs text-ink-mute">
										{formatINR(x.pricePaise)} each{#if x.stock !== null}
											· {formatNumber(x.stock)} in stock{/if}
									</p>
									{#if x.stock !== null && q > x.stock}
										<p class="text-xs text-danger-strong">Only {formatNumber(x.stock)} in stock.</p>
									{/if}
								</div>
								<input
									name="quantity"
									type="number"
									min="1"
									max="9999"
									step="1"
									required
									aria-label="Quantity of {nameOf(x)}"
									bind:value={l.quantity}
									class={cell}
								/>
								<span class="num w-24 text-right text-ink">
									{Number.isInteger(q) && q > 0 ? formatINR(x.pricePaise * q) : '—'}
								</span>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									icon="close"
									aria-label="Remove {nameOf(x)}"
									onclick={() => lines.splice(i, 1)}
								/>
							</li>
						{/each}
					</ul>
				{/if}
				{#if errors.lines}<p class="text-xs text-danger-strong">{errors.lines}</p>{/if}
				<p class="text-xs text-ink-mute">
					Prices and GST come from your catalog. Give a discount below.
				</p>
			</section>

			<!-- Customer -->
			<section class="card space-y-4 p-5">
				<h2 class="section-title">Customer</h2>
				<div class="grid gap-4 sm:grid-cols-2">
					<TextField
						label="Name"
						name="name"
						value={v.name}
						required
						maxlength={100}
						error={errors.name}
					/>
					<TextField
						label="Mobile number"
						name="phone"
						value={v.phone}
						required
						inputmode="tel"
						maxlength={20}
						error={errors.phone}
					/>
					<TextField
						label="Email (optional)"
						name="email"
						type="email"
						bind:value={email}
						maxlength={254}
						hint="To send them the order and invoice."
						error={errors.email}
					/>
				</div>
			</section>

			<!-- Delivery -->
			<section class="card space-y-4 p-5">
				<h2 class="section-title">Delivery</h2>
				<div class="grid gap-2 sm:grid-cols-2">
					{#each [{ value: 'ship', label: 'Ship to the customer', hint: 'Goes to To pack, then To ship.' }, { value: 'store', label: 'Handed over at the store', hint: 'Marked delivered now.' }] as opt (opt.value)}
						<label
							class="flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-ui text-ink {handover ===
							opt.value
								? 'border-brand bg-brand-soft'
								: 'border-line-2'}"
						>
							<input
								type="radio"
								name="handover"
								value={opt.value}
								bind:group={handover}
								class="mt-0.5 border-line-2"
							/>
							<span>
								{opt.label}
								<span class="block text-xs text-ink-mute">{opt.hint}</span>
							</span>
						</label>
					{/each}
				</div>
				{#if handover === 'ship'}
					<div class="grid gap-4 sm:grid-cols-2">
						<div class="sm:col-span-2">
							<TextField
								label="Building and street"
								name="line1"
								value={v.line1}
								required
								maxlength={200}
								error={errors.line1}
							/>
						</div>
						<div class="sm:col-span-2">
							<TextField
								label="Area or landmark (optional)"
								name="line2"
								value={v.line2}
								maxlength={200}
							/>
						</div>
						<TextField
							label="City or town"
							name="city"
							value={v.city}
							required
							maxlength={100}
							error={errors.city}
						/>
						<TextField
							label="PIN code"
							name="pincode"
							value={v.pincode}
							required
							inputmode="numeric"
							maxlength={6}
							error={errors.pincode}
						/>
						<div class="sm:col-span-2">
							<SelectField
								label="State"
								name="stateCode"
								bind:value={stateCode}
								options={stateOptions}
								placeholder="Choose a state"
								required
								hint="Decides CGST + SGST or IGST."
								error={errors.stateCode}
							/>
						</div>
					</div>
				{:else}
					<p class="text-xs text-ink-mute">Sold at your store, so GST follows your own state.</p>
				{/if}
			</section>
		</div>

		<!-- Side column -->
		<div class="space-y-6 lg:sticky lg:top-20">
			<section class="card space-y-4 p-5">
				<h2 class="section-title">Payment</h2>
				<SelectField
					label="Paid by"
					name="method"
					bind:value={method}
					options={methodOptions}
					error={errors.method}
				/>
				<TextField
					label="Reference (optional)"
					name="reference"
					value={v.reference}
					maxlength={100}
					placeholder={method === 'upi' ? 'UPI transaction ID' : method === 'bank' ? 'UTR' : ''}
				/>
				<div class="grid grid-cols-2 gap-3">
					{#if handover === 'ship'}
						<TextField
							label="Delivery (₹)"
							name="shipping"
							bind:value={shipping}
							inputmode="decimal"
							maxlength={12}
							class="tabular-nums"
							error={errors.shipping}
						/>
					{/if}
					<TextField
						label="Discount (₹)"
						name="discount"
						bind:value={discount}
						inputmode="decimal"
						maxlength={12}
						class="tabular-nums"
						error={errors.discount}
					/>
				</div>

				<dl class="space-y-1.5 border-t border-line pt-3 text-ui">
					{#if totals}
						<div class="flex justify-between gap-3">
							<dt class="text-ink-mute">Items</dt>
							<dd class="num">{formatINR(totals.subtotalPaise)}</dd>
						</div>
						{#if totals.discountPaise}
							<div class="flex justify-between gap-3">
								<dt class="text-ink-mute">Discount</dt>
								<dd class="num">−{formatINR(totals.discountPaise)}</dd>
							</div>
						{/if}
						{#if totals.shippingPaise}
							<div class="flex justify-between gap-3">
								<dt class="text-ink-mute">Delivery</dt>
								<dd class="num">{formatINR(totals.shippingPaise)}</dd>
							</div>
						{/if}
						{#if tax}
							<div class="flex justify-between gap-3 text-xs">
								<dt class="text-ink-mute">
									{totals.igstPaise ? 'IGST' : 'CGST + SGST'}{data.tax.pricesIncludeGst
										? ' included'
										: ''}
								</dt>
								<dd class="num text-ink-mute">{formatINR(tax)}</dd>
							</div>
						{/if}
						<div class="flex justify-between gap-3 font-semibold text-ink">
							<dt>Total received</dt>
							<dd class="num">{formatINR(totals.totalPaise)}</dd>
						</div>
					{:else}
						<p class="text-xs text-ink-mute">Add items to see the total.</p>
					{/if}
				</dl>

				{#if email.trim()}
					<label class="flex items-start gap-2 text-ui text-ink">
						<input
							type="checkbox"
							name="notify"
							checked={start.notify}
							class="mt-0.5 rounded border-line-2"
						/>
						<span>
							Email the customer
							<span class="block text-xs text-ink-mute">The order and a link to the invoice.</span>
						</span>
					</label>
				{/if}

				<Button
					type="submit"
					icon="check"
					class="w-full"
					loading={submitting}
					disabled={!data.tax.ready || !lines.length}
				>
					Save order
				</Button>
			</section>
		</div>
	</form>
</div>
