<script lang="ts">
	import { enhance } from '$app/forms';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { formatDate, formatINR, formatNumber } from '$lib/format';

	let { data, form } = $props();
	let busy = $state(false);
	// svelte-ignore state_referenced_locally
	let v = $state({ ...data.settings });
	const errors = $derived<Record<string, string | undefined>>(
		form && 'errors' in form ? (form.errors as Record<string, string>) : {}
	);
	const s = $derived(data.stats);
</script>

<svelte:head><title>Refer a friend · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<PageHeader
		title="Refer a friend"
		description="Customers share an invite link. Their friend saves on a first order, and the customer earns a coupon once it is delivered."
	>
		{#snippet actions()}
			<Button href="/admin/offers" variant="ghost" icon="arrow_back">Offers</Button>
		{/snippet}
	</PageHeader>

	<Notify on={form} message={form && 'saved' in form && 'Referral settings saved.'} />

	<form
		method="POST"
		class="card overflow-hidden"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<div class="p-5 sm:p-6">
			<label class="flex cursor-pointer items-start gap-3">
				<input
					type="checkbox"
					name="enabled"
					bind:checked={v.enabled}
					class="mt-0.5 rounded border-line-2"
				/>
				<span>
					<span class="section-title block">Let customers refer friends</span>
					<span class="section-sub block">
						Adds “Refer a friend” to their account and your store's footer. Coupons already earned
						stay valid if you switch it off.
					</span>
				</span>
			</label>
			<div class="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
				<TextField
					label="Friend gets (₹ off)"
					name="friend"
					inputmode="decimal"
					bind:value={v.friend}
					error={errors.friend}
					hint="On their first order at your store."
				/>
				<TextField
					label="Customer earns (₹ off)"
					name="reward"
					inputmode="decimal"
					bind:value={v.reward}
					error={errors.reward}
					hint="A coupon, emailed once the friend's order is delivered."
				/>
				<TextField
					label="Smallest order (₹)"
					name="minSubtotal"
					inputmode="decimal"
					bind:value={v.minSubtotal}
					error={errors.minSubtotal}
					hint="Both coupons need an order of at least this much."
				/>
				<TextField
					label="Earned coupon lasts (days)"
					name="days"
					type="number"
					min="7"
					max="365"
					inputmode="numeric"
					bind:value={v.days}
					error={errors.days}
				/>
			</div>
		</div>
		<div class="flex justify-end border-t border-line bg-surface-2 px-5 py-3 sm:px-6">
			<Button type="submit" loading={busy}>Save</Button>
		</div>
	</form>

	{#if s.friendOrders || s.rewardsEarned}
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			<StatTile icon="group_add" label="Friends' orders" value={formatNumber(s.friendOrders)} />
			<StatTile icon="payments" label="Sales from them" value={formatINR(s.friendSalesPaise)} />
			<StatTile
				icon="redeem"
				label="Coupons earned"
				value={formatNumber(s.rewardsEarned)}
				hint="{formatNumber(s.rewardsUsed)} used"
			/>
			<StatTile icon="sell" label="Discount given" value={formatINR(s.discountPaise)} />
		</div>
	{/if}

	{#if s.recent.length}
		<section class="card overflow-hidden">
			<h2 class="section-title p-5 pb-3 sm:px-6">Friends' orders</h2>
			<div class="overflow-x-auto">
				<table class="w-full text-ui">
					<thead class="border-y border-line bg-surface-2 text-left text-meta text-ink-mute">
						<tr>
							<th class="px-4 py-2.5 font-medium sm:pl-6">Order</th>
							<th class="px-4 py-2.5 font-medium">Friend</th>
							<th class="px-4 py-2.5 font-medium">Invited by</th>
							<th class="px-4 py-2.5 text-right font-medium">Total</th>
							<th class="px-4 py-2.5 font-medium">Reward</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each s.recent as r (r.orderId)}
							<tr>
								<td class="px-4 py-3 sm:pl-6">
									<a href="/admin/orders/{r.orderId}" class="font-medium text-ink hover:underline">
										#{r.number}
									</a>
									<div class="text-xs text-ink-mute">{formatDate(r.paidAt)}</div>
								</td>
								<td class="px-4 py-3 text-ink-soft">{r.friendName}</td>
								<td class="px-4 py-3 text-ink-soft">
									<a href="/admin/customers/a-{r.referrerId}" class="hover:underline">
										{r.referrerName}
									</a>
								</td>
								<td class="num px-4 py-3 text-ink">{formatINR(r.totalPaise)}</td>
								<td class="px-4 py-3">
									{#if r.rewarded}<Badge tone="success">Coupon sent</Badge>
									{:else if r.settled}<Badge tone="neutral">None: same phone number</Badge>
									{:else}<Badge tone="info">After delivery</Badge>{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>
