<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { formatDateTime } from '$lib/format';
	import {
		durationText,
		supportStatus,
		SUPPORT_STATUS_LABEL,
		SUPPORT_STATUS_TONE
	} from '$lib/support-access';

	let { data, form } = $props();

	let busy = $state<string | null>(null);
	let declining = $state<string | null>(null);

	const rows = $derived(data.requests.map((r) => ({ ...r, state: supportStatus(r, data.now) })));
	const open = $derived(rows.filter((r) => r.state === 'pending' || r.state === 'active'));
	const past = $derived(rows.filter((r) => r.state !== 'pending' && r.state !== 'active'));

	const LOG_LABEL: Record<string, string> = {
		'support.requested': 'Asked for access',
		'support.cancelled': 'Withdrew the request',
		'support.approved': 'Approved access',
		'support.declined': 'Declined access',
		'support.ended': 'Ended access early',
		'support.entered': 'Opened your store',
		'support.viewed': 'Viewed',
		'support.left': 'Left your store'
	};

	const submit = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			declining = null;
		};
	};
</script>

<svelte:head><title>Support access · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Support access"
		description="Nobody from SymphoKart can see inside your store unless you say yes here. Approved access is read-only, never includes your payment keys, staff or domain, and ends by itself."
	/>

	<Notify on={form} message={form?.tone === 'success' && form.message} />
	{#if form?.message && form.tone !== 'success'}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}

	<section class="space-y-3" aria-labelledby="open-heading">
		<h2 id="open-heading" class="text-title font-semibold text-ink">Open requests</h2>
		{#if open.length}
			{#each open as r (r.id)}
				<article class="card space-y-3 p-5">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="font-semibold text-ink">{r.requestedBy} from SymphoKart</p>
							<p class="text-meta text-ink-mute">Asked {formatDateTime(r.createdAt)}</p>
						</div>
						<Badge tone={SUPPORT_STATUS_TONE[r.state]}>{SUPPORT_STATUS_LABEL[r.state]}</Badge>
					</div>
					<p class="rounded-lg bg-surface-2 px-3 py-2 text-ui text-ink-soft">{r.reason}</p>
					{#if r.ticketId}
						<a
							href="/admin/help/{r.ticketId}"
							class="text-ui font-medium text-brand-strong underline"
						>
							Open the ticket
						</a>
					{/if}

					{#if r.state === 'pending'}
						<p class="text-ui text-ink-soft">
							If you approve, they can view your store read-only for <strong>
								{durationText(r.durationHours)}
							</strong>. You can end it sooner.
						</p>
						{#if declining === r.id}
							<form
								method="POST"
								action="?/decline"
								class="space-y-3"
								use:enhance={submit('decline' + r.id)}
							>
								<input type="hidden" name="requestId" value={r.id} />
								<TextField
									label="Reason (optional)"
									name="declineReason"
									maxlength={300}
									hint="Shown to the SymphoKart team."
								/>
								<div class="flex gap-2">
									<Button type="submit" variant="destructive" loading={busy === 'decline' + r.id}>
										Decline
									</Button>
									<Button type="button" variant="ghost" onclick={() => (declining = null)}>
										Cancel
									</Button>
								</div>
							</form>
						{:else}
							<div class="flex flex-wrap gap-2">
								<form method="POST" action="?/approve" use:enhance={submit('approve' + r.id)}>
									<input type="hidden" name="requestId" value={r.id} />
									<Button type="submit" icon="check" loading={busy === 'approve' + r.id}>
										Approve for {durationText(r.durationHours)}
									</Button>
								</form>
								<Button variant="secondary" icon="close" onclick={() => (declining = r.id)}>
									Decline
								</Button>
							</div>
						{/if}
					{:else}
						<div class="flex flex-wrap items-center justify-between gap-3">
							<p class="text-ui text-ink-soft">
								Read-only access until <strong>{formatDateTime(r.expiresAt)}</strong>.
							</p>
							<form method="POST" action="?/end" use:enhance={submit('end' + r.id)}>
								<input type="hidden" name="requestId" value={r.id} />
								<Button
									type="submit"
									variant="destructive"
									icon="block"
									loading={busy === 'end' + r.id}
								>
									Decline access
								</Button>
							</form>
						</div>
					{/if}
				</article>
			{/each}
		{:else}
			<EmptyState icon="support_agent" title="No open requests">
				When the SymphoKart team needs to look inside your store, the request appears here and you
				get an email.
			</EmptyState>
		{/if}
	</section>

	{#if past.length}
		<section class="space-y-3" aria-labelledby="past-heading">
			<h2 id="past-heading" class="text-title font-semibold text-ink">Earlier requests</h2>
			<div class="card overflow-hidden">
				<div class="overflow-x-auto">
					<table class="w-full text-left">
						<thead>
							<tr class="bg-surface-2">
								{#each ['Asked', 'Who', 'Reason', 'Status'] as h (h)}
									<th
										scope="col"
										class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase"
									>
										{h}
									</th>
								{/each}
							</tr>
						</thead>
						<tbody class="divide-y divide-line">
							{#each past as r (r.id)}
								<tr class="text-ui text-ink-soft">
									<td class="num px-3.5 py-3 whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
									<td class="px-3.5 py-3 whitespace-nowrap">{r.requestedBy}</td>
									<td class="max-w-sm px-3.5 py-3">{r.reason}</td>
									<td class="px-3.5 py-3">
										<Badge tone={SUPPORT_STATUS_TONE[r.state]}>
											{SUPPORT_STATUS_LABEL[r.state]}
										</Badge>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</section>
	{/if}

	<section class="space-y-3" aria-labelledby="log-heading">
		<div>
			<h2 id="log-heading" class="text-title font-semibold text-ink">Access log</h2>
			<p class="text-ui text-ink-mute">Every request, decision and page viewed, newest first.</p>
		</div>
		{#if data.log.length}
			<div class="card overflow-hidden">
				<ul class="divide-y divide-line">
					{#each data.log as entry (entry.id)}
						<li class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2.5 text-ui">
							<span class="num w-40 shrink-0 text-meta text-ink-mute">
								{formatDateTime(entry.createdAt)}
							</span>
							<span class="font-medium text-ink">{entry.actorName ?? 'Someone'}</span>
							<span class="text-ink-soft">
								{LOG_LABEL[entry.action] ?? entry.action}
								{#if entry.path}<code class="font-mono text-meta text-ink">{entry.path}</code>{/if}
							</span>
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<p class="text-ui text-ink-mute">Nothing yet.</p>
		{/if}
	</section>
</div>
