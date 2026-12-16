<script lang="ts">
	import { goto, afterNavigate } from '$app/navigation';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import { formatINR, formatNumber } from '$lib/format';
	import { absolute } from '$lib/storefront/seo';
	import { activeFilterCount, browseQuery, SORTS, type Browse } from '$lib/storefront/browse';

	/**
	 * Products and search. Categories are one tap away in a row of pills; price,
	 * stock and sale filters sit in a sidebar on desktop and a drawer on phones.
	 * Every filter lives in the URL, so a filtered page can be shared.
	 */
	let { data } = $props();
	const b = $derived(data.browse);
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const title = $derived(
		b.q ? `Results for “${b.q}”` : data.category ? data.category.name : 'All products'
	);
	const filterCount = $derived(activeFilterCount(b));
	/** The full list and each category belong in search engines; searches and filtered views do not. */
	const indexable = $derived(
		!b.q && b.sort === 'new' && b.page === 1 && filterCount === (data.category ? 1 : 0)
	);
	let drawerOpen = $state(false);

	// The sidebar leaves less room, so the grid never goes past four columns.
	const gridTheme = $derived({
		...data.theme,
		columns: Math.min(data.theme.columns, 4) as 3 | 4
	});

	const href = (change: Partial<Browse>) => `/products${browseQuery({ ...b, page: 1, ...change })}`;
	const rupees = (p: number | null) => (p == null ? '' : String(p / 100));
	const nav = (url: string) => goto(url, { keepFocus: true, noScroll: true });

	/** Active filters as removable chips. */
	const chips = $derived(
		[
			data.category && { label: data.category.name, href: href({ category: '' }) },
			(b.minPaise != null || b.maxPaise != null) && {
				label:
					b.minPaise != null && b.maxPaise != null
						? `${formatINR(b.minPaise)} – ${formatINR(b.maxPaise)}`
						: b.minPaise != null
							? `From ${formatINR(b.minPaise)}`
							: `Up to ${formatINR(b.maxPaise!)}`,
				href: href({ minPaise: null, maxPaise: null })
			},
			b.inStock && { label: 'In stock', href: href({ inStock: false }) },
			b.onSale && { label: 'On sale', href: href({ onSale: false }) }
		].filter(Boolean) as { label: string; href: string }[]
	);
	const clearHref = $derived(`/products${browseQuery({ q: b.q, sort: b.sort })}`);

	function apply(e: SubmitEvent) {
		e.preventDefault();
		const f = new FormData(e.currentTarget as HTMLFormElement);
		const params = new URLSearchParams();
		for (const [k, v] of f) if (typeof v === 'string' && v.trim()) params.set(k, v.trim());
		drawerOpen = false;
		nav(`/products${params.size ? `?${params}` : ''}`);
	}

	/** Pages to link: the first, the last and two either side of the current one. */
	const pageList = $derived.by(() => {
		const out: (number | null)[] = [];
		for (let n = 1; n <= pages; n++) {
			if (n === 1 || n === pages || Math.abs(n - b.page) <= 1) out.push(n);
			else if (out[out.length - 1] !== null) out.push(null);
		}
		return out;
	});
	const pageHref = (n: number) => `/products${browseQuery({ ...b, page: n })}`;

	// The drawer locks the page behind it and closes on Escape or navigation.
	$effect(() => {
		document.documentElement.style.overflow = drawerOpen ? 'hidden' : '';
		return () => {
			document.documentElement.style.overflow = '';
		};
	});
	afterNavigate(() => (drawerOpen = false));
</script>

<svelte:head>
	<title>{title} · {data.store.name}</title>
	{#if !indexable}
		<meta name="robots" content="noindex" />
	{:else}
		<meta
			name="description"
			content="{data.category ? `${data.category.name} at` : 'Everything on sale at'} {data.store
				.name}: {data.total === 1
				? '1 product'
				: `${formatNumber(data.total)} products`} to buy online."
		/>
		<link
			rel="canonical"
			href={absolute(
				data.siteBase,
				`/products${data.category ? `?category=${encodeURIComponent(data.category.slug)}` : ''}`
			)}
		/>
	{/if}
