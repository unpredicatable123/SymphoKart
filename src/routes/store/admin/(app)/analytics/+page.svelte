<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import BarList from '$lib/components/merchant/BarList.svelte';
	import Change from '$lib/components/merchant/Change.svelte';
	import PeriodTabs from '$lib/components/merchant/PeriodTabs.svelte';
	import SalesTrend from '$lib/components/merchant/SalesTrend.svelte';
	import { SALES_PERIOD_LABEL } from '$lib/commerce/sales-period';
	import { formatDate, formatINR, formatNumber } from '$lib/format';

	/** What sells, to whom and where (Phase 6). Every figure is this store's own paid orders. */
	let { data } = $props();

	const t = $derived(data.totals);
	const b = $derived(data.before);
	const average = (x: { netPaise: number; orders: number }) =>
		x.orders ? Math.round(x.netPaise / x.orders) : 0;
	const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
	const span = $derived(SALES_PERIOD_LABEL[data.period]);
	const count = (n: number, one: string, many: string) =>
		`${formatNumber(n)} ${n === 1 ? one : many}`;

	const figures = $derived([
		{ label: 'Orders', value: formatNumber(t.orders), now: t.orders, before: b.orders },
		{
			label: 'Average order',
			value: t.orders ? formatINR(average(t)) : '—',
			now: average(t),
			before: average(b)
		},
		{ label: 'Items sold', value: formatNumber(t.units), now: t.units, before: b.units },
		{ label: 'Customers', value: formatNumber(t.customers), now: t.customers, before: b.customers }
	]);
	const day = (iso: string) => formatDate(`${iso}T12:00:00+05:30`);
</script>

