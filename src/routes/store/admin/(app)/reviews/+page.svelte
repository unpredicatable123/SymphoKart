<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Stars from '$lib/components/storefront/Stars.svelte';
	import { REVIEW_LIMITS } from '$lib/commerce/review';
	import { formatDate, formatNumber } from '$lib/format';

	let { data, form } = $props();

	/** The review with an open panel, and which panel. */
	let open = $state<{ id: string; panel: 'hide' | 'reply' } | null>(null);
	let busy = $state<string | null>(null);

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

	const submit = (key: string) => () => {
		busy = key;
		return async ({
			update,
			result
		}: {
			update: (o?: { reset?: boolean }) => Promise<void>;
			result: { type: string };
		}) => {
			await update({ reset: false });
			busy = null;
			if (result.type === 'success') open = null;
		};
	};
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

	<Notify on={form} message={form && 'done' in form ? form.done : null} />
	{#if form && 'error' in form}<Alert tone="danger">{form.error}</Alert>{/if}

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
							<Button
								size="sm"
								variant="ghost"
								icon="reply"
								onclick={() => (open = { id: r.id, panel: 'reply' })}
							>
								{r.reply ? 'Edit reply' : 'Reply'}
							</Button>
							{#if r.hiddenAt}
								<form method="POST" action="?/show" use:enhance={submit(`show-${r.id}`)}>
									<input type="hidden" name="id" value={r.id} />
									<Button
										type="submit"
										size="sm"
										variant="secondary"
										icon="visibility"
										loading={busy === `show-${r.id}`}
									>
										Show again
									</Button>
								</form>
							{:else}
								<Button
									size="sm"
									variant="ghost"
									icon="visibility_off"
									onclick={() => (open = { id: r.id, panel: 'hide' })}
								>
									Hide
								</Button>
							{/if}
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
					{#if r.reply && !(open?.id === r.id && open.panel === 'reply')}
						<div class="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-ui">
							<p class="text-xs font-semibold text-ink">
								Your reply{r.repliedAt ? ` · ${formatDate(r.repliedAt)}` : ''}
							</p>
							<p class="mt-1 whitespace-pre-line text-ink-soft">{r.reply}</p>
						</div>
					{/if}

					{#if open?.id === r.id && open.panel === 'reply'}
						<form
							method="POST"
							action="?/reply"
							class="mt-4 space-y-3"
							use:enhance={submit(`reply-${r.id}`)}
						>
							<input type="hidden" name="id" value={r.id} />
							<TextareaField
								label="Public reply"
								name="reply"
								rows={3}
								maxlength={REVIEW_LIMITS.reply}
								value={r.reply ?? ''}
								hint="Shown under the review on the product page. Leave empty to remove your reply."
							/>
							<div class="flex gap-2">
								<Button type="submit" size="sm" loading={busy === `reply-${r.id}`}>
									Save reply
								</Button>
								<Button size="sm" variant="ghost" onclick={() => (open = null)}>Cancel</Button>
							</div>
						</form>
					{:else if open?.id === r.id && open.panel === 'hide'}
						<form
							method="POST"
							action="?/hide"
							class="mt-4 space-y-3"
							use:enhance={submit(`hide-${r.id}`)}
						>
							<input type="hidden" name="id" value={r.id} />
							<TextField
								label="Reason (optional, only you see it)"
								name="reason"
								maxlength={REVIEW_LIMITS.reason}
								placeholder="Abusive language"
							/>
							<p class="text-xs text-ink-mute">
								Hide reviews that are abusive, spam or share personal details. Honest bad reviews
								build trust; a reply usually works better.
							</p>
							<div class="flex gap-2">
								<Button
									type="submit"
									size="sm"
									variant="destructive"
									loading={busy === `hide-${r.id}`}
								>
									Hide review
								</Button>
								<Button size="sm" variant="ghost" onclick={() => (open = null)}>Cancel</Button>
							</div>
						</form>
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
