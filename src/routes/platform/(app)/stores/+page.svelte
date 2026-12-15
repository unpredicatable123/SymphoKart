<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import StoresTable from './StoresTable.svelte';
	import { formatDate, formatINR, formatNumber } from '$lib/format';
	import { formatPhone } from '$lib/phone';
	import { durationLabel } from '$lib/plans';

	let { data, form } = $props();

	/** The unpaid store whose Confirm or Remove step is open. */
	let confirming = $state<string | null>(null);
	let removing = $state<string | null>(null);
	let busy = $state<string | null>(null);

	// A wrong UTR keeps that store's confirm step open with the error under the field.
	const utrError = $derived(
		form && 'field' in form && 'storeId' in form
			? { id: String(form.storeId), message: String(form.message) }
			: null
	);
	$effect(() => {
		if (utrError) confirming = utrError.id;
	});

	const track = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			if (!utrError) confirming = null;
			removing = null;
		};
	};

	// A renewal's store is already in the paid list, so it is counted once.
	const storeCount = $derived(data.stores.length + data.awaiting.filter((s) => !s.renewal).length);
</script>

<svelte:head><title>Stores · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<PageHeader
		title="Stores"
		description="Every merchant store, with its status and whether the owner has accepted their invite."
	>
		{#snippet actions()}
			<span class="text-ui text-ink-mute tabular-nums">
				{formatNumber(storeCount)}
				{storeCount === 1 ? 'store' : 'stores'}
			</span>
			<Button href="/stores/new" icon="add_business">Onboard merchant</Button>
		{/snippet}
	</PageHeader>

	{#if form?.message && !utrError}
		<Alert tone={form.tone}>{form.message}</Alert>
	{:else if data.deleted}
		<Alert tone="success">The store was deleted. Its address is free again.</Alert>
	{/if}

	{#if data.awaiting.length}
		<section class="space-y-3" aria-labelledby="awaiting-heading">
			<div>
				<h2 id="awaiting-heading" class="text-title font-semibold text-ink">
					Awaiting payment
					<span class="ml-1 text-ui font-normal text-ink-mute tabular-nums">
						{data.awaiting.length}
					</span>
				</h2>
				<p class="text-ui text-ink-mute">
					Find a credit for the amount with the reference as its note in SymphoKart’s bank or UPI
					app, then confirm with its UPI transaction ID. A new owner is emailed their setup invite
					and invoice straight away; a renewal starts when the current plan ends, and its invoice is
					emailed.
				</p>
			</div>

			<ul class="card divide-y divide-line overflow-hidden">
				{#each data.awaiting as s (s.id)}
					<li class="space-y-3 px-5 py-4">
						<div class="flex flex-wrap items-start gap-x-6 gap-y-3">
							<div class="min-w-48 flex-1">
								<div class="flex flex-wrap items-center gap-2">
									<a href="/stores/{s.id}" class="font-semibold text-ink hover:text-brand-strong">
										{s.name}
									</a>
									{#if s.renewal}<Badge tone="info">Renewal</Badge>{/if}
								</div>
								<p class="text-meta text-ink-mute">{s.host}</p>
								<p class="mt-1 text-meta text-ink-soft">
									{s.ownerName ?? '—'}{#if s.ownerEmail}
										· {s.ownerEmail}{/if}{#if s.ownerPhone}
										· <span class="tabular-nums">{formatPhone(s.ownerPhone)}</span>{/if}
								</p>
							</div>
							<dl class="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-meta">
								<dt class="text-ink-mute">Plan</dt>
								<dd class="text-ink-soft">{s.planName ?? durationLabel(s.months)}</dd>
								<dt class="text-ink-mute">Amount</dt>
								<dd class="font-semibold text-ink tabular-nums">{formatINR(s.totalPaise)}</dd>
								<dt class="text-ink-mute">Reference</dt>
								<dd class="font-mono text-ink">{s.reference}</dd>
								<dt class="text-ink-mute">Requested</dt>
								<dd class="text-ink-soft">{formatDate(s.requestedAt)}</dd>
							</dl>
							<div class="flex flex-wrap items-center gap-2 sm:ml-auto">
								{#if confirming !== s.id && removing !== s.id}
									<Button icon="check" onclick={() => (confirming = s.id)}>Confirm</Button>
									<Button variant="secondary" icon="delete" onclick={() => (removing = s.id)}>
										{s.renewal ? 'Cancel renewal' : 'Remove'}
									</Button>
									<form method="POST" action="?/resendPayment" use:enhance={track(`pay-${s.id}`)}>
										<input type="hidden" name="storeId" value={s.id} />
										<Button
											type="submit"
											variant="ghost"
											size="sm"
											icon="forward_to_inbox"
											loading={busy === `pay-${s.id}`}
											title="Send the QR code email again"
										>
											Resend payment email
										</Button>
									</form>
								{/if}
							</div>
						</div>

						{#if confirming === s.id}
							<form
								method="POST"
								action="?/markPaid"
								class="flex flex-col gap-3 rounded-xl border border-line bg-surface-2 p-4 sm:flex-row sm:items-end"
								use:enhance={track(`paid-${s.id}`)}
							>
								<input type="hidden" name="storeId" value={s.id} />
								<div class="flex-1">
									<TextField
										label="UPI transaction ID (UTR) of the {formatINR(s.totalPaise)} payment"
										name="upiTransactionId"
										placeholder="412345678901"
										autocomplete="off"
										required
										class="font-mono"
										hint="12 digits, from the bank statement or UPI app. One payment can confirm only one store."
										error={utrError?.id === s.id ? utrError.message : null}
									/>
								</div>
								<div class="flex gap-2">
									<Button type="button" variant="ghost" onclick={() => (confirming = null)}>
										Cancel
									</Button>
									<Button type="submit" icon="send" loading={busy === `paid-${s.id}`}>
										{s.renewal ? 'Confirm renewal' : 'Confirm and send invite'}
									</Button>
								</div>
							</form>
						{:else if removing === s.id}
							<form
								method="POST"
								action={s.renewal ? '?/cancelRenewal' : '?/deleteStore'}
								class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger-faint p-4"
								use:enhance={track(`del-${s.id}`)}
							>
								<input type="hidden" name="storeId" value={s.id} />
								<p class="text-ui text-ink-soft">
									{#if s.renewal}
										Cancel the renewal for <strong class="text-ink">{s.name}</strong>? Only the
										payment request is withdrawn; the store and its current plan stay. Only do this
										if no payment was made.
									{:else}
										Remove <strong class="text-ink">{s.name}</strong>? The store, its owner account
										and the payment request are deleted, and {s.host} is free again. Only do this if no
										payment was made.
									{/if}
								</p>
								<div class="flex gap-2">
									<Button type="button" variant="ghost" onclick={() => (removing = null)}>
										Cancel
									</Button>
									<Button
										type="submit"
										variant="destructive"
										icon="delete"
										loading={busy === `del-${s.id}`}
									>
										{s.renewal ? 'Yes, cancel renewal' : 'Yes, remove'}
									</Button>
								</div>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section class="space-y-3" aria-labelledby="all-heading">
		{#if data.awaiting.length}
			<h2 id="all-heading" class="text-title font-semibold text-ink">Paid stores</h2>
		{/if}
		{#if data.stores.length}
			<StoresTable stores={data.stores} now={data.now} />
		{:else}
			<EmptyState
				icon="storefront"
				title={data.awaiting.length ? 'No paid stores yet' : 'No stores yet'}
			>
				{data.awaiting.length
					? 'A store moves here once its payment is confirmed.'
					: 'Onboard a merchant to create their store and send the payment email.'}
			</EmptyState>
		{/if}
	</section>
</div>
