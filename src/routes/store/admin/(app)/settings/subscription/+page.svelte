<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate, formatINR } from '$lib/format';
	import { durationLabel, percentText, planSaving, priceBreakdown } from '$lib/plans';

	let { data, form } = $props();

	const DAY = 86_400_000;
	let busy = $state<string | null>(null);
	let plan = $state('');
	let cancelling = $state(false);

	const cur = $derived(data.current);
	const endsAt = $derived(cur?.endsAt ? new Date(cur.endsAt).getTime() : null);
	const paidUntil = $derived(data.paidUntil ? new Date(data.paidUntil).getTime() : null);
	const daysLeft = $derived(paidUntil ? Math.ceil((paidUntil - data.now) / DAY) : null);
	const ended = $derived(paidUntil !== null && paidUntil <= data.now);
	const planLabel = (p: { planName: string | null; months: number }) =>
		p.planName ?? durationLabel(p.months);

	const submit = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			cancelling = false;
			plan = '';
		};
	};
</script>

<svelte:head><title>Subscription · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Subscription"
		description="Your SymphoKart plan, renewing it, and the GST invoices for what you have paid."
	/>

	<Notify on={form} message={form?.tone === 'success' && form.message} />
	{#if form?.message && form.tone !== 'success'}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}

	{#if data.firstPayment}
		<Alert tone="info">
			Your first payment has not been confirmed yet. Pay with the QR code in the payment email from
			SymphoKart; your plan starts the day the payment is confirmed.
		</Alert>
	{/if}

	<!-- Current plan -->
	<section class="card p-5 sm:p-6" aria-labelledby="plan-heading">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 id="plan-heading" class="section-title">Current plan</h2>
			{#if !cur}
				<Badge tone="neutral">No plan yet</Badge>
			{:else if ended}
				<Badge tone="danger">Ended</Badge>
			{:else if daysLeft !== null && daysLeft <= 5}
				<Badge tone="warning">Ends in {daysLeft} {daysLeft === 1 ? 'day' : 'days'}</Badge>
			{:else}
				<Badge tone="success">Active</Badge>
			{/if}
		</div>

		{#if cur}
			<dl class="mt-4 grid gap-x-6 gap-y-3 text-ui sm:grid-cols-2">
				<div class="flex justify-between gap-4">
					<dt class="text-ink-mute">Plan</dt>
					<dd class="font-medium text-ink">{planLabel(cur)}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-ink-mute">Paid</dt>
					<dd class="text-ink tabular-nums">{formatINR(cur.totalPaise)} incl. GST</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-ink-mute">Runs</dt>
					<dd class="text-ink tabular-nums">
						{formatDate(cur.startsAt)} → {formatDate(cur.endsAt)}
					</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-ink-mute">{ended ? 'Ended' : 'Days left'}</dt>
					<dd class="text-ink tabular-nums">
						{#if ended}{formatDate(data.paidUntil)}{:else}{daysLeft}{/if}
					</dd>
				</div>
			</dl>

			{#if data.upcoming}
				<p class="mt-4 rounded-xl border border-line bg-surface-2 px-4 py-3 text-ui text-ink-soft">
					<Icon name="event_available" size={16} class="mr-1 align-[-3px] text-brand-strong" />
					Already renewed: <strong class="text-ink">{planLabel(data.upcoming)}</strong> runs
					{formatDate(data.upcoming.startsAt)} → {formatDate(data.upcoming.endsAt)}.
				</p>
			{:else if ended}
				<p class="mt-4 text-ui text-ink-soft">
					Your storefront is offline until you renew. Everything in your store is kept.
				</p>
			{:else if endsAt}
				<p class="mt-4 text-ui text-ink-mute">
					We email you 5 and 3 days before it ends. Your storefront goes offline on the end date
					unless you renew.
				</p>
			{/if}
		{:else if !data.firstPayment}
			<p class="mt-2 text-ui text-ink-mute">No paid plan yet.</p>
		{/if}
	</section>

	<!-- Renewal waiting for payment -->
	{#if data.pending && !data.firstPayment}
		<section class="card overflow-hidden" aria-labelledby="pay-heading">
			<div
				class="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5 sm:px-6"
			>
				<div>
					<h2 id="pay-heading" class="section-title">Renewal waiting for payment</h2>
					<p class="section-sub">Requested {formatDate(data.pending.createdAt)}</p>
				</div>
				<Badge tone="warning">Awaiting payment</Badge>
			</div>

			<div class="grid gap-6 p-5 sm:grid-cols-[14rem_1fr] sm:p-6">
				{#if data.pay}
					<!-- QR plate stays white so phones can read it (design.md §2.1). -->
					<div class="mx-auto size-56 rounded-xl border border-line bg-paper p-3">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG generated on our server -->
						{@html data.pay.qrSvg}
					</div>
				{/if}

				<div class="space-y-4">
					<dl class="grid gap-y-2 text-ui">
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Plan</dt>
							<dd class="font-medium text-ink">{planLabel(data.pending)}</dd>
						</div>
						{#if data.pending.discountPaise}
							<div class="flex justify-between gap-4">
								<dt class="text-ink-mute">Discount</dt>
								<dd class="text-ink tabular-nums">
									- {formatINR(data.pending.discountPaise)}
								</dd>
							</div>
						{/if}
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">
								Price + GST ({percentText(data.pending.gstRateBp)}%)
							</dt>
							<dd class="text-ink tabular-nums">
								{formatINR(data.pending.pricePaise)} + {formatINR(data.pending.gstPaise)}
							</dd>
						</div>
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Amount to pay</dt>
							<dd class="font-semibold text-ink tabular-nums">
								{formatINR(data.pending.totalPaise)}
							</dd>
						</div>
						{#if data.pay}
							<div class="flex justify-between gap-4">
								<dt class="text-ink-mute">Pay to (UPI)</dt>
								<dd class="font-mono text-[11.5px] text-ink select-all">{data.pay.upiId}</dd>
							</div>
						{/if}
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Note / reference</dt>
							<dd class="font-mono text-[11.5px] text-ink select-all">{data.pending.reference}</dd>
						</div>
					</dl>

					<p class="text-ui text-ink-soft">
						Scan with any UPI app; the amount and note are filled in. Once SymphoKart confirms the
						payment, the new plan starts {paidUntil && !ended
							? `when the current one ends (${formatDate(data.paidUntil)})`
							: 'that day'} and the GST invoice is emailed to you.
					</p>

					<div class="flex flex-wrap items-center gap-2">
						<Button
							href={data.pending.payUrl}
							target="_blank"
							rel="noopener"
							variant="secondary"
							icon="open_in_new"
						>
							Open payment page
						</Button>
						{#if cancelling}
							<form
								method="POST"
								action="?/cancel"
								use:enhance={submit('cancel')}
								class="flex gap-2"
							>
								<Button type="button" variant="ghost" onclick={() => (cancelling = false)}>
									Keep it
								</Button>
								<Button type="submit" variant="destructive" loading={busy === 'cancel'}>
									Yes, cancel renewal
								</Button>
							</form>
						{:else}
							<Button variant="ghost" onclick={() => (cancelling = true)}>Cancel renewal</Button>
						{/if}
					</div>
				</div>
			</div>
		</section>
	{:else if !data.firstPayment}
		<!-- Renew -->
		<section class="card p-5 sm:p-6" aria-labelledby="renew-heading">
			<h2 id="renew-heading" class="section-title">Renew</h2>
			<p class="section-sub mt-1">
				GST is added to the price. You get a UPI QR code to pay; the plan starts
				{paidUntil && !ended
					? `when your current plan ends on ${formatDate(data.paidUntil)}`
					: 'the day the payment is confirmed'}, so renewing early loses nothing.
			</p>

			{#if data.plans.length}
				<form method="POST" action="?/renew" use:enhance={submit('renew')} class="mt-4 space-y-4">
					<fieldset class="grid gap-3 sm:grid-cols-2">
						<legend class="sr-only">Plan</legend>
						{#each data.plans as p (p.id)}
							{@const price = priceBreakdown(p)}
							{@const saving = planSaving(p, data.plans)}
							<label
								class="interactive flex cursor-pointer items-start gap-3 rounded-2xl border border-line-2 bg-surface p-4 hover:border-ink-faint has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40"
							>
								<input
									type="radio"
									name="plan"
									value={p.id}
									bind:group={plan}
									required
									class="mt-1 accent-brand"
								/>
								<span class="min-w-0 flex-1">
									<span class="flex flex-wrap items-center gap-2">
										<span class="text-ui font-semibold text-ink">{p.name}</span>
										{#if p.discountBp > 0}
											<Badge tone="success" dot={false}>{percentText(p.discountBp)}% off</Badge>
										{:else if saving.percent > 0}
											<Badge tone="success" dot={false}>Save {saving.percent}%</Badge>
										{/if}
									</span>
									{#if p.name !== durationLabel(p.months)}
										<span class="block text-xs text-ink-mute">{durationLabel(p.months)}</span>
									{/if}
									<span class="mt-1 block text-ui text-ink-soft tabular-nums">
										{#if price.discountPaise}<s class="text-ink-mute">
												{formatINR(price.listPaise)}
											</s>{/if}
										{formatINR(price.pricePaise)} + GST {percentText(price.gstRateBp)}%
										{formatINR(price.gstPaise)}
									</span>
									<span class="mt-0.5 block text-xs text-ink-mute tabular-nums">
										Total <strong class="font-semibold text-ink">
											{formatINR(price.totalPaise)}
										</strong>
									</span>
								</span>
							</label>
						{/each}
					</fieldset>
					<Button type="submit" icon="autorenew" disabled={!plan} loading={busy === 'renew'}>
						Renew and get payment QR
					</Button>
				</form>
			{:else}
				<p class="mt-4 text-ui text-ink-mute">
					No plan is on offer right now. Raise a ticket from Help and SymphoKart will sort it out.
				</p>
			{/if}
		</section>
	{/if}

	<!-- Invoices -->
	<section class="space-y-3" aria-labelledby="invoices-heading">
		<h2 id="invoices-heading" class="text-title font-semibold text-ink">Invoices</h2>
		{#if data.invoices.length}
			<div class="card overflow-x-auto">
				<table class="w-full text-ui">
					<thead class="border-b border-line text-left text-meta text-ink-mute">
						<tr>
							<th class="px-5 py-3 font-medium">Invoice</th>
							<th class="px-5 py-3 font-medium">Period</th>
							<th class="px-5 py-3 font-medium">Issued</th>
							<th class="px-5 py-3 text-right font-medium">Amount</th>
							<th class="px-5 py-3"><span class="sr-only">Open</span></th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.invoices as inv (inv.id)}
							<tr>
								<td class="px-5 py-3 font-mono text-[11.5px] font-semibold text-ink">
									{inv.number}
								</td>
								<td class="px-5 py-3 text-ink-soft tabular-nums">
									{formatDate(inv.periodStart)} → {formatDate(inv.periodEnd)}
								</td>
								<td class="px-5 py-3 text-ink-soft tabular-nums">{formatDate(inv.issuedAt)}</td>
								<td class="px-5 py-3 text-right font-semibold text-ink tabular-nums">
									{formatINR(inv.totalPaise)}
								</td>
								<td class="px-5 py-3 text-right">
									<a
										href={inv.url}
										target="_blank"
										rel="noopener"
										class="link-underline inline-flex items-center gap-1 text-xs font-semibold text-brand-strong"
									>
										View or save PDF <Icon name="open_in_new" size={14} />
									</a>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<EmptyState icon="receipt_long" title="No invoices yet">
				A GST tax invoice is issued every time SymphoKart confirms a payment.
			</EmptyState>
		{/if}
	</section>
</div>
