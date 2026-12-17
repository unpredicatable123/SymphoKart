<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
	import BarList from '$lib/components/merchant/BarList.svelte';
	import Change from '$lib/components/merchant/Change.svelte';
	import PeriodTabs from '$lib/components/merchant/PeriodTabs.svelte';
	import { EXPENSE_LABEL, type ExpenseCategory } from '$lib/commerce/expenses';
	import { SALES_PERIOD_LABEL } from '$lib/commerce/sales-period';
	import { findLink } from '$lib/links';
	import { formatDate, formatINR, formatNumber } from '$lib/format';

	/** What the store spends, beside what it sells. */
	let { data } = $props();

	const count = (n: number, one: string, many: string) =>
		`${formatNumber(n)} ${n === 1 ? one : many}`;

	const left = $derived(data.netSalesPaise - data.spentPaise);
	const d = $derived(data.delivery);
	const stock = $derived(data.stock);
	const deliveryOrders = $derived(d.customerPaidOrders + d.freeOrders);
	// Each group beside what its own couriers charged, so the two sides can be compared.
	const deliveryRows = $derived(
		[
			{
				label: 'Customer pays',
				orders: d.customerPaidOrders,
				charged: d.chargedPaise,
				courier: d.courierPaise - d.freeCourierPaise,
				costed: d.costedOrders - d.freeCosted,
				missing: d.missing - d.freeMissing
			},
			{
				label: 'Free, your store pays',
				orders: d.freeOrders,
				charged: 0,
				courier: d.freeCourierPaise,
				costed: d.freeCosted,
				missing: d.freeMissing
			}
		].filter((r) => r.orders)
	);
	const span = $derived(SALES_PERIOD_LABEL[data.period]);
	const day = (iso: string) => formatDate(`${iso}T12:00:00+05:30`);
	/** A minus sign that reads well next to ₹. */
	const signed = (paise: number) => (paise < 0 ? `−${formatINR(-paise)}` : formatINR(paise));

	const list = $derived(data.list);
	const pages = $derived(Math.max(1, Math.ceil(list.total / list.pageSize)));
	const href = (kind: ExpenseCategory | null, page = 1) =>
		`?days=${data.period}${kind ? `&kind=${kind}` : ''}${page > 1 ? `&page=${page}` : ''}`;
	const title = (e: (typeof list.rows)[number]) => {
		if (e.itemLabel) return `${e.itemLabel}, ${count(e.quantity ?? 0, 'unit', 'units')}`;
		if (e.returnNumber) return `Replacement R-${e.returnNumber}, order #${e.orderNumber}`;
		if (e.orderNumber) return `Delivery of order #${e.orderNumber}`;
		return e.note || EXPENSE_LABEL[e.category];
	};
	const chip = (on: boolean) =>
		`interactive rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap ${
			on
				? 'border-brand bg-brand-soft text-brand-ink'
				: 'border-line-2 bg-surface text-ink-mute hover:text-ink'
		}`;
</script>

