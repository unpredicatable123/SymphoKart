<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge, { type BadgeTone } from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { offerSummary } from '$lib/commerce/offers';
	import { formatDate, formatINR, formatNumber } from '$lib/format';

	let { data, form } = $props();
	let busy = $state<string | null>(null);

	const tones: Record<string, BadgeTone> = {
		live: 'success',
		scheduled: 'info',
		ended: 'neutral',
		off: 'neutral',
		'used up': 'warning'
	};
	const labels: Record<string, string> = {
		live: 'Live',
		scheduled: 'Scheduled',
		ended: 'Ended',
		off: 'Off',
		'used up': 'Used up'
	};

	function when(o: { startsAt: Date | null; endsAt: Date | null }) {
		if (o.startsAt && o.endsAt) return `${formatDate(o.startsAt)} – ${formatDate(o.endsAt)}`;
		if (o.endsAt) return `Until ${formatDate(o.endsAt)}`;
		if (o.startsAt) return `From ${formatDate(o.startsAt)}`;
		return 'No end date';
	}
</script>

<svelte:head><title>Offers · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<PageHeader
		title="Offers"
		description="Coupon codes and automatic discounts. Each order gets one offer: the one that saves the shopper most."
	>
		{#snippet actions()}
			<Button href="/admin/offers/referral" variant="secondary" icon="redeem">
				Refer a friend
			</Button>
			<Button href="/admin/offers/new" icon="add">New offer</Button>
		{/snippet}
	</PageHeader>

	<Notify param="saved" message="Offer saved." />
	<Notify param="deleted" message="Offer deleted." />
	<Notify on={form} message={form && 'done' in form ? form.done : null} />
	{#if form && 'error' in form}<Alert tone="danger">{form.error}</Alert>{/if}

	{#if data.offers.length === 0}
		<EmptyState icon="sell" title="No offers yet">
			Create a coupon code to share with customers, or an automatic discount that applies in the
			cart by itself.
			{#snippet action()}
				<Button href="/admin/offers/new" icon="add">New offer</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<section class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-ui">
					<thead class="border-b border-line bg-surface-2 text-left text-meta text-ink-mute">
						<tr>
							<th class="px-4 py-2.5 font-medium">Offer</th>
							<th class="px-4 py-2.5 font-medium">Status</th>
							<th class="px-4 py-2.5 text-right font-medium">Used</th>
							<th class="px-4 py-2.5 text-right font-medium">Discount given</th>
							<th class="px-4 py-2.5 font-medium"><span class="sr-only">Actions</span></th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.offers as o (o.id)}
							<tr class="align-top">
								<td class="px-4 py-3">
									<a href="/admin/offers/{o.id}" class="font-medium text-ink hover:underline">
										{o.name}
									</a>
									<div class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-mute">
										{#if o.code}
											<span class="rounded bg-surface-2 px-1.5 font-mono text-ink-soft">
												{o.code}
											</span>
										{:else}
											<span>Automatic</span>
										{/if}
										<span>{offerSummary(o)}</span>
										{#if o.minSubtotalPaise}<span>on {formatINR(o.minSubtotalPaise)}+</span>{/if}
										{#if o.firstOrderOnly}<span>First order</span>{/if}
									</div>
									<div class="mt-0.5 text-xs text-ink-faint">{when(o)}</div>
								</td>
								<td class="px-4 py-3"><Badge tone={tones[o.status]}>{labels[o.status]}</Badge></td>
								<td class="num px-4 py-3 text-ink">
									{formatNumber(o.used)}{#if o.usageLimit != null}<span class="text-ink-mute">
											/ {formatNumber(o.usageLimit)}
										</span>{/if}
								</td>
								<td class="num px-4 py-3 text-ink">{formatINR(o.discountGivenPaise)}</td>
								<td class="px-4 py-3 text-right">
									<form
										method="POST"
										action="?/toggle"
										use:enhance={() => {
											busy = o.id;
											return async ({ update }) => {
												await update();
												busy = null;
											};
										}}
									>
										<input type="hidden" name="id" value={o.id} />
										<input type="hidden" name="active" value={o.active ? 'false' : 'true'} />
										<Button type="submit" variant="ghost" size="sm" loading={busy === o.id}>
											{o.active ? 'Switch off' : 'Switch on'}
										</Button>
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
		<p class="text-xs text-ink-mute">
			Uses and discount count paid orders. A cancelled order gives its use back.
		</p>
	{/if}
</div>
