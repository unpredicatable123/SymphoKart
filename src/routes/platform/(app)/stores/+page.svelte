<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import StoresTable from './StoresTable.svelte';
	import { formatDate, formatINR } from '$lib/format';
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
</script>

<svelte:head><title>Stores · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<PageHeader title="Stores">
		{#snippet actions()}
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
			<h2 id="awaiting-heading" class="section-title">Awaiting payment</h2>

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
											Resend email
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
										label="UPI transaction ID (UTR)"
										name="upiTransactionId"
										placeholder="412345678901"
										autocomplete="off"
										required
										class="font-mono"
										error={utrError?.id === s.id ? utrError.message : null}
									/>
								</div>
								<div class="flex gap-2">
									<Button type="button" variant="ghost" onclick={() => (confirming = null)}>
										Cancel
									</Button>
									<Button type="submit" icon="send" loading={busy === `paid-${s.id}`}>
										Confirm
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
									{s.renewal ? 'Cancel this renewal?' : `Remove ${s.name}?`}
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
										{s.renewal ? 'Yes, cancel' : 'Yes, remove'}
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
			<h2 id="all-heading" class="section-title">Paid stores</h2>
		{/if}
		{#if data.stores.length}
			<StoresTable stores={data.stores} now={data.now} />
		{:else}
			<EmptyState
				icon="storefront"
				title={data.awaiting.length ? 'No paid stores yet' : 'No stores yet'}
			/>
		{/if}
	</section>
</div>
