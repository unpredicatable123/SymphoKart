<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { formatINR, formatNumber } from '$lib/format';

	let { data } = $props();

	const STATUS = {
		active: { label: 'Active', tone: 'success' },
		draft: { label: 'Draft', tone: 'neutral' },
		archived: { label: 'Archived', tone: 'warning' }
	} as const;

	const filtered = $derived(!!(data.filters.q || data.filters.status || data.filters.category));
	const from = $derived((data.page - 1) * data.pageSize + 1);
	const to = $derived(Math.min(data.page * data.pageSize, data.total));
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));

	function href(changes: Record<string, string | number>) {
		const params = new URLSearchParams(page.url.searchParams);
		for (const [k, v] of Object.entries(changes)) {
			if (v === '' || v === 1) params.delete(k);
			else params.set(k, String(v));
		}
		if (!('page' in changes)) params.delete('page');
		const s = params.toString();
		return `/admin/products${s ? `?${s}` : ''}`;
	}

	const price = (min: number | null, max: number | null) =>
		min == null
			? '—'
			: min === max
				? formatINR(min)
				: `${formatINR(min)} – ${formatINR(max ?? min)}`;
</script>

<svelte:head><title>Products · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<Notify param="deleted" message="Product deleted." />
	<PageHeader
		title="Products"
		description="Everything you sell, with its variants, prices and stock."
	>
		{#snippet actions()}
			<Button href="/admin/products/new" icon="add">Add product</Button>
		{/snippet}
	</PageHeader>

	<form
		class="flex flex-wrap items-center gap-2"
		role="search"
		onsubmit={(e) => {
			e.preventDefault();
			const q = new FormData(e.currentTarget).get('q');
			goto(href({ q: String(q ?? '').trim() }), { keepFocus: true });
		}}
	>
		<div
			class="flex h-9 min-w-60 flex-1 items-center gap-2 rounded-xl border border-line-2 bg-surface px-2.5 focus-within:border-brand"
		>
			<Icon name="search" size={18} class="text-ink-mute" />
			<input
				name="q"
				type="search"
				value={data.filters.q}
				placeholder="Search by name or SKU"
				aria-label="Search products"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ui text-ink focus:ring-0"
			/>
		</div>
		<select
			aria-label="Status"
			class="h-9 rounded-xl border-line-2 bg-surface text-ui text-ink focus:border-brand focus:ring-0"
			value={data.filters.status}
			onchange={(e) => goto(href({ status: e.currentTarget.value }))}
		>
			<option value="">All statuses</option>
			<option value="active">Active</option>
			<option value="draft">Draft</option>
			<option value="archived">Archived</option>
		</select>
		{#if data.categories.length}
			<select
				aria-label="Category"
				class="h-9 max-w-52 rounded-xl border-line-2 bg-surface text-ui text-ink focus:border-brand focus:ring-0"
				value={data.filters.category}
				onchange={(e) => goto(href({ category: e.currentTarget.value }))}
			>
				<option value="">All categories</option>
				{#each data.categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
			</select>
		{/if}
		{#if filtered}
			<Button href="/admin/products" variant="ghost" size="sm" icon="close">Clear</Button>
		{/if}
	</form>

	{#if data.rows.length === 0}
		{#if filtered}
			<EmptyState icon="search_off" title="No products match">
				Try another search, or clear the filters.
			</EmptyState>
		{:else}
			<EmptyState icon="inventory_2" title="No products yet">
				Add your first product with its price, stock, HSN/SAC code and GST rate.
				{#snippet action()}
					<Button href="/admin/products/new" icon="add">Add product</Button>
				{/snippet}
			</EmptyState>
		{/if}
	{:else}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr class="bg-surface-2">
							{#each [['Product', ''], ['Status', ''], ['Category', ''], ['Price', 'text-right'], ['Stock', 'text-right']] as [h, align] (h)}
								<th
									scope="col"
									class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase {align}"
								>
									{h}
								</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.rows as p (p.id)}
							{@const s = STATUS[p.status]}
							<tr class="relative text-ui text-ink-soft hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<div class="flex items-center gap-3">
										{#if p.image}
											<img
												src={p.image}
												alt=""
												loading="lazy"
												class="size-9 shrink-0 rounded-lg border border-line bg-surface-2 object-cover"
											/>
										{:else}
											<span
												class="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-faint"
												aria-hidden="true"
											>
												<Icon name="image" size={18} />
											</span>
										{/if}
										<div class="min-w-0">
											<a
												href="/admin/products/{p.id}"
												class="font-semibold text-ink after:absolute after:inset-0"
											>
												{p.name}
											</a>
											<div class="text-meta text-ink-mute">
												{p.variantCount}
												{p.variantCount === 1 ? 'variant' : 'variants'}
											</div>
										</div>
									</div>
								</td>
								<td class="px-3.5 py-3"><Badge tone={s.tone}>{s.label}</Badge></td>
								<td class="px-3.5 py-3">{p.categoryName ?? '—'}</td>
								<td class="num px-3.5 py-3 whitespace-nowrap">{price(p.minPrice, p.maxPrice)}</td>
								<td class="num px-3.5 py-3 whitespace-nowrap">
									{#if p.untracked && p.stock === 0}
										<span class="text-ink-mute">Not tracked</span>
									{:else if p.stock <= 0}
										<span class="font-medium text-danger-strong">Out of stock</span>
									{:else}
										{formatNumber(p.stock)}
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<div
				class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-ink-mute"
			>
				<span>{from}–{to} of {formatNumber(data.total)} products</span>
				{#if pages > 1}
					<div class="flex gap-1">
						<Button
							href={href({ page: data.page - 1 })}
							variant="secondary"
							size="sm"
							icon="chevron_left"
							aria-disabled={data.page <= 1}
							class={data.page <= 1 ? 'pointer-events-none opacity-50' : ''}
						>
							Previous
						</Button>
						<Button
							href={href({ page: data.page + 1 })}
							variant="secondary"
							size="sm"
							trailingIcon="chevron_right"
							aria-disabled={data.page >= pages}
							class={data.page >= pages ? 'pointer-events-none opacity-50' : ''}
						>
							Next
						</Button>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
