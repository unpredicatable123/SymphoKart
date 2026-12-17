<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { formatINR, formatNumber } from '$lib/format';

	let { data, form } = $props();

	// Typed values by variant id; only these are submitted.
	let edits = $state<Record<string, string>>({});
	let saving = $state(false);
	const changed = $derived(Object.keys(edits).length);

	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const from = $derived(data.total ? (data.page - 1) * data.pageSize + 1 : 0);
	const to = $derived(Math.min(data.page * data.pageSize, data.total));

	function href(changes: Record<string, string | number>) {
		const params = new URLSearchParams(page.url.searchParams);
		for (const [k, v] of Object.entries(changes)) {
			if (v === '' || v === 1 || v === 'all') params.delete(k);
			else params.set(k, String(v));
		}
		if (!('page' in changes)) params.delete('page');
		const s = params.toString();
		return `/admin/inventory${s ? `?${s}` : ''}`;
	}

	function setEdit(id: string, original: number, value: string) {
		if (value.trim() === String(original)) delete edits[id];
		else edits[id] = value;
	}

	const tabs = [
		{ key: 'all', label: 'All' },
		{ key: 'low', label: 'Low stock' },
		{ key: 'out', label: 'Out of stock' }
	];
</script>

<svelte:head><title>Stock · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<PageHeader
		title="Stock"
		description="New stock came in? Use Add stock, which also records what you paid. To correct a count, change the number and save."
	/>

	<Notify
		on={form}
		message={form &&
			'saved' in form &&
			`Stock updated for ${form.saved} ${form.saved === 1 ? 'variant' : 'variants'}.`}
	/>
	{#if form && 'message' in form}
		<Alert tone="danger">{form.message}</Alert>
	{/if}

	{#if data.inHand.units}
		<dl class="card flex flex-wrap gap-x-10 gap-y-4 px-5 py-4 sm:px-6">
			<div>
				<dt class="text-xs text-ink-mute">Total stock value, at your selling prices</dt>
				<dd class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
					{formatINR(data.inHand.salePaise)}
				</dd>
			</div>
			<div>
				<dt class="text-xs text-ink-mute">Units in hand</dt>
				<dd class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
					{formatNumber(data.inHand.units)}
				</dd>
			</div>
			<div>
				<dt class="text-xs text-ink-mute">Products in stock</dt>
				<dd class="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
					{formatNumber(data.inHand.products)}
				</dd>
			</div>
		</dl>
	{/if}

	<div class="flex flex-wrap items-center gap-3">
		<div
			class="flex rounded-xl border border-line bg-surface p-0.5"
			role="tablist"
			aria-label="Stock filter"
		>
			{#each tabs as t (t.key)}
				<a
					href={href({ filter: t.key })}
					role="tab"
					aria-selected={data.filters.filter === t.key}
					class="rounded-lg px-3 py-1.5 text-xs font-semibold {data.filters.filter === t.key
						? 'bg-surface-3 text-ink'
						: 'text-ink-mute hover:text-ink'}"
				>
					{t.label}
				</a>
			{/each}
		</div>
		<form
			class="flex h-9 min-w-56 flex-1 items-center gap-2 rounded-xl border border-line-2 bg-surface px-2.5 focus-within:border-brand"
			role="search"
			onsubmit={(e) => {
				e.preventDefault();
				goto(href({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() }), {
					keepFocus: true
				});
			}}
		>
			<Icon name="search" size={18} class="text-ink-mute" />
			<input
				name="q"
				type="search"
				value={data.filters.q}
				placeholder="Search by product or SKU"
				aria-label="Search inventory"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ui text-ink focus:ring-0"
			/>
		</form>
	</div>

	{#if data.rows.length === 0}
		<EmptyState
			icon="warehouse"
			title={data.filters.filter === 'all' && !data.filters.q ? 'No variants yet' : 'Nothing here'}
		>
			{#if data.filters.filter === 'all' && !data.filters.q}
				Stock appears here once you add products.
			{:else}
				No variants match this filter.
			{/if}
		</EmptyState>
	{:else}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr class="bg-surface-2">
							{#each [['Product', ''], ['SKU', 'hidden sm:table-cell'], ['Status', 'hidden sm:table-cell'], ['Stock', 'text-right'], ['Actions', 'text-right']] as [h, align] (h)}
								<th
									scope="col"
									class="px-2.5 py-2.5 text-2xs font-semibold tracking-[0.05em] text-ink-mute uppercase sm:px-3.5 {align}"
								>
									{h}
								</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.rows as v (v.id)}
							{@const value = edits[v.id] ?? String(v.stock)}
							{@const n = Number(value)}
							{@const err = form && 'errors' in form ? form.errors?.[v.id] : undefined}
							<tr
								class="text-ui text-ink-soft {edits[v.id] !== undefined ? 'bg-brand-soft/30' : ''}"
							>
								<td class="px-2.5 py-2.5 sm:px-3.5">
									<a
										href="/admin/products/{v.productId}"
										class="font-semibold text-ink hover:underline"
									>
										{v.productName}
									</a>
									{#if v.optionValues.length}
										<div class="text-meta text-ink-mute">{v.optionValues.join(' / ')}</div>
									{/if}
									<div class="mt-1 sm:hidden">{@render status(v.trackInventory, n)}</div>
								</td>
								<td class="hidden px-2.5 py-2.5 font-mono text-[11.5px] sm:table-cell sm:px-3.5">
									{v.sku}
								</td>
								<td class="hidden px-2.5 py-2.5 sm:table-cell sm:px-3.5">
									{@render status(v.trackInventory, n)}
								</td>
								<td class="px-2.5 py-2 text-right sm:px-3.5">
									{#if v.trackInventory}
										<input
											aria-label="Stock for {v.productName} {v.optionValues.join(' ')}"
											inputmode="numeric"
											form="stock-counts"
											{value}
											oninput={(e) => setEdit(v.id, v.stock, e.currentTarget.value)}
											class="h-8 w-16 rounded-lg border bg-surface px-2 text-right text-ui text-ink tabular-nums focus:border-brand focus:ring-0 sm:w-24 {err
												? 'border-danger'
												: 'border-line-2'}"
										/>
										{#if err}<p class="text-xs text-danger-strong">{err}</p>{/if}
									{:else}
										<span class="text-ink-mute">—</span>
									{/if}
								</td>
								<td class="px-2.5 py-2 text-right whitespace-nowrap sm:px-3.5">
									{#each v.links as link (link.rel)}
										<ActionLink
											{link}
											title="Add stock: {[v.productName, ...v.optionValues].join(' · ')}"
										/>
									{/each}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<form
				id="stock-counts"
				method="POST"
				action="?/save"
				class="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-4 py-3"
				use:enhance={() => {
					saving = true;
					return async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') edits = {};
						saving = false;
					};
				}}
			>
				{#each Object.entries(edits) as [id, value] (id)}
					<input type="hidden" name="stock:{id}" {value} />
				{/each}
				<span class="text-xs text-ink-mute">
					{from}–{to} of {formatNumber(data.total)} variants
					{#if pages > 1}
						· <a class="link-underline" href={href({ page: Math.max(1, data.page - 1) })}>
							Previous
						</a>
						·
						<a class="link-underline" href={href({ page: Math.min(pages, data.page + 1) })}>Next</a>
					{/if}
				</span>
				<div class="flex items-center gap-2">
					{#if changed}
						<Button variant="ghost" size="sm" onclick={() => (edits = {})}>Undo</Button>
					{/if}
					<Button type="submit" icon="check" loading={saving} disabled={!changed}>
						{changed ? `Save ${changed} ${changed === 1 ? 'change' : 'changes'}` : 'No changes'}
					</Button>
				</div>
			</form>
		</div>
	{/if}
</div>

{#snippet status(tracked: boolean, n: number)}
	{#if !tracked}
		<Badge tone="neutral" dot={false}>Not tracked</Badge>
	{:else if n <= 0}
		<Badge tone="danger">Out of stock</Badge>
	{:else if n <= data.lowStock}
		<Badge tone="warning">Low</Badge>
	{:else}
		<Badge tone="success">In stock</Badge>
	{/if}
{/snippet}
