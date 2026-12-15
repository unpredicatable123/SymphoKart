<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import HeroSlider from '$lib/components/storefront/HeroSlider.svelte';
	import { formatINR } from '$lib/format';
	import { monogram, reveal } from '$lib/storefront/motion';

	/**
	 * Home: the hero in the theme's style, a strip of the store's promises,
	 * then the sections the merchant switched on (Settings → Storefront → Home
	 * page). While a store is unpublished (and not the merchant's preview), or
	 * suspended, visitors see the "getting ready" page instead.
	 */
	let { data } = $props();
	const suspended = $derived(data.store.status === 'suspended');
	const heroTitle = $derived(data.hero?.title || data.store.name);
	const heroButton = $derived(data.hero?.button || 'Shop now');
	const theme = $derived(data.theme);

	/** Product photos from the sections, for a hero without a banner photo. */
	const collage = $derived(
		data.sections
			.flatMap((s) => ('products' in s ? s.products : []))
			.filter((p, i, all) => p.image && all.findIndex((x) => x.slug === p.slug) === i)
			.slice(0, 4)
	);
	const hasCategories = $derived(data.sections.some((s) => s.type === 'categories'));

	/**
	 * The sections to show. A product section whose products all appeared in an
	 * earlier section is left out, so a small catalogue does not show the same
	 * product three times (featured, new arrivals, best sellers).
	 */
	const sections = $derived.by(() => {
		const seen = new Set<string>();
		return data.sections.filter((s) => {
			if (!('products' in s)) return true;
			const fresh = s.products.some((p) => !seen.has(p.slug));
			for (const p of s.products) seen.add(p.slug);
			return fresh;
		});
	});

	const promises = $derived([
		data.settings.shippingFeePaise === 0
			? { icon: 'local_shipping', title: 'Free delivery', body: 'On every order' }
			: data.settings.freeShippingOverPaise != null
				? {
						icon: 'local_shipping',
						title: 'Free delivery',
						body: `On orders over ${formatINR(data.settings.freeShippingOverPaise)}`
					}
				: { icon: 'local_shipping', title: 'Delivered to you', body: 'Tracked from our door' },
		{ icon: 'lock', title: 'Secure payment', body: 'UPI, cards and netbanking' },
		{
			icon: 'receipt_long',
			title: data.settings.gstRegistered ? 'GST invoice' : 'Proper invoice',
			body: 'With every order'
		},
		data.settings.returnWindowDays
			? {
					icon: 'autorenew',
					title: 'Easy returns',
					body: `Within ${data.settings.returnWindowDays} days of delivery`
				}
			: { icon: 'support_agent', title: 'Here to help', body: 'Real people, quick replies' }
	] as { icon: string; title: string; body: string }[]);

	const eyebrows: Record<string, string> = {
		featured: 'Handpicked',
		categories: 'Explore',
		new: 'Just in',
		bestsellers: 'Most loved',
		about: 'Our story'
	};
</script>

