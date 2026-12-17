<script lang="ts">
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import Stars from '$lib/components/storefront/Stars.svelte';
	import { formatDate, formatNumber } from '$lib/format';

	let { data } = $props();

	const f = $derived(data.filter);
	const pages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const href = (over: Partial<{ show: string; rating: number | null; page: number }>) => {
		const next = { show: f.show as string, rating: f.rating, page: 1, ...over };
		const p = new URLSearchParams();
		if (next.show !== 'all') p.set('show', next.show);
		if (next.rating) p.set('rating', String(next.rating));
		if (next.page > 1) p.set('page', String(next.page));
		const s = p.toString();
		return `/admin/reviews${s ? `?${s}` : ''}`;
	};
	const shows = [
		{ value: 'all', label: 'All' },
		{ value: 'visible', label: 'Visible' },
		{ value: 'hidden', label: 'Hidden' }
	];
</script>

<svelte:head><title>Reviews · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<PageHeader
		title="Reviews"
		description="What buyers say about your products. Only customers whose order was delivered can review, and reviews go live at once."
	/>

	<div class="grid gap-4 sm:grid-cols-3">
		<StatTile
			label="Average rating"
			value={data.summary.count ? data.summary.average.toFixed(1) : '—'}
			icon="star"
			tone="var(--color-warning)"
			hint="Visible reviews only"
		/>
		<StatTile label="Visible reviews" value={formatNumber(data.summary.count)} icon="reviews" />
		<StatTile
			label="Hidden"
			value={formatNumber(data.hidden)}
			icon="visibility_off"
			tone="var(--color-ink-mute)"
		/>
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<div class="flex rounded-xl border border-line-2 p-0.5" role="group" aria-label="Show">
			{#each shows as s (s.value)}
				<a
					href={href({ show: s.value })}
					aria-current={f.show === s.value ? 'true' : undefined}
					class="interactive rounded-[10px] px-3 py-1.5 text-ui font-medium {f.show === s.value
						? 'bg-surface-2 text-ink'
						: 'text-ink-mute hover:text-ink'}"
				>
					{s.label}
				</a>
			{/each}
		</div>
		<div class="flex flex-wrap gap-1" role="group" aria-label="Rating">
			{#each [5, 4, 3, 2, 1] as n (n)}
				<a
					href={href({ rating: f.rating === n ? null : n })}
					aria-current={f.rating === n ? 'true' : undefined}
					class="interactive rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums {f.rating ===
					n
						? 'border-brand bg-brand-soft text-brand-ink'
						: 'border-line-2 text-ink-soft hover:border-ink-faint'}"
				>
					{n} ★
				</a>
			{/each}
		</div>
	</div>

	{#if data.reviews.length}
		<ul class="space-y-3">
			{#each data.reviews as r (r.id)}
				<li class="card p-5 {r.hiddenAt ? 'opacity-80' : ''}">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<Stars rating={r.rating} />
								{#if r.title}<p class="font-semibold text-ink">{r.title}</p>{/if}
								{#if r.hiddenAt}<Badge tone="neutral">Hidden</Badge>{/if}
							</div>
							<p class="mt-1 text-xs text-ink-mute">
								<a
									href="/products/{r.productSlug}"
									target="_blank"
									rel="noopener"
									class="font-medium text-ink-soft hover:underline"
								>
									{r.productName}
								</a>
								· {r.authorName} ({r.email}) · {formatDate(r.createdAt)}
								{#if data.canOpenOrders}
									· <a href="/admin/orders/{r.orderId}" class="hover:underline">
										Order #{r.orderNumber}
									</a>
								{:else}
									· Order #{r.orderNumber}
								{/if}
							</p>
						</div>
						<div class="flex flex-wrap gap-1">
							{#each r.links as link (link.rel)}
								<ActionLink
									{link}
									variant="ghost"
									title={link.rel === 'hide' ? 'Hide this review?' : link.label}
								/>
							{/each}
						</div>
					</div>

					{#if r.body}
						<p class="mt-3 text-ui leading-relaxed whitespace-pre-line text-ink-soft">{r.body}</p>
					{/if}
					{#if r.hiddenAt}
						<p class="mt-3 text-xs text-ink-mute">
							Hidden {formatDate(r.hiddenAt)}{r.hiddenReason ? `: ${r.hiddenReason}` : ''}. Shoppers
							don't see it and it doesn't count in the rating.
						</p>
					{/if}
					{#if r.reply}
						<div class="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-ui">
							<p class="text-xs font-semibold text-ink">
								Your reply{r.repliedAt ? ` · ${formatDate(r.repliedAt)}` : ''}
							</p>
							<p class="mt-1 whitespace-pre-line text-ink-soft">{r.reply}</p>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		{#if pages > 1}
			<div class="flex items-center justify-between text-xs text-ink-mute">
				<span>Page {f.page} of {pages}</span>
				<div class="flex gap-2">
					{#if f.page > 1}<Button href={href({ page: f.page - 1 })} variant="secondary" size="sm">
							Previous
						</Button>{/if}
					{#if f.page < pages}<Button
							href={href({ page: f.page + 1 })}
							variant="secondary"
							size="sm"
						>
							Next
						</Button>{/if}
				</div>
			</div>
		{/if}
	{:else}
		<EmptyState
			icon="reviews"
			title={f.show !== 'all' || f.rating ? 'No matching reviews' : 'No reviews yet'}
		>
			{f.show !== 'all' || f.rating
				? 'Try another filter.'
				: 'Buyers can review a product once you mark their order delivered.'}
		</EmptyState>
	{/if}
</div>
