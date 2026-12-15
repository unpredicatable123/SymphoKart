<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import TicketThread from '$lib/components/support/TicketThread.svelte';
	import SupportAccessPanel from '$lib/components/support/SupportAccessPanel.svelte';
	import { formatDateTime } from '$lib/format';
	import {
		CATEGORY_LABEL,
		PRIORITY_LABEL,
		PRIORITY_TONE,
		STATUS_LABEL_TEAM,
		STATUS_TONE,
		TICKET_PRIORITIES,
		TICKET_STATUSES,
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

	const statusOptions = TICKET_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL_TEAM[s] }));
	const priorityOptions = TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }));
	const teamOptions = $derived([
		{ value: '', label: 'Nobody yet' },
		...data.team.map((m) => ({
			value: m.id,
			label: m.id === data.meId ? `${m.name} (you)` : m.name
		}))
	]);
</script>

<svelte:head><title>{ref} {t.subject} · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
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
			<Badge tone={PRIORITY_TONE[t.priority]} dot={false}>{PRIORITY_LABEL[t.priority]}</Badge>
		</div>
		<h1 class="text-2xl font-semibold text-ink">{t.subject}</h1>
	</header>

	{#if form && 'message' in form && form.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}

	<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="space-y-5">
			<TicketThread messages={data.messages} mine="platform" />

			<form method="POST" action="?/reply" class="card space-y-3 p-4" use:enhance={submit('reply')}>
				<TextareaField
					label="Reply to {t.authorName}"
					name="body"
					rows={5}
					value={(form && 'body' in form && form.body) || ''}
					error={form && 'replyError' in form ? form.replyError : null}
					hint="The merchant is emailed and sees it in Help in their admin."
				/>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<label class="inline-flex items-center gap-2 text-ui text-ink-soft">
						<input type="checkbox" name="resolve" class="size-4 accent-brand" />
						Mark as resolved
					</label>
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

			<form
				method="POST"
				action="?/update"
				class="card space-y-3 p-4"
				use:enhance={submit('update')}
			>
				<h2 class="text-ui font-semibold text-ink">Manage</h2>
				<SelectField label="Status" name="status" value={t.status} options={statusOptions} />
				<SelectField
					label="Priority"
					name="priority"
					value={t.priority}
					options={priorityOptions}
				/>
				<SelectField
					label="Assigned to"
					name="assignee"
					value={t.assignedPlatformUserId ?? ''}
					options={teamOptions}
				/>
				<Button type="submit" variant="secondary" block loading={busy === 'update'}>Save</Button>
			</form>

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
