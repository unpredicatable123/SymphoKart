<script lang="ts">
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { firstName, greeting } from '$lib/format';

	let { data } = $props();

	const welcome = $derived(page.url.searchParams.get('welcome') === '1');

	// Setup steps arrive in Phase 1 (catalog) and Phase 2 (publish).
	const steps = [
		{
			icon: 'badge',
			title: 'Business details and GSTIN',
			body: 'Your legal name, address and GST registration.'
		},
		{
			icon: 'inventory_2',
			title: 'Add products',
			body: 'Prices, stock, images, HSN/SAC codes and GST rates.'
		},
		{
			icon: 'account_balance',
			title: 'Connect Razorpay',
			body: 'Customer payments go straight to your own account.'
		},
		{ icon: 'rocket_launch', title: 'Publish your store', body: 'Go live for customers.' }
	];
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
				Here is what is left before {data.store.name} can open to customers.
			</p>
		</div>
		<Button
			href="/"
			variant="secondary"
			trailingIcon="open_in_new"
			target="_blank"
			rel="noopener"
			data-sveltekit-reload
		>
			View storefront
		</Button>
	</header>

	{#if welcome}
		<Alert tone="success">Your account is ready. Welcome to SymphoKart.</Alert>
	{/if}

	{#if data.store.status === 'suspended'}
		<Alert tone="warning">
			Your store is offline because your SymphoKart subscription has ended. Renew it to bring the
			storefront back.
		</Alert>
	{/if}

	<section class="card overflow-hidden">
		<div class="px-5 py-4 sm:px-6">
			<h2 class="section-title">Set up your store</h2>
			<p class="section-sub">These steps open up as SymphoKart rolls out store setup.</p>
		</div>
		<ol class="divide-y divide-line border-t border-line">
			{#each steps as step, i (step.title)}
				<li class="flex items-center gap-4 px-5 py-4 sm:px-6">
					<span
						class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-mute"
						aria-hidden="true"
					>
						<Icon name={step.icon} size={18} />
					</span>
					<div class="min-w-0 flex-1">
						<p class="text-ui font-semibold text-ink">
							<span class="text-ink-mute tabular-nums">{i + 1}.</span>
							{step.title}
						</p>
						<p class="text-xs text-ink-mute">{step.body}</p>
					</div>
					<Badge tone="neutral" dot={false}>Coming soon</Badge>
				</li>
			{/each}
		</ol>
	</section>
</div>
