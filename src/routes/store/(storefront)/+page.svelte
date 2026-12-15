<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';

	/**
	 * Home: the hero in the theme's style, then the sections the merchant
	 * switched on (Settings → Storefront → Home page). While a store is
	 * unpublished (and not the merchant's preview), or suspended, visitors see
	 * the "getting ready" page instead.
	 */
	let { data } = $props();
	const suspended = $derived(data.store.status === 'suspended');
	const heroTitle = $derived(data.hero?.title || data.store.name);
	const heroButton = $derived(data.hero?.button || 'Shop now');
	const width = $derived(data.theme.columns === 3 ? 'max-w-6xl' : 'max-w-7xl');
</script>

<svelte:head>
	<title>{data.store.name}</title>
	{#if !data.open || data.preview}<meta name="robots" content="noindex" />{/if}
	{#if data.open && data.hero?.subtitle}<meta
			name="description"
			content={data.hero.subtitle}
		/>{/if}
</svelte:head>

{#if data.open && data.hero}
	{@const theme = data.theme}
	{@const hero = data.hero}
	{#if theme.hero === 'banner'}
		<section class="relative overflow-hidden bg-brand text-white">
			{#if hero.image}
				<img
					src={hero.image}
					alt=""
					class="absolute inset-0 size-full object-cover"
					fetchpriority="high"
				/>
				<div class="absolute inset-0 bg-brand-deep/70"></div>
			{/if}
			<div class="relative mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-20">
				<h1
					class="max-w-2xl text-[clamp(1.9rem,5vw,3rem)] leading-tight font-semibold tracking-[-0.03em]"
				>
					{heroTitle}
				</h1>
				<p class="mt-3 max-w-xl text-white/85">
					{hero.subtitle || 'Shop our latest products, delivered to your door.'}
				</p>
				<a
					href="/products"
					class="interactive mt-6 inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-5 text-sm font-semibold text-brand-ink hover:bg-white/90"
				>
					{heroButton}
					<Icon name="arrow_forward" size={18} />
				</a>
			</div>
		</section>
	{:else if theme.hero === 'type'}
		<section class="mx-auto max-w-6xl px-4 pt-16 pb-6 text-center sm:px-8 sm:pt-24">
			<h1
				class="text-[clamp(2.2rem,7vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-ink"
			>
				{heroTitle}
			</h1>
			<p class="mx-auto mt-4 max-w-md text-ink-mute">
				{hero.subtitle || 'New arrivals and favourites, chosen with care.'}
			</p>
			<div class="mt-7">
				<Button href="/products" size="lg" trailingIcon="arrow_forward">{heroButton}</Button>
			</div>
			{#if hero.image}
				<img
					src={hero.image}
					alt=""
					class="mt-12 aspect-[21/9] w-full rounded-2xl object-cover"
					fetchpriority="high"
				/>
			{/if}
		</section>
	{:else}
		<section class="mx-auto max-w-7xl px-4 pt-6 sm:px-8">
			<div
				class="grid overflow-hidden rounded-3xl border border-line bg-surface shadow-sm {hero.image
					? 'md:grid-cols-2'
					: ''}"
			>
				<div class="px-6 py-10 sm:px-10 sm:py-14">
					<p class="text-sm font-medium text-brand-strong">Welcome</p>
					<h1
						class="mt-1 text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
					>
						{heroTitle}
					</h1>
					<p class="mt-2 max-w-lg text-ink-mute">
						{hero.subtitle || 'Browse our products and order online in a few taps.'}
					</p>
					<div class="mt-6">
						<Button href="/products" size="lg" trailingIcon="arrow_forward">{heroButton}</Button>
					</div>
				</div>
				{#if hero.image}
					<img
						src={hero.image}
						alt=""
						class="aspect-[4/3] size-full object-cover md:aspect-auto"
						fetchpriority="high"
					/>
				{/if}
			</div>
		</section>
	{/if}

	{#each data.sections as s (s.type)}
		<section class="mx-auto px-4 pt-12 sm:px-8 {width}">
			<div class="mb-5 flex items-end justify-between gap-4">
				<h2 class="text-xl font-semibold tracking-[-0.02em] text-ink">{s.title}</h2>
				{#if s.type === 'new' && s.more}
					<a href="/products" class="text-sm font-medium text-brand-strong hover:underline">
						View all
					</a>
				{:else if s.type === 'bestsellers'}
					<a
						href="/products?sort=popular"
						class="text-sm font-medium text-brand-strong hover:underline"
					>
						View all
					</a>
				{/if}
			</div>
			{#if s.type === 'categories'}
				<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
					{#each s.tiles as c (c.id)}
						<li>
							<a
								href="/products?category={c.slug}"
								class="group interactive block overflow-hidden rounded-2xl border border-line bg-surface hover:border-brand"
							>
								<div class="aspect-[4/3] bg-surface-2">
									{#if c.image}
										<img
											src={c.image}
											alt=""
											loading="lazy"
											class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
										/>
									{:else}
										<div class="grid size-full place-items-center text-ink-faint">
											<Icon name="category" size={28} />
										</div>
									{/if}
								</div>
								<div class="flex items-baseline justify-between gap-2 px-3.5 py-3">
									<span class="truncate font-medium text-ink">{c.name}</span>
									<span class="shrink-0 text-xs text-ink-mute tabular-nums">{c.count}</span>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{:else if s.type === 'about'}
				<div
					class="max-w-3xl rounded-2xl border border-line bg-surface p-6 text-ink-soft shadow-sm sm:p-8"
				>
					{#each s.body.split(/\n{2,}/) as para, i (i)}
						<p class="leading-relaxed whitespace-pre-line [&+p]:mt-4">{para}</p>
					{/each}
				</div>
			{:else}
				<ProductGrid products={s.products} {theme} />
			{/if}
		</section>
	{:else}
		<section class="mx-auto px-4 pt-12 sm:px-8 {width}">
			<EmptyState icon="storefront" title="New products are on the way">
				This store has not added anything yet. Please check back soon.
			</EmptyState>
		</section>
	{/each}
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
