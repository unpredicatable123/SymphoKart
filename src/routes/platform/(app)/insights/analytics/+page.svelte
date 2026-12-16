<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import Badge, { type BadgeTone } from '$lib/components/Badge.svelte';
	import { formatINR } from '$lib/format';
	import { formatPhone } from '$lib/phone';

	let { data } = $props();

	/** The same page with some filters changed; empty values drop out of the URL. */
	function withParams(changes: Record<string, string>) {
		const q = new URLSearchParams(page.url.searchParams);
		for (const [k, v] of Object.entries(changes)) {
			if (v) q.set(k, v);
			else q.delete(k);
		}
		const s = q.toString();
		return s ? `?${s}` : page.url.pathname;
	}
	const go = (changes: Record<string, string>) =>
		goto(withParams(changes), { noScroll: true, keepFocus: true, replaceState: true });

	const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
		first: { label: 'Active', tone: 'success' },
		renewed: { label: 'Renewed', tone: 'info' },
		lapsed: { label: 'Not renewed', tone: 'danger' }
	};

	const select =
		'h-9 rounded-xl border border-line-2 bg-surface px-2.5 text-ui text-ink focus:border-brand focus:outline-none';
	const th =
		'px-5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase';
</script>

<svelte:head><title>Analytics · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-5xl space-y-8">
	<PageHeader title="Analytics" />

	<!-- Revenue for one month or one financial year -->
	<section class="space-y-3" aria-labelledby="revenue-heading">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 id="revenue-heading" class="section-title">Revenue</h2>
			<div class="flex flex-wrap items-center gap-2">
				<nav class="inline-flex rounded-xl border border-line bg-surface p-0.5" aria-label="Period">
					{#each [{ key: 'month', label: 'Month', first: data.months[0]!.key }, { key: 'year', label: 'Year', first: data.years[0]!.key }] as v (v.key)}
						<a
							href={withParams({ period: v.first })}
							data-sveltekit-noscroll
							data-sveltekit-replacestate
							aria-current={data.view === v.key ? 'page' : undefined}
							class="interactive rounded-lg px-3 py-1 text-xs font-semibold {data.view === v.key
								? 'bg-surface-3 text-ink'
								: 'text-ink-mute hover:text-ink'}"
						>
							{v.label}
						</a>
					{/each}
				</nav>
				<label class="sr-only" for="revenue-period">
					{data.view === 'year' ? 'Financial year' : 'Month'}
				</label>
				<select
					id="revenue-period"
					class={select}
					value={data.period}
					onchange={(e) => go({ period: e.currentTarget.value })}
				>
					{#each data.view === 'year' ? data.years : data.months as p (p.key)}
						<option value={p.key}>{p.label}</option>
					{/each}
				</select>
			</div>
		</div>

		<div class="card overflow-hidden">
			<table class="w-full text-left">
				<thead>
					<tr class="bg-surface-2">
						<th scope="col" class={th}>Plan</th>
						<th scope="col" class="{th} text-right">Payments</th>
						<th scope="col" class="{th} text-right">Amount</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-line">
					{#each data.revenue as r (r.plan)}
						<tr class="text-ui text-ink-soft">
							<td class="px-5 py-3 text-ink">{r.plan}</td>
							<td class="px-5 py-3 text-right tabular-nums">{r.invoices}</td>
							<td class="px-5 py-3 text-right tabular-nums">{formatINR(r.totalPaise)}</td>
						</tr>
					{:else}
						<tr>
							<td colspan="3" class="px-5 py-8 text-center text-ui text-ink-mute">No payments</td>
						</tr>
					{/each}
				</tbody>
				<tfoot>
					<tr class="border-t border-line-2 bg-surface-2 text-ui font-semibold text-ink">
						<td class="px-5 py-3">Total</td>
						<td class="px-5 py-3 text-right tabular-nums">
							{data.revenue.reduce((s, r) => s + r.invoices, 0)}
						</td>
						<td class="px-5 py-3 text-right tabular-nums">{formatINR(data.revenueTotal)}</td>
					</tr>
				</tfoot>
			</table>
		</div>
	</section>

	<!-- Merchants' subscriptions, by plan and status -->
	<section class="space-y-3" aria-labelledby="subs-heading">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 id="subs-heading" class="section-title">Subscriptions</h2>
			<div class="flex flex-wrap items-center gap-2">
				<label class="sr-only" for="subs-plan">Plan</label>
				<select
					id="subs-plan"
					class={select}
					value={data.plan}
					onchange={(e) => go({ plan: e.currentTarget.value })}
				>
					<option value="">All plans</option>
					{#each data.plans as p (p)}
						<option value={p}>{p}</option>
					{/each}
				</select>
				<label class="sr-only" for="subs-status">Status</label>
				<select
					id="subs-status"
					class={select}
					value={data.status}
					onchange={(e) => go({ status: e.currentTarget.value })}
				>
					<option value="">All</option>
					<option value="active">Active</option>
					<option value="renewed">Renewed</option>
					<option value="lapsed">Not renewed</option>
				</select>
			</div>
		</div>

		<nav class="flex flex-wrap gap-2" aria-label="Plan length">
			{#each [{ months: 0, label: 'All', count: data.lengthTotal }, ...data.lengths] as l (l.months)}
				<a
					href={withParams({ length: l.months ? String(l.months) : '' })}
					data-sveltekit-noscroll
					data-sveltekit-replacestate
					aria-current={data.length === l.months ? 'page' : undefined}
					class="interactive inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold {data.length ===
					l.months
						? 'border-ink bg-ink text-surface'
						: 'border-line-2 text-ink-soft hover:text-ink'}"
				>
					{l.label}
					<span class="tabular-nums opacity-70">{l.count}</span>
				</a>
			{/each}
		</nav>

		<div class="grid gap-4 sm:grid-cols-3">
			<StatTile label="Active" value={data.counts.active} icon="verified" />
			<StatTile
				label="Renewed"
				value={data.counts.renewed}
				icon="autorenew"
				tone="var(--color-info)"
			/>
			<StatTile
				label="Not renewed"
				value={data.counts.lapsed}
				icon="event_busy"
				tone="var(--color-danger)"
			/>
		</div>

		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr class="bg-surface-2">
							{#each ['Store', 'Owner', 'Plan', 'Status'] as h (h)}
								<th scope="col" class={th}>{h}</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.merchants as m (m.storeId)}
							<tr class="text-ui text-ink-soft">
								<td class="px-5 py-3">
									<a
										href="/stores/{m.storeId}"
										class="font-semibold text-ink hover:text-brand-strong"
									>
										{m.storeName}
									</a>
								</td>
								<td class="px-5 py-3">
									{m.ownerName ?? '—'}
									{#if m.ownerPhone}
										<span class="text-meta text-ink-mute tabular-nums">
											· {formatPhone(m.ownerPhone)}
										</span>
									{/if}
								</td>
								<td class="px-5 py-3 whitespace-nowrap">{m.plan}</td>
								<td class="px-5 py-3">
									<Badge tone={STATUS[m.status]!.tone}>{STATUS[m.status]!.label}</Badge>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="4" class="px-5 py-8 text-center text-ui text-ink-mute">No stores</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</section>
</div>
