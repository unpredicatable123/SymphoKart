<script lang="ts">
	import { goto } from '$app/navigation';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import { formatINR, formatNumber } from '$lib/format';
	import { activeFilterCount, browseQuery, SORTS, type Browse } from '$lib/storefront/browse';

	let { data } = $props();
	const b = $derived(data.browse);
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const title = $derived(
		b.q ? `Results for “${b.q}”` : data.category ? data.category.name : 'All products'
	);
	const filterCount = $derived(activeFilterCount(b));
	let filtersOpen = $state(false);

	const href = (change: Partial<Browse>) => `/products${browseQuery({ ...b, page: 1, ...change })}`;
	const rupees = (p: number | null) => (p == null ? '' : String(p / 100));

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

	function apply(e: SubmitEvent) {
		e.preventDefault();
		const f = new FormData(e.currentTarget as HTMLFormElement);
		const params = new URLSearchParams();
		for (const [k, v] of f) if (typeof v === 'string' && v.trim()) params.set(k, v.trim());
		filtersOpen = false;
		goto(`/products${params.size ? `?${params}` : ''}`, { keepFocus: true, noScroll: true });
	}

	function pageHref(n: number) {
		return `/products${browseQuery({ ...b, page: n })}`;
	}
</script>

<svelte:head>
	<title>{title} · {data.store.name}</title>
	{#if filterCount || b.sort !== 'new' || b.page > 1}<meta name="robots" content="noindex" />{/if}
</svelte:head>

<div class="mx-auto px-4 pt-8 sm:px-8 {data.theme.columns === 3 ? 'max-w-6xl' : 'max-w-7xl'}">
	<div class="mb-5 flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-[-0.025em] text-ink">{title}</h1>
			<p class="mt-1 text-sm text-ink-mute tabular-nums">
				{formatNumber(data.total)} product{data.total === 1 ? '' : 's'}
				{#if b.q && data.category}in {data.category.name}{/if}
			</p>
		</div>
		<div class="flex items-center gap-2">
			<button
				type="button"
				class="interactive inline-flex h-10 items-center gap-1.5 rounded-xl border border-line-2 bg-surface px-3.5 text-sm font-medium text-ink hover:border-ink-faint"
				aria-expanded={filtersOpen}
				aria-controls="filters"
				onclick={() => (filtersOpen = !filtersOpen)}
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
				<select
					id="sort"
					class="h-10 appearance-none rounded-xl border border-line-2 bg-surface py-0 pr-9 pl-3.5 text-sm font-medium text-ink focus:border-brand focus:ring-0"
					value={b.sort}
					onchange={(e) =>
						goto(href({ sort: e.currentTarget.value as Browse['sort'] }), {
							keepFocus: true,
							noScroll: true
						})}
				>
					{#each SORTS as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
				</select>
				<Icon
					name="expand_more"
					size={18}
					class="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-mute"
				/>
			</div>
		</div>
	</div>

	{#if filtersOpen}
		<form
			id="filters"
			class="mb-6 grid gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:grid-cols-2 sm:p-5 lg:grid-cols-[1.2fr_1.4fr_1fr_auto]"
			method="GET"
			action="/products"
			onsubmit={apply}
		>
			{#if b.q}<input type="hidden" name="q" value={b.q} />{/if}
			{#if b.sort !== 'new'}<input type="hidden" name="sort" value={b.sort} />{/if}
			<div class="flex flex-col gap-1.5">
				<label for="f-category" class="text-ui font-medium text-ink-soft">Category</label>
				<select
					id="f-category"
					name="category"
					class="h-10 rounded-xl border border-line-2 bg-surface text-sm text-ink focus:border-brand focus:ring-0"
					value={data.category?.slug ?? ''}
				>
					<option value="">All categories</option>
					{#each data.categories as c (c.id)}<option value={c.slug}>{c.name}</option>{/each}
				</select>
			</div>
			<fieldset class="flex flex-col gap-1.5">
				<legend class="mb-1.5 text-ui font-medium text-ink-soft">Price (₹)</legend>
				<div class="flex items-center gap-2">
					<input
						name="min"
						inputmode="decimal"
						placeholder="Min"
						aria-label="Minimum price in rupees"
						value={rupees(b.minPaise)}
						class="h-10 w-full min-w-0 rounded-xl border border-line-2 bg-surface px-3 text-sm text-ink focus:border-brand focus:ring-0"
					/>
					<span class="text-ink-mute">–</span>
					<input
						name="max"
						inputmode="decimal"
						placeholder="Max"
						aria-label="Maximum price in rupees"
						value={rupees(b.maxPaise)}
						class="h-10 w-full min-w-0 rounded-xl border border-line-2 bg-surface px-3 text-sm text-ink focus:border-brand focus:ring-0"
					/>
				</div>
			</fieldset>
			<div class="flex flex-col justify-end gap-2 pb-1 text-sm text-ink-soft">
				<label class="flex items-center gap-2">
					<input
						type="checkbox"
						name="stock"
						value="1"
						checked={b.inStock}
						class="rounded border-line-2"
					/>
					In stock only
				</label>
				<label class="flex items-center gap-2">
					<input
						type="checkbox"
						name="sale"
						value="1"
						checked={b.onSale}
						class="rounded border-line-2"
					/>
					On sale
				</label>
			</div>
			<div class="flex items-end gap-2">
				<Button type="submit">Apply</Button>
				{#if filterCount}
					<Button
						variant="ghost"
						href={`/products${browseQuery({ q: b.q, sort: b.sort })}`}
						onclick={() => (filtersOpen = false)}
					>
						Clear
					</Button>
				{/if}
			</div>
		</form>
	{/if}

	{#if chips.length}
		<ul class="mb-5 flex flex-wrap gap-2" aria-label="Active filters">
			{#each chips as c (c.label)}
				<li>
					<a
						href={c.href}
						class="interactive inline-flex items-center gap-1 rounded-full border border-line bg-surface py-1 pr-2 pl-3 text-sm text-ink-soft hover:border-brand hover:text-brand-strong"
						aria-label="Remove filter: {c.label}"
					>
						{c.label}
						<Icon name="close" size={16} />
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	{#if data.cards.length}
		<ProductGrid products={data.cards} theme={data.theme} />
		{#if pages > 1}
			<nav class="mt-10 flex items-center justify-center gap-2" aria-label="Pages">
				{#if b.page > 1}
					<Button variant="secondary" href={pageHref(b.page - 1)} icon="chevron_left">
						Previous
					</Button>
				{/if}
				<span class="px-2 text-sm text-ink-mute tabular-nums">Page {b.page} of {pages}</span>
				{#if b.page < pages}
					<Button variant="secondary" href={pageHref(b.page + 1)} trailingIcon="chevron_right">
						Next
					</Button>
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