</svelte:head>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (drawerOpen = false)} />

{#snippet filterForm(idPrefix: string)}
	<form method="GET" action="/products" onsubmit={apply} class="space-y-7">
		{#if b.q}<input type="hidden" name="q" value={b.q} />{/if}
		{#if b.category}<input type="hidden" name="category" value={b.category} />{/if}
		{#if b.sort !== 'new'}<input type="hidden" name="sort" value={b.sort} />{/if}

		{#if data.categories.length}
			<div>
				<p class="mb-3 text-xs font-semibold tracking-[0.12em] text-ink-mute uppercase">Category</p>
				<ul class="space-y-0.5">
					<li>
						<a
							href={href({ category: '' })}
							class="flex items-center justify-between rounded-[var(--sf-radius-sm)] px-3 py-2 text-sm transition-colors {!b.category
								? 'bg-brand-soft font-semibold text-brand-ink'
								: 'text-ink-soft hover:bg-surface-2 hover:text-ink'}"
						>
							All categories
							{#if !b.category}<Icon name="check" size={17} />{/if}
						</a>
					</li>
					{#each data.categories as c (c.id)}
						{@const on = b.category === c.slug}
						<li>
							<a
								href={href({ category: c.slug })}
								class="flex items-center justify-between rounded-[var(--sf-radius-sm)] px-3 py-2 text-sm transition-colors {on
									? 'bg-brand-soft font-semibold text-brand-ink'
									: 'text-ink-soft hover:bg-surface-2 hover:text-ink'}"
							>
								<span class="truncate">{c.name}</span>
								{#if on}<Icon name="check" size={17} />{/if}
							</a>
						</li>
					{/each}
				</ul>
			</div>
		{/if}

		<fieldset>
			<legend class="mb-3 text-xs font-semibold tracking-[0.12em] text-ink-mute uppercase">
				Price
			</legend>
			<div class="flex items-center gap-2">
				<label class="relative min-w-0 flex-1">
					<span class="sr-only">Minimum price in rupees</span>
					<span
						class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-mute"
					>
						₹
					</span>
					<input
						id="{idPrefix}-min"
						name="min"
						inputmode="decimal"
						placeholder="Min"
						value={rupees(b.minPaise)}
						class="h-11 w-full rounded-[var(--sf-radius-sm)] border border-line-2 bg-surface pr-2 pl-7 text-sm text-ink focus:border-brand focus:ring-0"
					/>
				</label>
				<span class="text-ink-faint">–</span>
				<label class="relative min-w-0 flex-1">
					<span class="sr-only">Maximum price in rupees</span>
					<span
						class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-mute"
					>
						₹
					</span>
					<input
						id="{idPrefix}-max"
						name="max"
						inputmode="decimal"
						placeholder="Max"
						value={rupees(b.maxPaise)}
						class="h-11 w-full rounded-[var(--sf-radius-sm)] border border-line-2 bg-surface pr-2 pl-7 text-sm text-ink focus:border-brand focus:ring-0"
					/>
				</label>
			</div>
		</fieldset>

		<fieldset>
			<legend class="mb-3 text-xs font-semibold tracking-[0.12em] text-ink-mute uppercase">
				Show
			</legend>
			<div class="space-y-1">
				{#each [{ name: 'stock', label: 'In stock only', on: b.inStock }, { name: 'sale', label: 'On sale', on: b.onSale }] as opt (opt.name)}
					<label
						class="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--sf-radius-sm)] px-3 py-2.5 text-sm text-ink-soft hover:bg-surface-2"
					>
						{opt.label}
						<input
							type="checkbox"
							name={opt.name}
							value="1"
							checked={opt.on}
							class="peer sr-only"
							onchange={(e) => idPrefix === 'side' && e.currentTarget.form?.requestSubmit()}
						/>
						<span
							class="relative h-6 w-10 shrink-0 rounded-full bg-line-2 transition-colors duration-200 peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-4"
							aria-hidden="true"
						></span>
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="flex gap-2">
			<Button type="submit" block>Apply</Button>
			{#if filterCount}
				<Button variant="secondary" href={clearHref} block>Clear all</Button>
			{/if}
		</div>
	</form>
{/snippet}

<div class="mx-auto max-w-7xl px-4 pt-6 sm:px-8">
	<!-- Title -->
	<div class="border-b border-line pb-5">
		<nav class="mb-3 flex items-center gap-1.5 text-sm text-ink-mute" aria-label="Breadcrumb">
			<a href="/" class="hover:text-ink">Home</a>
			<Icon name="chevron_right" size={16} />
			{#if data.category}
				<a href="/products" class="hover:text-ink">Products</a>
				<Icon name="chevron_right" size={16} />
				<span class="text-ink-soft" aria-current="page">{data.category.name}</span>
			{:else}
				<span class="text-ink-soft" aria-current="page">Products</span>
			{/if}
		</nav>
		<h1
			class="text-[clamp(1.6rem,3.2vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
		>
			{title}
		</h1>
	</div>

	<!-- Category pills -->
	{#if data.categories.length}
		<div class="sf-pills -mx-4 overflow-x-auto px-4 py-4 sm:-mx-8 sm:px-8 lg:hidden">
			<ul class="flex w-max gap-2">
				<li>
					<a
						href={href({ category: '' })}
						class="interactive inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap {!b.category
							? 'border-ink bg-ink text-white'
							: 'border-line-2 bg-surface text-ink-soft hover:border-ink hover:text-ink'}"
					>
						All
					</a>
				</li>
				{#each data.categories as c (c.id)}
					<li>
						<a
							href={href({ category: c.slug })}
							class="interactive inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap {b.category ===
							c.slug
								? 'border-ink bg-ink text-white'
								: 'border-line-2 bg-surface text-ink-soft hover:border-ink hover:text-ink'}"
						>
							{c.name}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	<div class="grid gap-10 pt-2 lg:grid-cols-[15rem_minmax(0,1fr)] lg:pt-8">
		<!-- Sidebar -->
		<aside class="hidden lg:block" aria-label="Filters">
			<div class="sf-pills sticky top-32 -mx-1 max-h-[calc(100dvh-9rem)] overflow-y-auto px-1 pb-4">
				{@render filterForm('side')}
			</div>
		</aside>

		<div class="min-w-0">
			<!-- Toolbar -->
			<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
				<p class="text-sm text-ink-mute tabular-nums">
					<span class="font-semibold text-ink">{formatNumber(data.total)}</span>
					product{data.total === 1 ? '' : 's'}
					{#if b.q && data.category}in {data.category.name}{/if}
				</p>
				<div class="flex items-center gap-2">
					<button
						type="button"
						class="interactive inline-flex h-10 items-center gap-1.5 rounded-full border border-line-2 bg-surface px-4 text-sm font-medium text-ink hover:border-ink lg:hidden"
						aria-expanded={drawerOpen}
						onclick={() => (drawerOpen = true)}
					>
						<Icon name="tune" size={18} />
						Filters{#if filterCount}<span
								class="ml-0.5 grid size-5 place-items-center rounded-full bg-brand text-[11px] font-semibold text-white tabular-nums"
							>
								{filterCount}
							</span>{/if}
					</button>
					<label class="sr-only" for="sort">Sort by</label>
					<div class="relative">
						<Icon
							name="swap_vert"
							size={17}
							class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-mute"
						/>
						<select
							id="sort"
							class="h-10 appearance-none rounded-full border border-line-2 bg-surface py-0 pr-9 pl-9 text-sm font-medium text-ink hover:border-ink focus:border-brand focus:ring-0"
							value={b.sort}
							onchange={(e) => nav(href({ sort: e.currentTarget.value as Browse['sort'] }))}
						>
							{#each SORTS as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
						</select>
						<Icon
							name="expand_more"
							size={18}
							class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-mute"
						/>
					</div>
				</div>
			</div>

			{#if chips.length}
				<ul class="mb-6 flex flex-wrap items-center gap-2" aria-label="Active filters">
					{#each chips as c (c.label)}
						<li in:fade={{ duration: 150 }}>
							<a
								href={c.href}
								class="interactive inline-flex items-center gap-1 rounded-full bg-brand-soft py-1.5 pr-2 pl-3.5 text-sm font-medium text-brand-ink hover:bg-brand hover:text-white"
								aria-label="Remove filter: {c.label}"
							>
								{c.label}
								<Icon name="close" size={16} />
							</a>
						</li>
					{/each}
					{#if chips.length > 1}
						<li>
							<a href={clearHref} class="px-2 text-sm font-medium text-ink-mute hover:text-ink">
								Clear all
							</a>
						</li>
					{/if}
				</ul>
			{/if}

			{#if data.cards.length}
				{#key `${b.category}|${b.sort}|${b.page}|${filterCount}|${b.q}`}
					<div in:fade={{ duration: 250 }}>
						<ProductGrid products={data.cards} theme={gridTheme} eager={4} />
					</div>
				{/key}
				{#if pages > 1}
					<nav class="mt-12 flex items-center justify-center gap-1.5" aria-label="Pages">
						{#if b.page > 1}
							<a
								href={pageHref(b.page - 1)}
								class="interactive grid size-10 place-items-center rounded-full border border-line-2 bg-surface text-ink hover:border-ink"
								aria-label="Previous page"
							>
								<Icon name="chevron_left" size={20} />
							</a>
						{/if}
						{#each pageList as n, i (n ?? `gap-${i}`)}
							{#if n === null}
								<span class="px-1 text-ink-faint">…</span>
							{:else}
								<a
									href={pageHref(n)}
									class="interactive grid size-10 place-items-center rounded-full text-sm font-medium tabular-nums {n ===
									b.page
										? 'bg-ink text-white'
										: 'text-ink-soft hover:bg-surface-2 hover:text-ink'}"
									aria-current={n === b.page ? 'page' : undefined}
									aria-label="Page {n}"
								>
									{n}
								</a>
							{/if}
						{/each}
						{#if b.page < pages}
							<a
								href={pageHref(b.page + 1)}
								class="interactive grid size-10 place-items-center rounded-full border border-line-2 bg-surface text-ink hover:border-ink"
								aria-label="Next page"
							>
								<Icon name="chevron_right" size={20} />
							</a>
						{/if}
					</nav>
				{/if}
			{:else}
				<EmptyState icon="search_off" title="Nothing found">
					{#if b.q || filterCount}
						Try a different word or fewer filters.
					{:else}
						There are no products here yet.
					{/if}
					{#snippet action()}
						<Button variant="secondary" href="/products">See all products</Button>
					{/snippet}
				</EmptyState>
			{/if}
		</div>
	</div>
</div>

<!-- Filters drawer on phones and tablets -->
{#if drawerOpen}
	<div class="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
		<button
			type="button"
			class="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
			aria-label="Close filters"
			onclick={() => (drawerOpen = false)}
			transition:fade={{ duration: 200 }}
		></button>
		<div
			class="absolute inset-y-0 right-0 flex w-[min(22rem,90vw)] flex-col bg-surface shadow-2xl"
			transition:fly={{ x: 360, duration: 320, easing: cubicOut }}
		>
			<div class="flex items-center justify-between border-b border-line px-5 py-4">
				<p class="text-base font-semibold text-ink">Filters</p>
				<button
					type="button"
					class="grid size-9 place-items-center rounded-full text-ink-mute hover:bg-surface-2 hover:text-ink"
					onclick={() => (drawerOpen = false)}
					aria-label="Close filters"
				>
					<Icon name="close" />
				</button>
			</div>
			<div class="flex-1 overflow-y-auto px-5 py-6">
				{@render filterForm('drawer')}
			</div>
		</div>
	</div>
{/if}

<style>
	.sf-pills {
		scrollbar-width: none;
	}
	.sf-pills::-webkit-scrollbar {
		display: none;
	}
</style>