<svelte:head>
	<title>{data.store.name}</title>
	{#if !data.open || data.preview}<meta name="robots" content="noindex" />{/if}
	{#if data.open && data.hero?.subtitle}<meta
			name="description"
			content={data.hero.subtitle}
		/>{/if}
</svelte:head>

{#snippet primaryButton(label: string, light = false)}
	<a
		href="/products"
		class="group inline-flex h-12 items-center gap-2 rounded-[var(--sf-radius-sm)] px-6 text-[15px] font-semibold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg {light
			? 'bg-white text-ink hover:bg-white'
			: 'bg-brand text-white hover:bg-brand-mid'}"
	>
		{label}
		<Icon
			name="arrow_forward"
			size={19}
			class="transition-transform duration-300 group-hover:translate-x-1"
		/>
	</a>
{/snippet}

{#snippet secondaryButton(light = false)}
	{#if hasCategories}
		<a
			href="#categories"
			class="inline-flex h-12 items-center rounded-[var(--sf-radius-sm)] border px-6 text-[15px] font-semibold transition-colors duration-200 {light
				? 'border-white/40 text-white hover:bg-white/10'
				: 'border-line-2 bg-surface text-ink hover:border-ink-faint'}"
		>
			Browse categories
		</a>
	{/if}
{/snippet}

{#snippet collageTiles(cls: string)}
	<div class="grid grid-cols-2 gap-3 sm:gap-4 {cls}">
		{#each collage as p, i (p.slug)}
			<a
				href="/products/{p.slug}"
				class="sf-hero-in group relative overflow-hidden rounded-[var(--sf-radius)] bg-surface-2 shadow-sm {collage.length ===
					3 && i === 0
					? 'row-span-2'
					: 'aspect-square'} {i % 2 === 1 ? 'translate-y-6' : ''}"
				style="--d: {200 + i * 110}ms"
			>
				<img
					src={p.image}
					alt={p.name}
					class="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
					fetchpriority={i === 0 ? 'high' : 'auto'}
				/>
				<span
					class="absolute inset-x-2 bottom-2 truncate rounded-[var(--sf-radius-sm)] bg-surface/90 px-2.5 py-1.5 text-xs font-medium text-ink opacity-0 backdrop-blur transition-opacity duration-300 group-hover:opacity-100"
				>
					{p.name}
				</span>
			</a>
		{/each}
	</div>
{/snippet}

{#snippet monogramTile(cls: string)}
	<div
		class="sf-hero-in grid aspect-square place-items-center rounded-[var(--sf-radius)] bg-brand text-[clamp(4rem,12vw,8rem)] font-semibold tracking-[-0.05em] text-white shadow-lg {cls}"
		style="--d: 200ms"
		aria-hidden="true"
	>
		{monogram(data.store.name)}
	</div>
{/snippet}

{#snippet heading(type: string, title: string, href: string | null, id?: string)}
	<div class="mb-7 flex scroll-mt-28 items-end justify-between gap-4" {id} use:reveal>
		<div>
			{#if theme.headings === 'eyebrow'}
				<p class="mb-1.5 text-xs font-semibold tracking-[0.14em] text-brand-strong uppercase">
					{eyebrows[type]}
				</p>
			{/if}
			<h2
				class="text-[clamp(1.4rem,2.6vw,2rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
			>
				{title}
			</h2>
		</div>
		{#if href}
			<a
				{href}
				class="group inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-strong"
			>
				View all
				<Icon
					name="arrow_forward"
					size={17}
					class="transition-transform duration-300 group-hover:translate-x-1"
				/>
			</a>
		{/if}
	</div>
{/snippet}

{#if data.open && data.hero}
	{@const hero = data.hero}
	{@const subtitle = hero.subtitle}

	<!-- Hero -->
	{#if data.slides.length}
		<HeroSlider slides={data.slides} {theme} storeName={data.store.name} />
	{:else if theme.hero === 'banner'}
		<section class="relative overflow-hidden bg-brand text-white">
			<div
				class="sf-dots pointer-events-none absolute inset-0 opacity-[0.14]"
				aria-hidden="true"
			></div>
			<div
				class="pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full bg-white/10 blur-3xl"
				aria-hidden="true"
			></div>
			<div
				class="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:py-20"
			>
				<div>
					<p
						class="sf-hero-in inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide backdrop-blur"
						style="--d: 0ms"
					>
						<Icon name="bolt" size={15} filled /> New in store
					</p>
					<h1
						class="sf-hero-in mt-5 text-[clamp(2.2rem,5.5vw,4rem)] leading-[1.02] font-semibold tracking-[-0.04em]"
						style="--d: 80ms"
					>
						{heroTitle}
					</h1>
					<p class="sf-hero-in mt-5 max-w-xl text-lg text-white/85" style="--d: 160ms">
						{subtitle || 'Shop our latest products, delivered to your door.'}
					</p>
					<div class="sf-hero-in mt-8 flex flex-wrap gap-3" style="--d: 240ms">
						{@render primaryButton(heroButton, true)}
						{@render secondaryButton(true)}
					</div>
				</div>
				{#if hero.image}
					<div class="sf-hero-in relative" style="--d: 180ms">
						<img
							src={hero.image}
							alt=""
							class="aspect-[4/3] w-full rounded-[var(--sf-radius)] object-cover shadow-2xl ring-1 ring-white/20"
							fetchpriority="high"
						/>
					</div>
				{:else if collage.length >= 2}
					{@render collageTiles('pb-6')}
				{:else}
					{@render monogramTile('mx-auto w-full max-w-sm bg-white/15 ring-1 ring-white/20')}
				{/if}
			</div>
		</section>
	{:else if theme.hero === 'type'}
		{#if hero.image}
			<section class="relative isolate overflow-hidden bg-ink text-white">
				<img
					src={hero.image}
					alt=""
					class="sf-kenburns absolute inset-0 -z-10 size-full object-cover"
					fetchpriority="high"
				/>
				<div
					class="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/30 to-black/10"
				></div>
				<div
					class="mx-auto flex min-h-[min(78vh,720px)] max-w-7xl flex-col justify-end px-4 pt-32 pb-14 sm:px-8 sm:pb-20"
				>
					<p
						class="sf-hero-in text-xs font-semibold tracking-[0.2em] text-white/80 uppercase"
						style="--d: 0ms"
					>
						{data.store.name}
					</p>
					<h1
						class="sf-hero-in mt-4 max-w-4xl text-[clamp(2.5rem,7vw,5.5rem)] leading-[0.98] font-semibold tracking-[-0.045em]"
						style="--d: 90ms"
					>
						{heroTitle}
					</h1>
					<div
						class="sf-hero-in mt-6 flex flex-wrap items-end justify-between gap-6"
						style="--d: 180ms"
					>
						<p class="max-w-md text-lg text-white/85">
							{subtitle || 'New arrivals and favourites, chosen with care.'}
						</p>
						{@render primaryButton(heroButton, true)}
					</div>
				</div>
			</section>
		{:else}
			<section class="mx-auto max-w-7xl px-4 pt-16 pb-4 text-center sm:px-8 sm:pt-24">
				<p
					class="sf-hero-in text-xs font-semibold tracking-[0.2em] text-ink-mute uppercase"
					style="--d: 0ms"
				>
					Welcome to {data.store.name}
				</p>
				<h1
					class="sf-hero-in mx-auto mt-5 max-w-4xl text-[clamp(2.5rem,7.5vw,5.5rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-ink"
					style="--d: 90ms"
				>
					{heroTitle}
				</h1>
				<p class="sf-hero-in mx-auto mt-6 max-w-md text-lg text-ink-mute" style="--d: 180ms">
					{subtitle || 'New arrivals and favourites, chosen with care.'}
				</p>
				<div class="sf-hero-in mt-9 flex justify-center gap-3" style="--d: 260ms">
					{@render primaryButton(heroButton)}
				</div>
				{#if collage.length >= 3}
					<div class="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
						{#each collage as p, i (p.slug)}
							<a
								href="/products/{p.slug}"
								class="sf-hero-in group relative aspect-[4/5] overflow-hidden rounded-[var(--sf-radius)] bg-surface-2 {i %
									2 ===
								1
									? 'sm:translate-y-8'
									: ''}"
								style="--d: {300 + i * 90}ms"
							>
								<img
									src={p.image}
									alt={p.name}
									class="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
								/>
							</a>
						{/each}
					</div>
				{/if}
			</section>
		{/if}
	{:else}
		<section class="relative overflow-hidden">
			<div
				class="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,var(--color-brand-soft),transparent_70%)]"
				aria-hidden="true"
			></div>
			<div
				class="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-14 sm:px-8 lg:grid-cols-2 lg:pt-16 lg:pb-20"
			>
				<div>
					<p
						class="sf-hero-in inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand-soft px-3.5 py-1.5 text-xs font-semibold text-brand-ink"
						style="--d: 0ms"
					>
						<span class="size-1.5 rounded-full bg-brand"></span>
						Welcome to {data.store.name}
					</p>
					<h1
						class="sf-hero-in mt-5 text-[clamp(2.25rem,5.2vw,3.9rem)] leading-[1.03] font-semibold tracking-[-0.04em] text-ink"
						style="--d: 80ms"
					>
						{heroTitle}
					</h1>
					<p class="sf-hero-in mt-5 max-w-lg text-lg text-ink-mute" style="--d: 160ms">
						{subtitle || 'Browse our products and order online in a few taps.'}
					</p>
					<div class="sf-hero-in mt-8 flex flex-wrap gap-3" style="--d: 240ms">
						{@render primaryButton(heroButton)}
						{@render secondaryButton()}
					</div>
				</div>
				{#if hero.image}
					<div class="sf-hero-in relative" style="--d: 160ms">
						<img
							src={hero.image}
							alt=""
							class="aspect-[4/3] w-full rounded-[var(--sf-radius)] object-cover shadow-[0_30px_60px_-30px_rgb(18_22_20/0.45)]"
							fetchpriority="high"
						/>
						<div
							class="sf-float absolute -bottom-5 left-5 hidden items-center gap-3 rounded-[var(--sf-radius-sm)] border border-line bg-surface/95 px-4 py-3 shadow-lg backdrop-blur sm:flex"
						>
							<span class="grid size-9 place-items-center rounded-full bg-brand-soft">
								<Icon name={promises[0]!.icon} size={19} class="text-brand-strong" />
							</span>
							<div>
								<p class="text-sm font-semibold text-ink">{promises[0]!.title}</p>
								<p class="text-xs text-ink-mute">{promises[0]!.body}</p>
							</div>
						</div>
					</div>
				{:else if collage.length >= 2}
					{@render collageTiles('pb-6')}
				{:else}
					{@render monogramTile('mx-auto w-full max-w-sm')}
				{/if}
			</div>
		</section>
	{/if}

	<!-- What the store promises -->
	<section class="border-y border-line bg-surface">
		<ul
			class="mx-auto grid max-w-7xl grid-cols-2 divide-line px-4 sm:px-8 lg:grid-cols-4 lg:divide-x"
		>
			{#each promises as item, i (item.title)}
				<li class="flex items-center gap-3.5 py-5 lg:justify-center lg:px-4" use:reveal={i * 60}>
					<span
						class="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-strong"
					>
						<Icon name={item.icon} size={21} />
					</span>
					<div class="min-w-0">
						<p class="text-sm font-semibold text-ink">{item.title}</p>
						<p class="truncate text-xs text-ink-mute">{item.body}</p>
					</div>
				</li>
			{/each}
		</ul>
	</section>

	<!-- The merchant's sections -->
	{#each sections as s, si (s.type)}
		<section class="mx-auto max-w-7xl px-4 pt-16 sm:px-8 sm:pt-20">
			{#if s.type === 'categories'}
				{@const n = s.tiles.length}
				{@render heading(s.type, s.title, null, 'categories')}
				<ul
					class="grid gap-3 sm:gap-5 {n === 1
						? 'grid-cols-1'
						: n === 2
							? 'grid-cols-2'
							: n === 3
								? 'grid-cols-2 md:grid-cols-3'
								: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'}"
				>
					{#each s.tiles as c, i (c.id)}
						<li
							class={n === 3 && i === 0 ? 'col-span-2 md:col-span-1' : ''}
							use:reveal={(i % 4) * 70}
						>
							<a
								href="/products?category={c.slug}"
								class="group relative block overflow-hidden rounded-[var(--sf-radius)] bg-surface-2 {n ===
								1
									? 'aspect-[16/7] sm:aspect-[3/1]'
									: n === 2
										? 'aspect-[4/5] sm:aspect-[16/10]'
										: n === 3 && i === 0
											? 'aspect-[16/9] md:aspect-[4/5]'
											: 'aspect-[4/5]'}"
							>
								{#if c.image}
									<img
										src={c.image}
										alt=""
										loading="lazy"
										class="absolute inset-0 size-full object-cover transition-transform duration-700 ease-(--ease-spring) group-hover:scale-[1.07]"
									/>
								{:else}
									<div
										class="absolute inset-0 grid place-items-center bg-gradient-to-br from-brand-soft to-surface-2 text-brand-strong/50"
									>
										<Icon name="category" size={44} />
									</div>
								{/if}
								<div
									class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent transition-opacity duration-500 group-hover:opacity-90"
								></div>
								<div
									class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5"
								>
									<div class="min-w-0 text-white">
										<p class="truncate text-lg font-semibold tracking-[-0.02em] sm:text-xl">
											{c.name}
										</p>
										<p class="text-xs text-white/80 tabular-nums">
											{c.count} product{c.count === 1 ? '' : 's'}
										</p>
									</div>
									<span
										class="grid size-10 shrink-0 translate-x-2 place-items-center rounded-full bg-white text-ink opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
									>
										<Icon name="arrow_forward" size={19} />
									</span>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{:else if s.type === 'about'}
				<div
					class="grid overflow-hidden rounded-[var(--sf-radius)] border border-line bg-surface lg:grid-cols-[0.9fr_1.1fr]"
					use:reveal
				>
					<div
						class="relative grid min-h-56 place-items-center overflow-hidden bg-brand p-10 text-white"
					>
						<div class="sf-dots pointer-events-none absolute inset-0 opacity-[0.12]"></div>
						<div class="relative text-center">
							<span
								class="mx-auto grid size-20 place-items-center rounded-[var(--sf-radius)] bg-white/15 text-3xl font-semibold ring-1 ring-white/25"
							>
								{monogram(data.store.name)}
							</span>
							<p class="mt-4 text-xl font-semibold tracking-[-0.02em]">{data.store.name}</p>
							{#if data.settings.city}
								<p class="mt-1 text-sm text-white/75">{data.settings.city}</p>
							{/if}
						</div>
					</div>
					<div class="p-7 sm:p-10 lg:p-14">
						{#if theme.headings === 'eyebrow'}
							<p class="mb-2 text-xs font-semibold tracking-[0.14em] text-brand-strong uppercase">
								{eyebrows.about}
							</p>
						{/if}
						<h2
							class="text-[clamp(1.4rem,2.6vw,2rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
						>
							{s.title}
						</h2>
						<div class="mt-5 space-y-4 text-[15.5px] leading-relaxed text-ink-soft">
							{#each s.body.split(/\n{2,}/) as para, i (i)}
								<p class="whitespace-pre-line">{para}</p>
							{/each}
						</div>
					</div>
				</div>
			{:else}
				{@render heading(
					s.type,
					s.title,
					s.type === 'bestsellers'
						? '/products?sort=popular'
						: s.type === 'new' && s.more
							? '/products'
							: null
				)}
				<ProductGrid products={s.products} {theme} rail eager={si === 0 ? 4 : 0} />
			{/if}
		</section>
	{:else}
		<section class="mx-auto max-w-7xl px-4 pt-16 sm:px-8">
			<EmptyState icon="storefront" title="New products are on the way">
				This store has not added anything yet. Please check back soon.
			</EmptyState>
		</section>
	{/each}

	<!-- Closing band -->
	{#if data.sections.length}
		<section class="mx-auto max-w-7xl px-4 pt-20 sm:px-8">
			<div
				class="relative overflow-hidden rounded-[var(--sf-radius)] bg-brand-deep px-6 py-12 text-center text-white sm:px-12 sm:py-16"
				use:reveal
			>
				<div class="sf-dots pointer-events-none absolute inset-0 opacity-[0.1]"></div>
				<div class="relative">
					<h2 class="text-[clamp(1.6rem,3.4vw,2.5rem)] font-semibold tracking-[-0.03em]">
						See everything in {data.store.name}
					</h2>
					<p class="mx-auto mt-3 max-w-md text-white/80">
						Search, filter by price and sort the whole collection.
					</p>
					<div class="mt-7 flex justify-center">
						{@render primaryButton('Browse all products', true)}
					</div>
				</div>
			</div>
		</section>
	{/if}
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

<style>
	/* Hero pieces arrive one after another (--d is each one's delay). */
	:global(.sf-hero-in) {
		animation: sf-hero-in 0.9s var(--ease-spring) both;
		animation-delay: var(--d, 0ms);
	}
	@keyframes sf-hero-in {
		from {
			opacity: 0;
			transform: translateY(26px);
			filter: blur(4px);
		}
	}

	/* A slow push-in on full-bleed hero photos. */
	.sf-kenburns {
		animation: sf-kenburns 18s ease-out both;
	}
	@keyframes sf-kenburns {
		from {
			transform: scale(1.12);
		}
	}

	.sf-float {
		animation: sf-float 6s ease-in-out infinite;
	}
	@keyframes sf-float {
		50% {
			transform: translateY(-6px);
		}
	}

	:global(.sf-dots) {
		background-image: radial-gradient(currentColor 1px, transparent 1.4px);
		background-size: 18px 18px;
	}
</style>
