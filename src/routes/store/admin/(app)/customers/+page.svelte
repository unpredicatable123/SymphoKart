<script lang="ts">
	import { goto } from '$app/navigation';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { formatDate, formatINR, formatNumber } from '$lib/format';

	let { data } = $props();

	const from = $derived((data.page - 1) * data.pageSize + 1);
	const to = $derived(Math.min(data.page * data.pageSize, data.total));
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const href = (page: number, q = data.q) => {
		const p = new URLSearchParams();
		if (q) p.set('q', q);
		if (page > 1) p.set('page', String(page));
		const s = p.toString();
		return `/admin/customers${s ? `?${s}` : ''}`;
	};
</script>

<svelte:head><title>Customers · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Customers"
		description="Everyone who has paid for an order or opened an account at your store. Guests are grouped by email."
	/>

	<form
		class="flex h-9 max-w-md items-center gap-2 rounded-xl border border-line-2 bg-surface px-2.5 focus-within:border-brand"
		role="search"
		onsubmit={(e) => {
			e.preventDefault();
			const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
			goto(href(1, q), { keepFocus: true });
		}}
	>
		<Icon name="search" size={18} class="text-ink-mute" />
		<input
			name="q"
			type="search"
			value={data.q}
			placeholder="Name, email or phone"
			aria-label="Search customers"
			class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-ui text-ink focus:ring-0"
		/>
	</form>

	{#if data.rows.length}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr
							class="bg-surface-2 text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
						>
							<th class="px-3.5 py-2.5">Customer</th>
							<th class="px-3.5 py-2.5">City</th>
							<th class="px-3.5 py-2.5 text-right">Orders</th>
							<th class="px-3.5 py-2.5 text-right">Spent</th>
							<th class="px-3.5 py-2.5">Last order</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line text-ui text-ink-soft">
						{#each data.rows as c (c.key)}
							<tr class="hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<a href="/admin/customers/{c.key}" class="font-semibold text-ink hover:underline">
										{c.name || c.email}
									</a>
									<p class="text-xs text-ink-mute">{c.email}</p>
								</td>
								<td class="px-3.5 py-3">
									<span class="text-ink-soft">{c.city ?? '—'}</span>
									<div class="mt-0.5">
										{#if c.hasAccount}<Badge tone="success" dot={false}>Account</Badge>{:else}<Badge
												tone="neutral"
												dot={false}
											>
												Guest
											</Badge>{/if}
									</div>
								</td>
								<td class="num px-3.5 py-3">{formatNumber(c.orders)}</td>
								<td class="num px-3.5 py-3 text-ink">{formatINR(c.spentPaise)}</td>
								<td class="px-3.5 py-3 text-xs">
									{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
		{#if pages > 1}
			<div class="flex items-center justify-between text-xs text-ink-mute">
				<span>{from}–{to} of {formatNumber(data.total)}</span>
				<div class="flex gap-2">
					{#if data.page > 1}<Button href={href(data.page - 1)} variant="secondary" size="sm">
							Previous
						</Button>{/if}
					{#if data.page < pages}<Button href={href(data.page + 1)} variant="secondary" size="sm">
							Next
						</Button>{/if}
				</div>
			</div>
		{/if}
	{:else}
		<EmptyState icon="group" title={data.q ? 'No matching customers' : 'No customers yet'}>
			{data.q
				? 'Try another name, email or phone number.'
				: 'People appear here after their first paid order or when they open an account.'}
		</EmptyState>
	{/if}
	<p class="text-xs text-ink-mute">
		Spent counts paid orders minus refunds, in test and live mode.
	</p>
</div>
