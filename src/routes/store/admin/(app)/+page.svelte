<script lang="ts">
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import { firstName, formatINR, greeting } from '$lib/format';

	let { data } = $props();

	const welcome = $derived(page.url.searchParams.get('welcome') === '1');
	const setupDone = $derived(page.url.searchParams.get('setup') === 'done');
	const s = $derived(data.setup);
	const live = $derived(data.store.status === 'live');

	const steps = $derived([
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
	]);
	const doneCount = $derived(steps.filter((x) => x.done).length);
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

	{#if welcome}
		<Alert tone="success">Your account is ready. Welcome to SymphoKart.</Alert>
	{:else if setupDone}
		<Alert tone="success">Business details saved. Next, add your products.</Alert>
	{/if}

	{#if data.store.status === 'suspended'}
		<Alert tone="warning">
			Your store is suspended and its storefront is offline. Please contact SymphoKart support.
		</Alert>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<StatTile label="Paid orders" value={data.orders.paid} icon="receipt_long" hint="All time" />
		<StatTile
			label="Sales"
			value={formatINR(data.orders.revenue)}
			icon="payments"
			hint="Live payments, all time"
		/>
		<StatTile
			label="Low stock"
			value={data.catalog.lowStock}
			icon="trending_down"
			tone="var(--color-warning)"
			hint="Variants with 5 or fewer"
		/>
		<StatTile
			label="Out of stock"
			value={data.catalog.outOfStock}
			icon="remove_shopping_cart"
			tone="var(--color-danger)"
			hint="Variants"
		/>
	</div>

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
</div>
