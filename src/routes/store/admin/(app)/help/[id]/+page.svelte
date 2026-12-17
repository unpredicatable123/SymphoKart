<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import TicketThread from '$lib/components/support/TicketThread.svelte';
	import { formatDateTime } from '$lib/format';
	import {
		CATEGORY_LABEL,
		MESSAGE_MAX,
		STATUS_LABEL_MERCHANT,
		STATUS_TONE,
		ticketRef
	} from '$lib/tickets';
	import {
		durationText,
		supportStatus,
		SUPPORT_STATUS_LABEL,
		SUPPORT_STATUS_TONE
	} from '$lib/support-access';

	let { data, form } = $props();

	const t = $derived(data.ticket);
	const access = $derived(data.access.map((r) => ({ ...r, state: supportStatus(r, data.now) })));

	let busy = $state<string | null>(null);
	let declining = $state<string | null>(null);

	const submit = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			declining = null;
		};
	};
</script>

<svelte:head><title>{ticketRef(t.number)} {t.subject} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<a href="/admin/help" class="inline-flex items-center gap-1 text-ui text-ink-mute hover:text-ink">
		<Icon name="arrow_back" size={16} /> Help
	</a>

	<header class="space-y-2">
		<div class="flex flex-wrap items-center gap-2">
			<span class="font-mono text-meta text-ink-mute">{ticketRef(t.number)}</span>
			{#if t.status === 'resolved'}
				<Badge tone="success">Resolved by SymphoKart</Badge>
				{#if t.resolvedAt}
					<span class="text-meta text-ink-mute">{formatDateTime(t.resolvedAt)}</span>
				{/if}
			{:else}
				<Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL_MERCHANT[t.status]}</Badge>
			{/if}
			<span class="text-meta text-ink-mute">{CATEGORY_LABEL[t.category]}</span>
		</div>
		<div class="flex flex-wrap items-start justify-between gap-3">
			<h1 class="text-2xl font-semibold text-ink">{t.subject}</h1>
			{#if t.status === 'resolved'}
				<form method="POST" action="?/reopen" use:enhance={submit('reopen')}>
					<Button type="submit" variant="secondary" icon="undo" loading={busy === 'reopen'}>
						Still a problem? Reopen
					</Button>
				</form>
			{/if}
		</div>
	</header>

	<Notify
		on={form}
		message={form && 'message' in form && form.tone === 'success' && form.message}
	/>
	{#if form && 'message' in form && form.message && form.tone !== 'success'}
		<Alert tone={form.tone}>{form.message}</Alert>
	{:else if data.created}
		<Alert tone="success">
			Ticket sent. The SymphoKart team will reply here, and we will email {t.authorEmail}.
		</Alert>
	{/if}

	{#each access as r (r.id)}
		{#if r.state === 'pending' || r.state === 'active'}
			<section
				class="card space-y-3 border-warning/40 p-5"
				aria-label="Support access request from {r.requestedBy}"
			>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="flex items-center gap-2">
						<Icon name="admin_panel_settings" />
						<h2 class="font-semibold text-ink">
							{r.state === 'pending'
								? `${r.requestedBy} asks to view your store`
								: `${r.requestedBy} can view your store`}
						</h2>
					</div>
					<Badge tone={SUPPORT_STATUS_TONE[r.state]}>{SUPPORT_STATUS_LABEL[r.state]}</Badge>
				</div>
				<p class="rounded-lg bg-surface-2 px-3 py-2 text-ui text-ink-soft">{r.reason}</p>
				<p class="text-ui text-ink-soft">
					{#if r.state === 'pending'}
						Read-only for <strong>{durationText(r.durationHours)}</strong> after approval. Never your
						payment keys, staff or domain, and every page they open is logged.
					{:else}
						Read-only until <strong>{formatDateTime(r.expiresAt)}</strong>.
					{/if}
					<a href="/admin/settings/support" class="font-medium underline">See the access log</a>.
				</p>

				{#if !data.isOwner}
					<p class="text-meta text-ink-mute">Only the store owner can answer this.</p>
				{:else if r.state === 'active'}
					<form method="POST" action="?/endAccess" use:enhance={submit('end' + r.id)}>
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
				{:else if declining === r.id}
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
			</section>
		{/if}
	{/each}

	<TicketThread messages={data.messages} mine="merchant" />

	<form method="POST" action="?/reply" class="card space-y-3 p-4" use:enhance={submit('reply')}>
		<TextareaField
			label={t.status === 'resolved' ? 'Reply to open this ticket again' : 'Reply'}
			name="body"
			rows={4}
			maxlength={MESSAGE_MAX}
			value={(form && 'body' in form && form.body) || ''}
			error={form && 'replyError' in form ? form.replyError : null}
		/>
		<div class="flex flex-wrap gap-2">
			<Button type="submit" icon="send" loading={busy === 'reply'}>Send reply</Button>
		</div>
	</form>
</div>
