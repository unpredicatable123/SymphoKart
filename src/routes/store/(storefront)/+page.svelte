<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import LotusHero from '$lib/components/storefront/themes/LotusHero.svelte';
	import StudioHero from '$lib/components/storefront/themes/StudioHero.svelte';
	import BazaarHero from '$lib/components/storefront/themes/BazaarHero.svelte';
	import SectionHeading from '$lib/components/storefront/themes/SectionHeading.svelte';
	import CategoryShowcase from '$lib/components/storefront/themes/CategoryShowcase.svelte';
	import StudioManifesto from '$lib/components/storefront/themes/StudioManifesto.svelte';
	import { formatINR } from '$lib/format';
	import { monogram, reveal } from '$lib/storefront/motion';

	/**
	 * Home: each theme's own hero (driven by the banner slides), a strip of the
	 * store's promises, then the sections the merchant switched on (Settings →
	 * Storefront → Home page), each drawn in the theme's style. While a store is unpublished (and not the merchant's preview), or
	 * suspended, visitors see the "getting ready" page instead.
	 */
	let { data } = $props();
	const suspended = $derived(data.store.status === 'suspended');
	const heroTitle = $derived(data.hero?.title || data.store.name);
	const heroButton = $derived(data.hero?.button || 'Shop now');
	const theme = $derived(data.theme);

	/** Product photos from the sections, floating around Bazaar's slides. */
	const collage = $derived(
		data.sections
			.flatMap((s) => ('products' in s ? s.products : []))
			.map((p) => p.image)
			.filter((img, i, all): img is string => !!img && all.indexOf(img) === i)
			.slice(0, 8)
	);
	/** Each theme's page width and the space between sections. */
	const wrap = $derived(
		theme.id === 'studio'
			? 'max-w-[110rem] pt-20 sm:pt-28'
			: theme.id === 'lotus'
				? 'max-w-7xl pt-20 sm:pt-28'
				: 'max-w-7xl pt-14 sm:pt-16'
	);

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