<svelte:head><title>Expenses · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Expenses"
		description="What your store spent from {day(data.range.from)} to {day(data.range.to)}."
	>
		{#snippet actions()}
			<div class="flex flex-wrap items-center gap-2">
				<PeriodTabs period={data.period} />
				{#each data.links as link (link.rel)}<ActionLink {link} size="md" />{/each}
			</div>
		{/snippet}
	</PageHeader>

	<section class="card p-5 sm:p-6">
		<dl class="grid gap-x-6 gap-y-5 sm:grid-cols-3">
			<div>
				<dt class="text-xs text-ink-mute">Net sales</dt>
				<dd class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
					{formatINR(data.netSalesPaise)}
				</dd>
				<dd class="flex items-center gap-2 text-xs">
					<a
						class="font-medium text-brand hover:underline"
						href="/admin/analytics?days={data.period}"
					>
						See sales
					</a>
					{#if data.mode === 'test'}<Badge tone="neutral" dot={false}>Test mode</Badge>{/if}
				</dd>
			</div>
			<div>
				<dt class="text-xs text-ink-mute">Expenses</dt>
				<dd class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
					{formatINR(data.spentPaise)}
				</dd>
				<dd><Change now={data.spentPaise} before={data.spentBeforePaise} cost /></dd>
			</div>
			<div>
				<dt class="text-xs text-ink-mute">
					{left < 0 ? 'Spent more than sold' : 'Left after expenses'}
				</dt>
				<dd
					class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums {left < 0
						? 'text-danger-strong'
						: 'text-ink'}"
				>
					{signed(left)}
				</dd>
				<dd class="text-xs text-ink-mute">
					Before tax: sales include GST, and stock counts when you buy it.
				</dd>
			</div>
		</dl>
	</section>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		<div class="flex flex-col gap-6">
			<section class="card p-5 sm:p-6">
				<h2 class="section-title">Where the money went</h2>
				<p class="section-sub mb-5">Courier charges, stock you bought and what you added here.</p>
				{#if data.categories.length}
					<BarList
						rows={data.categories.map((c) => ({
							label: EXPENSE_LABEL[c.category],
							href: href(c.category),
							value: formatINR(c.amountPaise),
							note: count(c.count, 'entry', 'entries'),
							amount: c.amountPaise
						}))}
					/>
				{:else}
					<p class="text-ui text-ink-mute">Nothing recorded in the last {span}.</p>
				{/if}
			</section>

			<section class="card flex-1 overflow-hidden">
				<div class="flex items-start justify-between gap-3 p-5 pb-4 sm:p-6 sm:pb-4">
					<div>
						<h2 class="section-title">Stock in hand</h2>
						<p class="section-sub">
							{#if stock.units}
								{count(stock.units, 'unit', 'units')} of {count(
									stock.products,
									'product',
									'products'
								)} today.
							{:else}
								Nothing in stock today.
							{/if}
						</p>
					</div>
					<Button href="/admin/inventory" variant="ghost" size="sm">See stock</Button>
				</div>
				{#if stock.units}
					<dl class="divide-y divide-line border-t border-line text-ui">
						<div class="flex items-center justify-between gap-4 px-5 py-3 sm:px-6">
							<dt class="font-medium text-ink">
								Total stock value
								<span class="block text-xs font-normal text-ink-mute">At your selling prices</span>
							</dt>
							<dd class="num font-semibold text-ink">{formatINR(stock.salePaise)}</dd>
						</div>
						<div class="flex items-center justify-between gap-4 px-5 py-3 sm:px-6">
							<dt class="text-ink">
								What it cost you
								<span class="block text-xs text-ink-mute">
									{#if stock.costedUnits === stock.units}
										Average of what you entered in Add stock
									{:else if stock.costedUnits}
										For {formatNumber(stock.costedUnits)} of {count(stock.units, 'unit', 'units')},
										the rest have no buying cost
									{:else}
										Enter what you paid when you use Add stock
									{/if}
								</span>
							</dt>
							<dd class="num {stock.costedUnits ? 'text-ink' : 'text-ink-mute'}">
								{stock.costedUnits ? formatINR(stock.costPaise) : 'Not entered yet'}
							</dd>
						</div>
					</dl>
				{/if}
			</section>
		</div>

		<section class="card overflow-hidden">
			<div class="p-5 pb-4 sm:p-6 sm:pb-4">
				<h2 class="section-title">Who pays for delivery</h2>
				<p class="section-sub">
					On orders paid in this time. Your
					<a
						class="font-medium text-brand hover:underline"
						href="/admin/settings/storefront#delivery"
					>
						delivery charges
					</a>
					and offers decide when it is free.
				</p>
			</div>
			{#if deliveryOrders}
				<table class="w-full border-t border-line text-left text-ui">
					<thead
						class="bg-surface-2 text-2xs font-semibold tracking-[0.05em] text-ink-mute uppercase"
					>
						<tr>
							<th scope="col" class="py-2 pr-2 pl-5 sm:pl-6">Delivery</th>
							<th scope="col" class="px-2 py-2 text-right">Customers paid</th>
							<th scope="col" class="py-2 pr-5 pl-2 text-right sm:pr-6">Couriers charged</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line text-ink">
						{#each deliveryRows as r (r.label)}
							<tr>
								<th scope="row" class="py-3 pr-2 pl-5 font-normal sm:pl-6">
									{r.label}
									<span class="block text-xs text-ink-mute">
										{count(r.orders, 'order', 'orders')}
									</span>
								</th>
								<td class="px-2 py-3 text-right tabular-nums">{formatINR(r.charged)}</td>
								<td class="py-3 pr-5 pl-2 text-right tabular-nums sm:pr-6">
									<!-- A charge nobody entered is not ₹0, so it is said in words. -->
									{#if r.costed}
										{formatINR(r.courier)}
										{#if r.costed < r.orders}
											<span class="block text-xs text-ink-mute">
												for {formatNumber(r.costed)} of {formatNumber(r.orders)} orders
											</span>
										{/if}
									{:else}
										<span class="text-ink-mute">
											{r.missing ? 'Not entered yet' : 'Not shipped yet'}
										</span>
									{/if}
								</td>
							</tr>
						{/each}
						{#if deliveryRows.length > 1}
							<tr>
								<th scope="row" class="py-3 pr-2 pl-5 font-medium sm:pl-6">Total</th>
								<td class="px-2 py-3 text-right font-medium tabular-nums">
									{formatINR(d.chargedPaise)}
								</td>
								<td class="py-3 pr-5 pl-2 text-right font-medium tabular-nums sm:pr-6">
									{formatINR(d.courierPaise)}
								</td>
							</tr>
						{/if}
						<tr class="bg-surface-2 font-semibold">
							<th scope="row" colspan="2" class="py-3 pr-2 pl-5 font-semibold sm:pl-6">
								{d.courierPaise > d.chargedPaise
									? 'Delivery cost you'
									: 'Left over from delivery'}{d.missing ? ' so far' : ''}
							</th>
							<td class="py-3 pr-5 pl-2 text-right tabular-nums sm:pr-6">
								{formatINR(Math.abs(d.courierPaise - d.chargedPaise))}
							</td>
						</tr>
					</tbody>
				</table>
				{#if d.missing}
					<p class="border-t border-line px-5 py-3 text-xs text-ink-mute sm:px-6">
						{count(d.missing, 'shipped order has', 'shipped orders have')} no courier cost yet, so the
						real cost is higher. Open to enter it:
						{#each d.waiting as o, i (o.id)}{i ? ', ' : ''}<a
								class="font-medium text-brand hover:underline"
								href="/admin/orders/{o.id}"
							>
								#{o.number}
							</a>{/each}{d.missing > d.waiting.length ? ' and more.' : '.'}
					</p>
				{/if}
			{:else}
				<p class="px-5 pb-6 text-ui text-ink-mute sm:px-6">No paid orders in this time.</p>
			{/if}
		</section>
	</div>

	<section class="card overflow-hidden">
		<div class="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-6">
			<h2 class="section-title">All expenses</h2>
			{#if data.spentPaise}
				<Button
					href="/admin/expenses/export?days={data.period}"
					variant="secondary"
					size="sm"
					icon="download"
					data-sveltekit-reload
				>
					Expenses CSV
				</Button>
			{/if}
		</div>
		{#if data.categories.length}
			<nav class="flex flex-wrap gap-2 px-5 pb-4 sm:px-6" aria-label="Filter by kind">
				<a
					href={href(null)}
					data-sveltekit-noscroll
					aria-current={data.category ? undefined : 'true'}
					class={chip(!data.category)}
				>
					All
				</a>
				{#each data.categories as c (c.category)}
					<a
						href={href(c.category)}
						data-sveltekit-noscroll
						aria-current={data.category === c.category ? 'true' : undefined}
						class={chip(data.category === c.category)}
					>
						{EXPENSE_LABEL[c.category]}
					</a>
				{/each}
			</nav>
		{/if}
		{#if list.rows.length}
			<ul class="divide-y divide-line border-t border-line">
				{#each list.rows as e (e.id)}
					<li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-ui sm:px-6">
						<div class="min-w-48 flex-1">
							{#if findLink(e.links, 'order')}
								<a href={findLink(e.links, 'order')!.href} class="text-ink hover:underline">
									{title(e)}
								</a>
							{:else}
								<p class="text-ink">{title(e)}</p>
							{/if}
							<p class="text-xs text-ink-mute">
								{day(e.spentOn)}
								{#if title(e) !== EXPENSE_LABEL[e.category]}· {EXPENSE_LABEL[e.category]}{/if}
								{#if e.note && title(e) !== e.note}· {e.note}{/if}
							</p>
						</div>
						<p class="num font-semibold text-ink">{formatINR(e.amountPaise)}</p>
						<div class="flex gap-1">
							{#each e.links.filter((l) => l.rel !== 'order') as link (link.rel)}
								<ActionLink
									{link}
									variant="ghost"
									title={link.rel === 'edit' ? title(e) : 'Delete expense'}
								/>
							{/each}
						</div>
					</li>
				{/each}
			</ul>
			{#if pages > 1}
				<p class="border-t border-line bg-surface-2 px-5 py-3 text-xs text-ink-mute sm:px-6">
					Page {list.page} of {pages}
					{#if list.page > 1}
						· <a
							class="font-medium text-brand hover:underline"
							href={href(data.category, list.page - 1)}
						>
							Newer
						</a>
					{/if}
					{#if list.page < pages}
						· <a
							class="font-medium text-brand hover:underline"
							href={href(data.category, list.page + 1)}
						>
							Older
						</a>
					{/if}
				</p>
			{/if}
		{:else}
			<div class="border-t border-line p-5 sm:p-6">
				<EmptyState icon="payments" title="No expenses here yet">
					Enter the courier’s charge when you ship an order, and what you paid when you add stock.
					Add anything else, like packaging or rent, with Add expense.
				</EmptyState>
			</div>
		{/if}
	</section>
</div>
