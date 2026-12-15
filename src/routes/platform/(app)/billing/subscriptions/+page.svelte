<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatDate, formatINR } from '$lib/format';
	import { durationLabel } from '$lib/plans';

	let { data, form } = $props();

	let busy = $state<string | null>(null);

	const DAY = 24 * 60 * 60 * 1000;
	const TABS = [
		{ key: 'all', label: 'All' },
		{ key: 'awaiting', label: 'Awaiting payment' },
		{ key: 'active', label: 'Active' },
		{ key: 'ending', label: 'Ending in 30 days' },
		{ key: 'ended', label: 'Ended' }
	] as const;

	const tabHref = (key: string) => {
		const p = new URLSearchParams();
		if (key !== 'all') p.set('show', key);
		if (data.q) p.set('q', data.q);
		const qs = p.toString();
		return qs ? `?${qs}` : '?';
	};

	type Row = (typeof data.subscriptions)[number];
	function statusOf(s: Row) {
		if (s.status === 'awaiting_payment')
			return { tone: 'warning', label: 'Awaiting payment' } as const;
		const ends = s.endsAt ? new Date(s.endsAt).getTime() : 0;
		if (s.status === 'expired' || ends <= data.now)
			return { tone: 'neutral', label: 'Ended' } as const;
		const days = Math.ceil((ends - data.now) / DAY);
		return days <= 30
			? ({ tone: 'danger', label: `${days} day${days === 1 ? '' : 's'} left` } as const)
			: ({ tone: 'success', label: 'Active' } as const);
	}
</script>

<svelte:head><title>Subscriptions · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Subscriptions"
		description="Every merchant’s plan and payment. Open a paid subscription’s invoice to view, download or email it again."
	>
		{#snippet actions()}
			<form method="GET" class="flex items-center gap-2" data-sveltekit-keepfocus>
				{#if data.filter !== 'all'}<input type="hidden" name="show" value={data.filter} />{/if}
				<label class="sr-only" for="q">Search subscriptions</label>
				<input
					id="q"
					name="q"
					type="search"
					value={data.q}
					placeholder="Store, email, reference or invoice"
					class="h-9 w-64 rounded-xl border border-line-2 bg-surface px-2.5 text-ui text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none"
				/>
				<Button type="submit" variant="secondary" icon="search">Search</Button>
			</form>
		{/snippet}
	</PageHeader>

	{#if form?.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}
	{#if data.settingsMissing.length}
		<Alert tone="warning">
			New invoices are missing SymphoKart’s {data.settingsMissing.join(', ')}. Add them in
			<a href="/billing/settings" class="font-semibold underline">Billing settings</a>.
		</Alert>
	{/if}

	<nav class="flex flex-wrap gap-1.5" aria-label="Filter subscriptions">
		{#each TABS as t (t.key)}
			<a
				href={tabHref(t.key)}
				aria-current={data.filter === t.key ? 'page' : undefined}
				class="interactive inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold {data.filter ===
				t.key
					? 'border-brand bg-brand-soft text-brand-ink'
					: 'border-line bg-surface text-ink-soft hover:bg-surface-2'}"
			>
				{t.label}
				<span class="tabular-nums opacity-70">{data.counts[t.key]}</span>
			</a>
		{/each}
	</nav>

	{#if data.subscriptions.length}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr class="bg-surface-2">
							{#each ['Store', 'Plan', 'Amount', 'Status', 'Period', 'Invoice'] as h, i (i)}
								<th
									scope="col"
									class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase {i ===
										2 || i === 5
										? 'text-right'
										: ''}"
								>
									{h}
								</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.subscriptions as s (s.id)}
							{@const st = statusOf(s)}
							<tr class="text-ui text-ink-soft hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<a
										href="/stores/{s.storeId}"
										class="font-semibold text-ink hover:text-brand-strong"
									>
										{s.storeName}
									</a>
									<div class="text-meta text-ink-mute">{s.ownerEmail ?? ''}</div>
								</td>
								<td class="px-3.5 py-3 whitespace-nowrap">
									{s.planName ?? durationLabel(s.months)}
								</td>
								<td class="num px-3.5 py-3 text-right font-semibold whitespace-nowrap text-ink">
									{formatINR(s.totalPaise)}
									<div class="text-meta font-normal text-ink-mute">incl. GST</div>
								</td>
								<td class="px-3.5 py-3"><Badge tone={st.tone}>{st.label}</Badge></td>
								<td class="num px-3.5 py-3 whitespace-nowrap">
									{#if s.startsAt && s.endsAt}
										{formatDate(s.startsAt)} – {formatDate(s.endsAt)}
									{:else}
										<span class="text-ink-mute">Requested {formatDate(s.createdAt)}</span>
									{/if}
								</td>
								<td class="px-3.5 py-3 text-right whitespace-nowrap">
									{#if s.invoiceId}
										<div class="flex items-center justify-end gap-1.5">
											<Button
												href="/billing/subscriptions/invoice/{s.invoiceId}"
												size="sm"
												variant="secondary"
												icon="receipt_long"
												title="Open invoice {s.invoiceNumber}"
											>
												Invoice
											</Button>
											<Button
												href="/billing/subscriptions/invoice/{s.invoiceId}?download=1"
												size="sm"
												variant="ghost"
												icon="download"
												aria-label="Download invoice {s.invoiceNumber} as PDF"
												title="Download as PDF"
											/>
										</div>
										<div class="mt-0.5 font-mono text-[11px] text-ink-mute">{s.invoiceNumber}</div>
									{:else if s.status === 'awaiting_payment'}
										<Button href="/stores/{s.storeId}" size="sm" variant="ghost" icon="payments">
											Record payment
										</Button>
									{:else}
										<form
											method="POST"
											action="?/createInvoice"
											use:enhance={() => {
												busy = s.id;
												return async ({ update }) => {
													await update();
													busy = null;
												};
											}}
										>
											<input type="hidden" name="subscriptionId" value={s.id} />
											<Button type="submit" size="sm" icon="add" loading={busy === s.id}>
												Create invoice
											</Button>
										</form>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<EmptyState
			icon="autorenew"
			title={data.q ? 'No subscriptions match' : 'No subscriptions here'}
		>
			{data.q
				? 'Try another store name, email, payment reference or invoice number.'
				: 'A subscription starts when you onboard a merchant and choose their plan.'}
		</EmptyState>
	{/if}
</div>
