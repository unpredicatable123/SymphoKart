<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import TicketThread from '$lib/components/support/TicketThread.svelte';
	import SupportAccessPanel from '$lib/components/support/SupportAccessPanel.svelte';
	import { formatDateTime } from '$lib/format';
	import {
		CATEGORY_LABEL,
		STATUS_LABEL_TEAM,
		MESSAGE_MAX,
		STATUS_TONE,
		ticketRef
	} from '$lib/tickets';

	let { data, form } = $props();

	const t = $derived(data.ticket);
	const ref = $derived(ticketRef(t.number));

	let busy = $state<string | null>(null);

	const submit = (key: string, after?: () => void) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			after?.();
		};
	};
</script>

<svelte:head><title>{ref} {t.subject} · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<a
		href="/support/tickets"
		class="inline-flex items-center gap-1 text-ui text-ink-mute hover:text-ink"
	>
		<Icon name="arrow_back" size={16} /> Tickets
	</a>

	<header class="space-y-2">
		<div class="flex flex-wrap items-center gap-2">
			<span class="font-mono text-meta text-ink-mute">{ref}</span>
			<Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL_TEAM[t.status]}</Badge>
		</div>
		<h1 class="text-2xl font-semibold text-ink">{t.subject}</h1>
	</header>

	{#if form && 'message' in form && form.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}

	<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="space-y-5">
			<TicketThread messages={data.messages} mine="platform" />

			<form method="POST" action="?/reply" class="card space-y-3 p-4" use:enhance={submit('reply')}>
				<TextareaField
					label="Reply to {t.authorName}"
					name="body"
					rows={5}
					value={(form && 'body' in form && form.body) || ''}
					error={form && 'replyError' in form ? form.replyError : null}
				/>
				<div class="flex justify-end">
					<Button type="submit" icon="send" loading={busy === 'reply'}>Send reply</Button>
				</div>
			</form>
		</div>

		<aside class="space-y-4">
			<section class="card space-y-2 p-4 text-ui">
				<h2 class="font-semibold text-ink">Details</h2>
				<dl class="grid grid-cols-[6rem_1fr] gap-x-2 gap-y-1.5">
					<dt class="text-ink-mute">Store</dt>
					<dd>
						<a href="/stores/{t.storeId}" class="font-medium text-ink hover:text-brand-strong">
							{t.storeName}
						</a>
					</dd>
					<dt class="text-ink-mute">Raised by</dt>
					<dd class="min-w-0 break-words text-ink-soft">
						{t.authorName}<br /><span class="text-meta">{t.authorEmail}</span>
					</dd>
					<dt class="text-ink-mute">Topic</dt>
					<dd class="text-ink-soft">{CATEGORY_LABEL[t.category]}</dd>
					<dt class="text-ink-mute">Opened</dt>
					<dd class="text-ink-soft">{formatDateTime(t.createdAt)}</dd>
				</dl>
			</section>

			{#if t.status !== 'resolved'}
				<!-- Only the team closes a ticket, and the merchant is always told what was fixed. -->
				<form
					method="POST"
					action="?/resolve"
					class="card space-y-3 p-4"
					use:enhance={submit('resolve')}
				>
					<h2 class="text-ui font-semibold text-ink">Mark as resolved</h2>
					<TextareaField
						label="What was fixed?"
						name="note"
						rows={3}
						maxlength={MESSAGE_MAX}
						required
						placeholder="The GSTIN on your invoices is corrected."
						value={(form && 'note' in form && form.note) || ''}
						error={form && 'resolveError' in form ? form.resolveError : null}
						hint="Added to the conversation and emailed to the merchant."
					/>
					<Button type="submit" icon="task_alt" block loading={busy === 'resolve'}>
						Resolve and email
					</Button>
				</form>
			{:else}
				<section class="card space-y-3 p-4" aria-labelledby="resolved-heading">
					<h2 id="resolved-heading" class="flex items-center gap-2 text-ui font-semibold text-ink">
						<Icon name="task_alt" size={18} class="text-brand-strong" /> Resolved
					</h2>
					{#if t.resolvedAt}
						<p class="text-meta text-ink-mute">{formatDateTime(t.resolvedAt)}</p>
					{/if}
					<div class="flex flex-wrap gap-2">
						<form method="POST" action="?/resend" use:enhance={submit('resend')}>
							<Button
								type="submit"
								size="sm"
								variant={form && 'resend' in form ? 'primary' : 'secondary'}
								icon="forward_to_inbox"
								loading={busy === 'resend'}
							>
								Resend email
							</Button>
						</form>
						<form method="POST" action="?/reopen" use:enhance={submit('reopen')}>
							<Button
								type="submit"
								size="sm"
								variant="ghost"
								icon="undo"
								loading={busy === 'reopen'}
							>
								Reopen
							</Button>
						</form>
					</div>
				</section>
			{/if}

			<section id="support-access" class="card space-y-3 p-4" aria-labelledby="access-heading">
				<h2 id="access-heading" class="text-ui font-semibold text-ink">Support access</h2>
				<SupportAccessPanel
					ticket={t}
					requests={data.access}
					meId={data.meId}
					now={data.now}
					{form}
					startOpen={data.askAccess}
				/>
			</section>
		</aside>
	</div>
</div>
