<script lang="ts">
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import SalesChart from '$lib/components/merchant/SalesChart.svelte';
	import { firstName, formatDate, formatINR, formatNumber, greeting } from '$lib/format';

	let { data } = $props();

	const welcome = $derived(page.url.searchParams.get('welcome') === '1');
	const setupDone = $derived(page.url.searchParams.get('setup') === 'done');
	const s = $derived(data.setup);
	const live = $derived(data.store.status === 'live');
	/** Days until the paid plan ends (0 or less once it has ended); null with no paid plan. */
	const planDaysLeft = $derived(
		data.billing?.paidUntil
			? Math.ceil((new Date(data.billing.paidUntil).getTime() - Date.now()) / 86_400_000)
			: null
	);

	const steps = $derived(
		s
			? [
					{
						icon: 'badge',
						title: 'Business details and GSTIN',
						body: 'Your legal name, GST registration and address, for tax invoices.',
						done: s.business,
						href:
							s.businessStarted && !s.business
								? '/admin/setup?step=2'
								: s.business
									? '/admin/settings/business'
									: '/admin/setup',
						cta: s.business ? 'Edit' : s.businessStarted ? 'Continue' : 'Start'
					},
					{
						icon: 'inventory_2',
						title: 'Add products',
						body:
							s.hasProducts && !s.products
								? 'Make at least one product active so customers can buy it.'
								: 'Prices, stock, HSN/SAC codes and GST rates.',
						done: s.products,
						href: s.hasProducts ? '/admin/products' : '/admin/products/new',
						cta: s.products ? 'View' : s.hasProducts ? 'Review' : 'Add product'
					},
					{
						icon: 'account_balance',
						title: 'Connect Razorpay',
						body:
							s.payments && s.paymentsMode === 'test'
								? 'Connected in test mode. Switch to live keys before you open.'
								: 'Customer payments go straight to your own account.',
						done: s.payments,
						href: '/admin/settings/payments',
						cta: s.payments ? 'Manage' : 'Connect'
					},
					{
						icon: 'rocket_launch',
						title: 'Publish your store',
						body: live
							? 'Your store is open to customers.'
							: 'Preview your storefront, pick a theme, then open it to customers.',
						done: live,
						href: '/admin/settings/storefront',
						cta: live ? 'Manage' : 'Publish'
					}
				]
			: []
	);
	const doneCount = $derived(steps.filter((x) => x.done).length);

	const totals = $derived({
		net: (data.sales ?? []).reduce((s, d) => s + d.netPaise, 0),
		orders: (data.sales ?? []).reduce((s, d) => s + d.orders, 0)
	});
	const work = $derived(data.queue);
	const queue = $derived(
		work
			? [
					{ label: 'To pack', value: work.pack, icon: 'inventory_2', href: '/admin/shipping' },
					{
						label: 'To ship',
						value: work.ship,
						icon: 'local_shipping',
						href: '/admin/shipping?tab=ship'
					},
					{
						label: 'In transit',
						value: work.transit,
						icon: 'route',
						href: '/admin/shipping?tab=transit'
					},
					{
						label: 'Open returns',
						value: work.returns,
						icon: 'assignment_return',
						href: '/admin/returns'
					}
				]
			: []
	);
	const optionLabel = (values: string[]) => values.filter(Boolean).join(' / ');
</script>