<svelte:head><title>Sales · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Sales"
		description="{day(data.range.from)} to {day(data.range.to)}, compared with the {span} before."
	>
		{#snippet actions()}
			<PeriodTabs period={data.period} />
		{/snippet}
	</PageHeader>

	{#if !t.orders && !b.orders}
		<EmptyState icon="monitoring" title="No paid orders in this time">
			Figures appear here as soon as customers buy. Try a longer period to look further back.
		</EmptyState>
	{:else}
		<section class="card p-5 sm:p-6">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h2 class="flex items-center gap-2 text-ui font-medium text-ink-mute">
						Net sales
						{#if data.mode === 'test'}<Badge tone="neutral" dot={false}>Test mode</Badge>{/if}
					</h2>
					<p
						class="mt-1 text-[clamp(1.75rem,3.4vw,2.5rem)] leading-none font-semibold tracking-[-0.035em] text-ink tabular-nums"
					>
						{formatINR(t.netPaise)}
					</p>
					<p class="mt-2 flex flex-wrap items-center gap-x-2">
						<Change now={t.netPaise} before={b.netPaise} />
						{#if b.netPaise > 0}
							<span class="text-xs text-ink-mute tabular-nums">
								{formatINR(b.netPaise)} in the {span} before
							</span>
						{/if}
					</p>
				</div>
				<div class="flex gap-2">
					<Button
						href="/admin/analytics/export?what=sales&days={data.period}"
						variant="secondary"
						size="sm"
						icon="download"
						data-sveltekit-reload
					>
						Sales CSV
					</Button>
					<Button
						href="/admin/analytics/export?what=products&days={data.period}"
						variant="secondary"
						size="sm"
						icon="download"
						data-sveltekit-reload
					>
						Products CSV
					</Button>
				</div>
			</div>
			<div class="mt-6"><SalesTrend buckets={data.buckets} beforeLabel="The {span} before" /></div>
			<dl class="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 lg:grid-cols-4">
				{#each figures as f (f.label)}
					<div>
						<dt class="text-xs text-ink-mute">{f.label}</dt>
						<dd class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
							{f.value}
						</dd>
						<dd><Change now={f.now} before={f.before} /></dd>
					</div>
				{/each}
			</dl>
		</section>

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<section class="card p-5 sm:p-6">
				<h2 class="section-title">Products</h2>
				<p class="section-sub mb-5">Item sales after refunded units, without delivery.</p>
				{#if data.products.length}
					<BarList
						rows={data.products.map((p) => ({
							label: p.name,
							href: p.productId ? `/admin/products/${p.productId}` : null,
							value: formatINR(p.salesPaise),
							note: `${formatNumber(p.units)} sold`,
							amount: p.salesPaise
						}))}
					/>
				{:else}
					<p class="text-ui text-ink-mute">Nothing sold in this time.</p>
				{/if}
			</section>

			<div class="flex flex-col gap-6">
				<section class="card p-5 sm:p-6">
					<h2 class="section-title">Categories</h2>
					<p class="section-sub mb-5">Item sales by the product’s category today.</p>
					{#if data.categories.length}
						<BarList
							rows={data.categories.map((c) => ({
								label: c.name,
								value: formatINR(c.salesPaise),
								note: `${formatNumber(c.units)} sold`,
								amount: c.salesPaise
							}))}
						/>
					{:else}
						<p class="text-ui text-ink-mute">Nothing sold in this time.</p>
					{/if}
				</section>

				<section class="card flex-1 p-5 sm:p-6">
					<h2 class="section-title">Customers</h2>
					<p class="mt-3 text-ui text-ink-soft">
						{#if t.customers}
							<span class="font-semibold text-ink tabular-nums">
								{formatNumber(t.returning)} of {count(t.customers, 'customer', 'customers')}
							</span>
							bought more than once ({share(t.returning, t.customers)}%).
							{#if b.customers}
								In the {span} before it was {share(b.returning, b.customers)}%.
							{/if}
						{:else}
							No customers in this time.
						{/if}
					</p>
					{#if data.checkout.started}
						<p class="mt-3 border-t border-line pt-3 text-ui text-ink-soft">
							<span class="font-semibold text-ink tabular-nums">
								{formatNumber(data.checkout.paid)} of {formatNumber(data.checkout.started)}
							</span>
							{data.checkout.started === 1 ? 'shopper' : 'shoppers'} who reached payment went on to pay
							({share(data.checkout.paid, data.checkout.started)}%).
							{#if data.checkout.paid < data.checkout.started}
								<a
									href="/admin/orders?status=pending"
									class="font-medium text-brand hover:underline"
								>
									See unpaid orders
								</a>
							{/if}
						</p>
					{/if}
				</section>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<section class="card p-5 sm:p-6">
				<h2 class="section-title">Where you deliver</h2>
				<p class="section-sub mb-5">Net sales by delivery state.</p>
				{#if data.states.length}
					<BarList
						rows={data.states.map((s) => ({
							label: s.name,
							value: formatINR(s.salesPaise),
							note: count(s.units, 'order', 'orders'),
							amount: s.salesPaise
						}))}
					/>
				{:else}
					<p class="text-ui text-ink-mute">No orders in this time.</p>
				{/if}
			</section>

			<section class="card overflow-hidden">
				<div class="p-5 pb-4 sm:p-6 sm:pb-4">
					<h2 class="section-title">Offers and refunds</h2>
					<p class="section-sub">
						{formatINR(t.discountPaise)} given as discounts, {formatINR(t.refundedPaise)} refunded on
						these orders.
					</p>
				</div>
				{#if data.offers.length}
					<div class="overflow-x-auto border-t border-line">
						<table class="w-full text-left text-ui">
							<thead class="bg-surface-2">
								<tr>
									{#each ['Offer', 'Orders', 'Discount', 'Net sales'] as h, i (h)}
										<th
											scope="col"
											class="px-2 py-2 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6 {i
												? 'text-right'
												: ''}"
										>
											{h}
										</th>
									{/each}
								</tr>
							</thead>
							<tbody class="divide-y divide-line text-ink-soft tabular-nums">
								{#each data.offers as o, i (i)}
									<tr>
										<td class="py-2.5 pr-2 pl-5 wrap-anywhere text-ink sm:pl-6">
											{o.label}
											{#if o.code}<span class="block font-mono text-xs text-ink-mute">
													{o.code}
												</span>{/if}
										</td>
										<td class="px-2 py-2.5 text-right">{formatNumber(o.orders)}</td>
										<td class="px-2 py-2.5 text-right whitespace-nowrap">
											{formatINR(o.discountPaise)}
										</td>
										<td class="py-2.5 pr-5 pl-2 text-right whitespace-nowrap sm:pr-6">
											{formatINR(o.netPaise)}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else}
					<p class="px-5 pb-6 text-ui text-ink-mute sm:px-6">
						No order used an offer in this time.
					</p>
				{/if}
			</section>
		</div>
	{/if}
</div>
