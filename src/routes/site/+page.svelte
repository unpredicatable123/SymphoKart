<script lang="ts">
	import Logo from '$lib/components/Logo.svelte';
	import Icon from '$lib/components/Icon.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>SymphoKart · Online stores for Indian businesses</title>
	<meta
		name="description"
		content="Run your own online store with your own payment gateway. One monthly subscription, no commission on sales."
	/>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 py-8 sm:px-10">
	<header class="flex items-center justify-between">
		<Logo height={44} />
	</header>

	<main id="main-content" class="flex flex-1 flex-col justify-center py-16">
		<div class="reveal max-w-2xl">
			<p class="text-ui font-medium text-brand-strong">Coming soon</p>
			<h1
				class="mt-3 text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-ink"
			>
				Your own online store, paid straight to your account.
			</h1>
			<p class="mt-5 max-w-xl text-base leading-relaxed text-ink-mute">
				SymphoKart gives every business its own store, on its own address, with GST invoices built
				in. Customers pay through your own payment gateway. We charge one monthly subscription and
				never take a commission.
			</p>
		</div>

		<ul class="stagger mt-12 grid gap-4 sm:grid-cols-3">
			{#each [{ icon: 'storefront', title: 'Your own store', body: 'Your products, orders and customers, seen by no other store.' }, { icon: 'account_balance', title: 'Paid to you directly', body: 'Payments go to your own Razorpay account, never through us.' }, { icon: 'receipt_long', title: 'GST ready', body: 'HSN/SAC codes on products and a tax invoice for every order.' }] as f (f.title)}
				<li class="card p-5">
					<Icon name={f.icon} size={20} class="text-brand-strong" />
					<p class="mt-3 text-sm font-semibold text-ink">{f.title}</p>
					<p class="mt-1 text-ui text-ink-mute">{f.body}</p>
				</li>
			{/each}
		</ul>

		{#if data.devLinks}
			<div class="mt-12 rounded-2xl border border-dashed border-line-2 p-5 text-ui text-ink-mute">
				<p class="eyebrow text-ink-mute">Development</p>
				<p class="mt-2">
					Sympho Admin: <a
						class="link-underline font-mono text-brand-strong"
						href={data.devLinks.admin}
					>
						{data.devLinks.admin}
					</a>
				</p>
				<p class="mt-1">
					A store's admin: <span class="font-mono">{data.devLinks.storeExample}</span>
				</p>
			</div>
		{/if}
	</main>

	<footer class="text-xs text-ink-mute">© {new Date().getFullYear()} SymphoZen Labs</footer>
</div>