<svelte:head><title>Home · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-8">
	<header class="flex flex-wrap items-end justify-between gap-6">
		<div>
			<h1
				class="text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
			>
				{greeting(data.now)}, {firstName(data.user.name)}
			</h1>
			<p class="mt-1 max-w-2xl text-sm text-ink-mute">
				{live
					? `${data.store.name} is open for orders.`
					: !s
						? `${data.store.name} is not open to customers yet.`
						: doneCount === 3
							? `${data.store.name} is set up. Publish it when you are ready.`
							: `Here is what is left before ${data.store.name} can open to customers.`}
			</p>
		</div>
		<Button
			href={live ? '/' : '/admin/preview'}
			variant="secondary"
			trailingIcon="open_in_new"
			target="_blank"
			rel="noopener"
			data-sveltekit-reload
		>
			{live ? 'View storefront' : 'Preview storefront'}
		</Button>
	</header>

	{#if data.denied}
		<Alert tone="warning">
			Your role does not include {data.denied}. Ask the store owner if you need access.
		</Alert>
	{/if}

	{#if data.supportRequests}
		<Alert tone="warning">
			SymphoKart support has asked to view your store.
			<a href="/admin/settings/support" class="font-semibold underline">Approve or decline</a>.
		</Alert>
	{/if}

	{#if data.ticketReplies}
		<Alert tone="info">
			SymphoKart replied to {data.ticketReplies === 1
				? 'your ticket'
				: `${data.ticketReplies} of your tickets`}.
			<a href="/admin/help" class="font-semibold underline">Open Help</a>.
		</Alert>
	{/if}

	{#if welcome}
		<Alert tone="success">
			{s
				? 'Your account is ready. Welcome to SymphoKart.'
				: `Your account is ready. Welcome to the ${data.store.name} team.`}
		</Alert>
	{:else if setupDone}
		<Alert tone="success">Business details saved. Next, add your products.</Alert>
	{/if}

	{#if data.store.status === 'suspended'}
		<Alert tone="warning">
			Your store is offline because your SymphoKart subscription has ended.
			{#if data.isOwner}
				<a href="/admin/settings/subscription" class="font-semibold underline">Renew it</a> to bring the
				storefront back.
			{:else}
				Ask the store owner to renew it to bring the storefront back.
			{/if}
		</Alert>
	{:else if data.billing?.pendingPaise}
		<Alert tone="info">
			Your SymphoKart renewal of {formatINR(data.billing.pendingPaise)} is waiting for payment.
			<a href="/admin/settings/subscription" class="font-semibold underline">
				Pay with the QR code
			</a>.
		</Alert>
	{:else if planDaysLeft !== null && planDaysLeft <= 7}
		<Alert tone="warning">
			{planDaysLeft <= 0
				? `Your SymphoKart plan ended on ${formatDate(data.billing?.paidUntil)}.`
				: `Your SymphoKart plan ends on ${formatDate(data.billing?.paidUntil)}, in ${planDaysLeft} ${planDaysLeft === 1 ? 'day' : 'days'}. Your storefront goes offline that day.`}
			<a href="/admin/settings/subscription" class="font-semibold underline">Renew now</a>.
		</Alert>
	{/if}

	{#if s && doneCount < steps.length}
		<section class="card overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
				<div>
					<h2 class="section-title">Set up your store</h2>
					<p class="section-sub">{doneCount} of {steps.length} done</p>
				</div>
				<div class="h-1.5 w-40 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
					<div
						class="h-full rounded-full bg-brand"
						style="width: {(doneCount / steps.length) * 100}%"
					></div>
				</div>
			</div>
			<ol class="divide-y divide-line border-t border-line">
				{#each steps as step, i (step.title)}
					<li class="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
						<span
							class="grid size-9 shrink-0 place-items-center rounded-lg {step.done
								? 'bg-brand-soft text-brand-ink'
								: 'bg-surface-2 text-ink-mute'}"
							aria-hidden="true"
						>
							<Icon name={step.done ? 'check' : step.icon} size={18} />
						</span>
						<div class="min-w-0 flex-1">
							<p class="text-ui font-semibold text-ink">
								<span class="text-ink-mute tabular-nums">{i + 1}.</span>
								{step.title}
							</p>
							<p class="text-xs text-ink-mute">{step.body}</p>
						</div>
						<Button href={step.href} variant={step.done ? 'ghost' : 'secondary'} size="sm">
							{step.cta}
						</Button>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	{#if queue.length}
		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{#each queue as q (q.label)}
				<a href={q.href} class="card interactive flex items-center gap-3 p-4 hover:border-line-2">
					<span
						class="grid size-9 shrink-0 place-items-center rounded-lg {q.value
							? 'bg-brand-soft text-brand-ink'
							: 'bg-surface-2 text-ink-mute'}"
						aria-hidden="true"
					>
						<Icon name={q.icon} size={18} />
					</span>
					<span class="min-w-0">
						<span class="block text-xs text-ink-mute">{q.label}</span>
						<span class="block text-xl font-semibold text-ink tabular-nums">
							{formatNumber(q.value)}
						</span>
					</span>
				</a>
			{/each}
		</div>
	{/if}
	{#if work?.refunds}
		<p class="-mt-4 text-xs text-ink-mute">
			{work.refunds} refund{work.refunds === 1 ? ' is' : 's are'} waiting for Razorpay to confirm.
		</p>
	{/if}

	{#if data.sales}
		<section class="card p-5 sm:p-6">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h2 class="section-title flex items-center gap-2">
						Sales, last 30 days
						{#if data.mode === 'test'}<Badge tone="neutral" dot={false}>Test mode</Badge>{/if}
					</h2>
					<p class="section-sub">Paid orders minus refunds, by day (IST).</p>
				</div>
				<dl class="flex gap-8">
					<div>
						<dt class="text-xs text-ink-mute">Net sales</dt>
						<dd class="text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
							{formatINR(totals.net)}
						</dd>
					</div>
					<div>
						<dt class="text-xs text-ink-mute">Orders</dt>
						<dd class="text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
							{formatNumber(totals.orders)}
						</dd>
					</div>
					<div class="hidden sm:block">
						<dt class="text-xs text-ink-mute">Average order</dt>
						<dd class="text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
							{totals.orders ? formatINR(Math.round(totals.net / totals.orders)) : '—'}
						</dd>
					</div>
				</dl>
			</div>
			<div class="mt-6"><SalesChart days={data.sales} /></div>
		</section>
	{/if}

	<div class="grid gap-6 lg:grid-cols-2">
		{#if data.top}
			<section class="card overflow-hidden">
				<div class="px-5 pt-5 sm:px-6">
					<h2 class="section-title">Best sellers</h2>
					<p class="section-sub">Units sold in the last 30 days, after refunds.</p>
				</div>
				{#if data.top.length}
					<ol class="mt-3 divide-y divide-line border-t border-line text-ui">
						{#each data.top as p, i (p.productId ?? p.name)}
							<li class="flex items-center gap-3 px-5 py-2.5 sm:px-6">
								<span class="w-4 text-xs text-ink-mute tabular-nums">{i + 1}</span>
								{#if p.productId}
									<a
										href="/admin/products/{p.productId}"
										class="min-w-0 flex-1 truncate text-ink hover:underline"
									>
										{p.name}
									</a>
								{:else}
									<span class="min-w-0 flex-1 truncate text-ink">{p.name}</span>
								{/if}
								<span class="text-ink-mute tabular-nums">{formatNumber(p.units)} sold</span>
							</li>
						{/each}
					</ol>
				{:else}
					<p class="px-5 py-6 text-ui text-ink-mute sm:px-6">
						Nothing sold in the last 30 days yet.
					</p>
				{/if}
			</section>
		{/if}
		{#if data.lowStock && data.catalog}
			<section class="card overflow-hidden">
				<div class="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
					<div>
						<h2 class="section-title">Running low</h2>
						<p class="section-sub">
							{data.catalog.outOfStock} out of stock · {data.catalog.lowStock} with 5 or fewer left
						</p>
					</div>
					<Button href="/admin/inventory" variant="ghost" size="sm">Inventory</Button>
				</div>
				{#if data.lowStock.length}
					<ul class="mt-3 divide-y divide-line border-t border-line text-ui">
						{#each data.lowStock as v (v.sku)}
							<li class="flex items-center gap-3 px-5 py-2.5 sm:px-6">
								<a href="/admin/products/{v.productId}" class="min-w-0 flex-1 hover:underline">
									<span class="block truncate text-ink">{v.name}</span>
									<span class="block truncate text-xs text-ink-mute">
										{optionLabel(v.optionValues) || v.sku}
									</span>
								</a>
								<Badge tone={v.stock <= 0 ? 'danger' : 'warning'}>
									{v.stock <= 0 ? 'Out of stock' : `${v.stock} left`}
								</Badge>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="px-5 py-6 text-ui text-ink-mute sm:px-6">Everything active is well stocked.</p>
				{/if}
			</section>
		{/if}
	</div>
</div>
