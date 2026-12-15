<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import MonthlyRevenueChart from '$lib/components/billing/MonthlyRevenueChart.svelte';
	import { formatDate, formatINR, formatNumber } from '$lib/format';
	import { formatPhone } from '$lib/phone';
	import { durationLabel } from '$lib/plans';
	import { ANALYTICS_PERIODS, PERIOD_LABEL, renewalRate } from '$lib/analytics';

	let { data } = $props();

	const DAY = 24 * 60 * 60 * 1000;
	const daysLeft = (end: Date | string | null) =>
		end ? Math.max(0, Math.ceil((new Date(end).getTime() - data.now) / DAY)) : 0;

	const rate = $derived(renewalRate(data.stats.ended, data.stats.renewed));
	const planTotal = $derived(data.plans.reduce((s, p) => s + p.taxablePaise, 0));
	const periodLabel = $derived(PERIOD_LABEL[data.period].toLowerCase());

	const gstHint = (t: { gstPaise: number; invoices: number }) =>
		`+ ${formatINR(t.gstPaise)} GST · ${formatNumber(t.invoices)} invoice${t.invoices === 1 ? '' : 's'}`;
</script>

<svelte:head><title>Analytics · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-8">
	<PageHeader
		title="Analytics"
		description="SymphoKart’s subscription revenue and how merchants renew. Revenue is counted before GST, in the month its invoice was issued."
	>
		{#snippet actions()}
			<form method="GET" class="flex items-center gap-2">
				<label for="period" class="text-ui text-ink-mute">Period</label>
				<select
					id="period"
					name="period"
					class="h-9 rounded-xl border border-line-2 bg-surface px-2.5 text-ui text-ink focus:border-brand focus:outline-none"
					onchange={(e) => e.currentTarget.form?.requestSubmit()}
				>
					{#each ANALYTICS_PERIODS as p (p)}
						<option value={p} selected={data.period === p}>{PERIOD_LABEL[p]}</option>
					{/each}
				</select>
				<noscript><button type="submit" class="text-ui underline">Apply</button></noscript>
			</form>
		{/snippet}
	</PageHeader>

	<!-- 1. Revenue -->
	<section class="space-y-4" aria-labelledby="revenue-heading">
		<h2 id="revenue-heading" class="text-title font-semibold text-ink">Revenue</h2>
		<div class="grid gap-4 sm:grid-cols-3">
			<StatTile
				label="This month"
				value={formatINR(data.totals.thisMonth.taxablePaise)}
				icon="payments"
				hint={gstHint(data.totals.thisMonth)}
			/>
			<StatTile
				label="Last month"
				value={formatINR(data.totals.lastMonth.taxablePaise)}
				icon="history"
				tone="var(--color-info)"
				hint={gstHint(data.totals.lastMonth)}
			/>
			<StatTile
				label={data.fy}
				value={formatINR(data.totals.thisFy.taxablePaise)}
				icon="account_balance"
				tone="var(--color-ink-soft)"
				hint={gstHint(data.totals.thisFy)}
			/>
		</div>

		<div class="card p-5">
			<h3 class="mb-4 text-ui font-semibold text-ink">Last 12 months</h3>
			<MonthlyRevenueChart months={data.months} />
		</div>

		<div class="card overflow-hidden">
			<div class="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4 pb-3">
				<h3 class="text-ui font-semibold text-ink">Revenue by plan</h3>
				<span class="text-meta text-ink-mute">{PERIOD_LABEL[data.period]}</span>
			</div>
			{#if data.plans.length}
				<table class="w-full text-left">
					<thead>
						<tr class="bg-surface-2">
							{#each ['Plan', 'Sold', 'Share', 'Before GST'] as h, i (h)}
								<th
									scope="col"
									class="px-5 py-2.5 text-2xs font-semibold tracking-[0.05em] text-ink-mute uppercase {i ===
										1 || i === 3
										? 'text-right'
										: ''}"
								>
									{h}
								</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.plans as p (`${p.planName}-${p.months}`)}
							{@const share = planTotal ? (p.taxablePaise / planTotal) * 100 : 0}
							<tr class="text-ui text-ink-soft">
								<td class="px-5 py-3 font-medium text-ink">
									{p.planName ?? durationLabel(p.months)}
								</td>
								<td class="px-5 py-3 text-right tabular-nums">{formatNumber(p.sold)}</td>
								<td class="w-2/5 px-5 py-3">
									<div class="flex items-center gap-2">
										<div class="h-2 flex-1 rounded-full bg-surface-2" aria-hidden="true">
											<div
												class="h-2 rounded-full bg-brand"
												style="width: max(4px, {share}%)"
											></div>
										</div>
										<span class="w-10 text-right text-meta tabular-nums">{Math.round(share)}%</span>
									</div>
								</td>
								<td class="px-5 py-3 text-right font-semibold text-ink tabular-nums">
									{formatINR(p.taxablePaise)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{:else}
				<p class="px-5 pb-5 text-ui text-ink-mute">No plans invoiced {periodLabel}.</p>
			{/if}
		</div>
	</section>

	<!-- 3. Subscriptions and renewals -->
	<section class="space-y-4" aria-labelledby="subs-heading">
		<h2 id="subs-heading" class="text-title font-semibold text-ink">Subscriptions and renewals</h2>
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
			<StatTile
				label="Active subscriptions"
				value={data.stats.activeStores}
				icon="verified"
				hint="Stores with a paid plan running today"
			/>
			<StatTile
				label="Ending in 30 days"
				value={data.ending.length}
				icon="event_upcoming"
				tone="var(--color-warning)"
				hint="Not renewed yet"
			/>
			<StatTile
				label="Renewal rate"
				value={rate == null ? '—' : `${rate}%`}
				icon="autorenew"
				tone="var(--color-info)"
				hint={data.stats.ended
					? `${data.stats.renewed} of ${data.stats.ended} that ended ${periodLabel} renewed`
					: `None ended ${periodLabel}`}
			/>
			<StatTile
				label="Ended, not renewed"
				value={data.ended.length}
				icon="event_busy"
				tone="var(--color-danger)"
				hint="Stores to win back"
			/>
		</div>

		{#snippet subscriptionTable(
			rows: typeof data.ending,
			whenLabel: string,
			when: (r: (typeof data.ending)[number]) => string,
			empty: string
		)}
			{#if rows.length}
				<div class="overflow-x-auto">
					<table class="w-full text-left">
						<thead>
							<tr class="bg-surface-2">
								{#each ['Store', 'Owner', 'Plan', whenLabel] as h (h)}
									<th
										scope="col"
										class="px-5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase"
									>
										{h}
									</th>
								{/each}
							</tr>
						</thead>
						<tbody class="divide-y divide-line">
							{#each rows as r (r.subscriptionId)}
								<tr class="text-ui text-ink-soft">
									<td class="px-5 py-3">
										<a
											href="/stores/{r.storeId}"
											class="font-semibold text-ink hover:text-brand-strong"
										>
											{r.storeName}
										</a>
										<div class="mt-0.5"><StoreStatusBadge status={r.storeStatus} /></div>
									</td>
									<td class="px-5 py-3">
										{r.ownerName ?? '—'}
										{#if r.ownerEmail}<div class="text-meta text-ink-mute">{r.ownerEmail}</div>{/if}
										{#if r.ownerPhone}
											<div class="text-meta text-ink-mute tabular-nums">
												{formatPhone(r.ownerPhone)}
											</div>
										{/if}
									</td>
									<td class="px-5 py-3 whitespace-nowrap">
										{r.planName ?? durationLabel(r.months)}
										<div class="text-meta text-ink-mute">{formatINR(r.totalPaise)} incl. GST</div>
									</td>
									<td class="px-5 py-3 whitespace-nowrap tabular-nums">{when(r)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="px-5 pb-5 text-ui text-ink-mute">{empty}</p>
			{/if}
		{/snippet}

		<div class="card overflow-hidden">
			<div class="px-5 pt-4 pb-3">
				<h3 class="text-ui font-semibold text-ink">Ending in the next 30 days</h3>
				<p class="text-meta text-ink-mute">
					Contact these merchants before their store goes offline.
				</p>
			</div>
			{@render subscriptionTable(
				data.ending,
				'Ends',
				(r) => {
					const d = daysLeft(r.endsAt);
					return `${formatDate(r.endsAt)} · ${d} day${d === 1 ? '' : 's'} left`;
				},
				'No subscription ends in the next 30 days.'
			)}
		</div>

		<div class="card overflow-hidden">
			<div class="px-5 pt-4 pb-3">
				<h3 class="text-ui font-semibold text-ink">Ended without renewal</h3>
				<p class="text-meta text-ink-mute">
					The store’s latest paid plan has ended and it has not paid again.
				</p>
			</div>
			{@render subscriptionTable(
				data.ended,
				'Ended',
				(r) => formatDate(r.endsAt),
				'Every store that had a plan has renewed.'
			)}
		</div>
	</section>
</div>
