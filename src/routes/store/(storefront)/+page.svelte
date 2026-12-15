<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';

	/**
	 * Home. While a store is unpublished (and not the merchant's preview), or
	 * suspended, visitors see the "getting ready" page instead.
	 */
	let { data } = $props();
	const suspended = $derived(data.store.status === 'suspended');
</script>

<svelte:head>
	<title>{data.store.name}</title>
	{#if !data.open || data.preview}<meta name="robots" content="noindex" />{/if}
</svelte:head>

{#if data.open}
	{@const theme = data.theme}
	{#if theme.hero === 'banner'}
		<section class="bg-brand text-white">
			<div class="mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-16">
				<h1
					class="max-w-2xl text-[clamp(1.9rem,5vw,3rem)] leading-tight font-semibold tracking-[-0.03em]"
				>
					{data.store.name}
				</h1>
				<p class="mt-3 max-w-xl text-white/85">Shop our latest products, delivered to your door.</p>
				<a
					href="/products"
					class="interactive mt-6 inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-5 text-sm font-semibold text-brand-ink hover:bg-white/90"
				>
					Shop now <Icon name="arrow_forward" size={18} />
				</a>
			</div>
		</section>
		{#if data.categories.length}
			<div class="mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pt-8 sm:px-8">
				{#each data.categories as c (c.id)}
					<a
						href="/products?category={c.slug}"
						class="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm text-ink-soft hover:border-brand hover:text-brand-strong"
					>
						{c.name}
					</a>
				{/each}
			</div>
		{/if}
	{:else if theme.hero === 'type'}
		<section class="mx-auto max-w-6xl px-4 pt-16 pb-10 text-center sm:px-8 sm:pt-24">
			<h1
				class="text-[clamp(2.2rem,7vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-ink"
			>
				{data.store.name}
			</h1>
			<p class="mx-auto mt-4 max-w-md text-ink-mute">
				New arrivals and favourites, chosen with care.
			</p>
			<div class="mt-7">
				<Button href="/products" size="lg" trailingIcon="arrow_forward">Shop all</Button>
			</div>
		</section>
	{:else}
		<section class="mx-auto max-w-7xl px-4 pt-6 sm:px-8">
			<div class="rounded-3xl border border-line bg-surface px-6 py-10 shadow-sm sm:px-10 sm:py-14">
				<p class="text-sm font-medium text-brand-strong">Welcome</p>
				<h1
					class="mt-1 text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
				>
					{data.store.name}
				</h1>
				<p class="mt-2 max-w-lg text-ink-mute">
					Browse our products and order online in a few taps.
				</p>
				<div class="mt-6">
					<Button href="/products" size="lg" trailingIcon="arrow_forward">Shop all products</Button>
				</div>
			</div>
		</section>
	{/if}

	<section class="mx-auto px-4 pt-10 sm:px-8 {theme.columns === 3 ? 'max-w-6xl' : 'max-w-7xl'}">
		<div class="mb-5 flex items-end justify-between gap-4">
			<h2 class="text-xl font-semibold tracking-[-0.02em] text-ink">Latest products</h2>
			{#if data.total > data.products.length}
				<a href="/products" class="text-sm font-medium text-brand-strong hover:underline">
					View all {data.total}
				</a>
			{/if}
		</div>
		{#if data.products.length}
			<ProductGrid products={data.products} {theme} />
		{:else}
			<EmptyState icon="storefront" title="New products are on the way">
				This store has not added anything yet. Please check back soon.
			</EmptyState>
		{/if}
	</section>
{:else}
	<main
		id="main-content"
		class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center"
	>
		<span
			class="grid size-14 place-items-center rounded-2xl border border-line bg-surface shadow-sm"
		>
			<Icon name={suspended ? 'storefront' : 'construction'} size={26} class="text-brand-strong" />
		</span>
		<div class="reveal">
			<h1
				class="text-[clamp(1.75rem,8vw,2.3rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
			>
				{data.store.name}
			</h1>
			<p class="mt-3 text-sm leading-relaxed text-ink-mute">
				{#if suspended}
					This store is not available right now.
				{:else}
					This store is getting ready. Please check back soon.
				{/if}
			</p>
		</div>
		<p class="text-xs text-ink-mute">
			Powered by Sympho<span class="text-brand-strong">Kart</span>
		</p>
	</main>
{/if}