{#snippet promiseIcon(icon: string, cls: string)}
	<span class="grid shrink-0 place-items-center {cls}"><Icon name={icon} size={20} /></span>
{/snippet}

{#if data.open && data.hero}
	{@const hero = data.hero}

	<!-- Hero -->
	{#if theme.id === 'lotus'}
		<LotusHero
			slides={data.slides}
			title={heroTitle}
			subtitle={hero.subtitle}
			button={heroButton}
			storeName={data.store.name}
		/>
	{:else if theme.id === 'studio'}
		<StudioHero
			slides={data.slides}
			title={heroTitle}
			subtitle={hero.subtitle}
			button={heroButton}
			storeName={data.store.name}
			city={data.settings.city}
			productCount={data.productCount}
		/>
	{:else}
		<BazaarHero
			slides={data.slides}
			chips={collage}
			title={heroTitle}
			subtitle={hero.subtitle}
			button={heroButton}
			storeName={data.store.name}
		/>
	{/if}

	<!-- What the store promises -->
	{#if theme.id === 'lotus'}
		<section class="mx-auto max-w-7xl px-4 sm:px-8">
			<ul class="grid grid-cols-2 gap-y-6 border-y border-line py-7 lg:grid-cols-4">
				{#each promises as item, i (item.title)}
					<li class="flex flex-col items-center gap-2 px-3 text-center" use:reveal={i * 70}>
						{@render promiseIcon(
							item.icon,
							'size-11 rounded-full border border-line-2 text-brand-strong'
						)}
						<p class="font-[family-name:var(--sf-display)] text-[17px] text-ink italic">
							{item.title}
						</p>
						<p class="-mt-1 text-xs text-ink-mute">{item.body}</p>
					</li>
				{/each}
			</ul>
		</section>
	{:else if theme.id === 'studio'}
		<section class="mx-auto max-w-[110rem] px-4 sm:px-8">
			<ul class="grid grid-cols-2 border-b border-ink lg:grid-cols-4">
				{#each promises as item, i (item.title)}
					<li
						class="flex gap-3 border-line-2 py-6 pr-4 {i % 2
							? 'border-l pl-4'
							: ''} lg:border-l lg:pl-5 {i === 0 ? 'lg:border-l-0 lg:pl-0' : ''}"
						use:reveal={i * 60}
					>
						<span class="text-[10.5px] font-semibold tracking-[0.2em] text-ink-mute tabular-nums">
							0{i + 1}
						</span>
						<div class="min-w-0">
							<p class="text-[11.5px] font-semibold tracking-[0.16em] text-ink uppercase">
								{item.title}
							</p>
							<p class="mt-1 text-xs text-ink-mute">{item.body}</p>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<section class="mx-auto max-w-7xl px-4 pt-8 sm:px-8">
			<ul class="grid grid-cols-2 gap-3 lg:grid-cols-4">
				{#each promises as item, i (item.title)}
					<li
						class="flex items-center gap-3 rounded-[var(--sf-radius)] px-4 py-4 transition-transform duration-300 hover:-rotate-1"
						style:background={['#efe6f8', '#e8f3da', '#fcf1cc', '#fbe3e9'][i]}
						use:reveal={i * 60}
					>
						{@render promiseIcon(
							item.icon,
							'size-11 rounded-full border-2 border-ink bg-surface text-ink'
						)}
						<div class="min-w-0">
							<p
								class="font-[family-name:var(--sf-display)] text-[17px] leading-tight font-extrabold text-ink"
							>
								{item.title}
							</p>
							<p class="line-clamp-2 text-xs font-medium text-ink-soft sm:truncate">{item.body}</p>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<!-- The merchant's sections -->
	{#each sections as s, si (s.type)}
		{#if s.type === 'about' && theme.id === 'studio'}
			<div class="pt-20 sm:pt-28">
				<StudioManifesto title={s.title} body={s.body} storeName={data.store.name} />
			</div>
		{:else}
			<section class="mx-auto px-4 sm:px-8 {wrap}">
				{#if s.type === 'categories'}
					<SectionHeading
						{theme}
						title={s.title}
						eyebrow={eyebrows.categories!}
						index={si}
						id="categories"
					/>
					<CategoryShowcase {theme} tiles={s.tiles} />
				{:else if s.type === 'about'}
					{@const paras = s.body.split(/\n{2,}/)}
					{#if theme.id === 'lotus'}
						<div class="mx-auto max-w-4xl text-center" use:reveal>
							<p class="font-[family-name:var(--sf-display)] text-lg text-brand-strong italic">
								{s.title}
							</p>
							<blockquote
								class="lotus-quote mt-5 font-[family-name:var(--sf-display)] text-[clamp(1.5rem,3.2vw,2.5rem)] leading-[1.25] font-[330] tracking-[-0.02em] text-balance whitespace-pre-line text-ink"
							>
								{paras[0]}
							</blockquote>
							{#each paras.slice(1) as para, i (i)}
								<p class="mx-auto mt-5 max-w-2xl leading-relaxed whitespace-pre-line text-ink-soft">
									{para}
								</p>
							{/each}
							<p class="mt-8 text-sm text-ink-mute">
								<span class="font-[family-name:var(--sf-display)] text-xl text-ink italic">
									{data.store.name}
								</span>
								{#if data.settings.city}<span class="mx-2">·</span>{data.settings.city}{/if}
							</p>
						</div>
					{:else}
						<div
							class="relative grid gap-8 overflow-hidden rounded-[calc(var(--sf-radius)*1.6)] bg-[#f8e3a0] p-7 sm:p-12 lg:grid-cols-[auto_1fr] lg:gap-14"
							use:reveal
						>
							<span
								class="grid size-28 rotate-[-6deg] place-items-center overflow-hidden rounded-full border-[3px] border-ink {data
									.settings.logoUrl
									? 'bg-white'
									: 'bg-brand'} font-[family-name:var(--sf-display)] text-5xl font-extrabold text-white shadow-[5px_5px_0_0_var(--color-ink)] sm:size-36 sm:text-6xl"
								aria-hidden="true"
							>
								{#if data.settings.logoUrl}
									<img
										src={data.settings.logoUrl}
										alt=""
										loading="lazy"
										class="size-full object-contain p-[18%]"
									/>
								{:else}
									{monogram(data.store.name)}
								{/if}
							</span>
							<div>
								<p class="text-xs font-bold tracking-[0.16em] text-brand-ink uppercase">
									{eyebrows.about}{data.settings.city ? ` · ${data.settings.city}` : ''}
								</p>
								<h2
									class="mt-1 font-[family-name:var(--sf-display)] text-[clamp(1.75rem,3.4vw,2.6rem)] leading-none font-extrabold text-ink"
								>
									{s.title}
								</h2>
								<div class="mt-4 max-w-2xl space-y-3 text-[15.5px] leading-relaxed text-ink-soft">
									{#each paras as para, i (i)}
										<p class="whitespace-pre-line">{para}</p>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				{:else}
					<SectionHeading
						{theme}
						title={s.title}
						eyebrow={eyebrows[s.type]!}
						index={si}
						href={s.type === 'bestsellers'
							? '/products?sort=popular'
							: s.type === 'new' && s.more
								? '/products'
								: null}
					/>
					<ProductGrid products={s.products} {theme} rail eager={si === 0 ? 4 : 0} />
				{/if}
			</section>
		{/if}
	{:else}
		<section class="mx-auto max-w-7xl px-4 pt-16 sm:px-8">
			<EmptyState icon="storefront" title="New products are on the way">
				This store has not added anything yet. Please check back soon.
			</EmptyState>
		</section>
	{/each}

	<!-- Closing band -->
	{#if data.sections.length}
		{#if theme.id === 'lotus'}
			<section class="mx-auto max-w-7xl px-4 pt-24 sm:px-8">
				<a
					href="/products"
					class="group relative block overflow-hidden rounded-[2.5rem] bg-brand-deep px-6 py-14 text-center text-white sm:rounded-full sm:py-16"
					use:reveal
				>
					<span
						class="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_14rem_at_50%_120%,rgb(255_255_255/0.16),transparent_70%)]"
					></span>
					<span
						class="relative block font-[family-name:var(--sf-display)] text-lg text-white/75 italic"
					>
						The whole collection
					</span>
					<span
						class="relative mt-1 block font-[family-name:var(--sf-display)] text-[clamp(1.8rem,4.4vw,3.4rem)] leading-tight font-[330] tracking-[-0.03em]"
					>
						See everything in <em class="font-light">{data.store.name}</em>
					</span>
					<span
						class="relative mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-ink transition-transform duration-300 group-hover:-translate-y-0.5"
					>
						Browse all products
						<Icon
							name="east"
							size={18}
							class="transition-transform duration-300 group-hover:translate-x-1"
						/>
					</span>
				</a>
			</section>
		{:else if theme.id === 'studio'}
			<section class="mx-auto max-w-[110rem] px-4 pt-24 sm:px-8">
				<a
					href="/products"
					class="studio-cta group block border-y border-ink py-8 sm:py-10"
					use:reveal
				>
					<span
						class="flex items-center justify-between gap-6 text-[10.5px] font-semibold tracking-[0.22em] text-ink-mute uppercase transition-colors duration-500 group-hover:text-white/70"
					>
						<span>The whole collection</span>
						<span class="tabular-nums">{data.productCount} products</span>
					</span>
					<span
						class="studio-cta-word mt-3 flex items-center justify-between gap-4 text-ink transition-colors duration-500 group-hover:text-white"
					>
						Shop everything
						<Icon
							name="north_east"
							size={56}
							class="shrink-0 transition-transform duration-500 group-hover:rotate-45"
						/>
					</span>
				</a>
			</section>
		{:else}
			<section class="mx-auto max-w-7xl px-4 pt-16 sm:px-8">
				<a
					href="/products"
					class="group relative block overflow-hidden rounded-[calc(var(--sf-radius)*1.6)] border-2 border-ink bg-brand px-6 py-14 text-center text-white sm:py-16"
					use:reveal
				>
					<span
						class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-[family-name:var(--sf-display)] text-[clamp(7rem,26vw,20rem)] leading-none font-extrabold whitespace-nowrap text-white/10 uppercase transition-transform duration-700 ease-(--ease-spring) group-hover:scale-110"
						aria-hidden="true"
					>
						Shop
					</span>
					<span
						class="relative block font-[family-name:var(--sf-display)] text-[clamp(1.9rem,4.4vw,3.2rem)] leading-none font-extrabold"
					>
						See everything in {data.store.name}
					</span>
					<span class="relative mt-3 block text-white/85">
						Search, filter by price and sort the whole collection.
					</span>
					<span
						class="relative mt-7 inline-flex h-12 items-center gap-2 rounded-full border-2 border-ink bg-[var(--sf-marigold)] px-7 text-sm font-bold text-ink shadow-[4px_4px_0_0_var(--color-ink)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[6px_6px_0_0_var(--color-ink)]"
					>
						Browse all products <Icon name="arrow_forward" size={18} />
					</span>
				</a>
			</section>
		{/if}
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
	/* Lotus: a drop cap opens the story. */
	.lotus-quote::first-letter {
		float: left;
		font-style: italic;
		font-size: 3.2em;
		line-height: 0.8;
		padding: 0.06em 0.1em 0 0;
		color: var(--color-brand-strong);
	}
	/* Studio: the last call fills black from the bottom on hover. */
	.studio-cta {
		background: linear-gradient(var(--color-ink), var(--color-ink)) no-repeat bottom / 100% 0;
		transition:
			background-size 0.6s var(--ease-spring),
			padding 0.6s var(--ease-spring);
	}
	.studio-cta:hover {
		background-size: 100% 100%;
		padding-inline: 1.5rem;
	}
	.studio-cta-word {
		font-family: var(--sf-display);
		font-weight: 760;
		font-stretch: 118%;
		font-size: clamp(2.2rem, 8vw, 7.5rem);
		line-height: 0.9;
		letter-spacing: -0.045em;
		text-transform: uppercase;
	}
</style>
