<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import SupportAccessPanel from '$lib/components/support/SupportAccessPanel.svelte';
	import { supportStatus, SUPPORT_STATUS_LABEL } from '$lib/support-access';
	import { relativeTime } from '$lib/format';
	import {
		CATEGORY_LABEL,
		PRIORITY_LABEL,
		PRIORITY_TONE,
		STATUS_LABEL_TEAM,
		STATUS_TONE,
		ticketRef
	} from '$lib/tickets';

	let { data, form } = $props();

	/** The ticket whose Support access panel is open in the list. */
	let openPanel = $state<string | null>(null);
	$effect(() => {
		// After asking, keep that ticket's panel open to show the result.
		const id = form && 'ticketId' in form ? form.ticketId : null;
		if (id) openPanel = id;
	});

	const requestsFor = (ticketId: string) => data.requests.filter((r) => r.ticketId === ticketId);

	/** What the row's button says: the newest request that is still open, if any. */
	function accessLabel(ticketId: string) {
		const open = requestsFor(ticketId)
			.map((r) => supportStatus(r, data.now))
			.find((s) => s === 'pending' || s === 'active');
		return open ? SUPPORT_STATUS_LABEL[open] : 'Support access';
	}

	const TABS = [
		{ key: 'open', label: 'Needs reply' },
		{ key: 'answered', label: 'Waiting on merchant' },
		{ key: 'mine', label: 'Assigned to me' },
		{ key: 'resolved', label: 'Resolved' },
		{ key: 'all', label: 'All' }
	] as const;

	const tabHref = (key: string) => {
		const p = new URLSearchParams();
		if (key !== 'open') p.set('show', key);
		if (data.q) p.set('q', data.q);
		const qs = p.toString();
		return qs ? `?${qs}` : '?';
	};
</script>

<svelte:head><title>Tickets · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader
		title="Tickets"
		description="Problems merchants raise from Help in their admin. Reply here; if you need to look inside the store, ask for support access from the ticket."
	>
		{#snippet actions()}
			<form method="GET" class="flex items-center gap-2" data-sveltekit-keepfocus>
				{#if data.filter !== 'open'}<input type="hidden" name="show" value={data.filter} />{/if}
				<label class="sr-only" for="q">Search tickets</label>
				<input
					id="q"
					name="q"
					type="search"
					value={data.q}
					placeholder="T-1001, subject, store or email"
					class="h-9 w-64 rounded-xl border border-line-2 bg-surface px-2.5 text-ui text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none"
				/>
				<Button type="submit" variant="secondary" icon="search">Search</Button>
			</form>
		{/snippet}
	</PageHeader>

	{#if form && 'message' in form && form.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}

	<nav class="flex flex-wrap gap-1.5" aria-label="Filter tickets">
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

	{#if data.tickets.length}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr class="bg-surface-2">
							{#each ['Ticket', 'Store', 'Priority', 'Status', 'Assigned', 'Last activity', ''] as h (h)}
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
						{#each data.tickets as t (t.id)}
							<tr class="text-ui text-ink-soft hover:bg-surface-2">
								<td class="px-3.5 py-3">
									<a
										href="/support/tickets/{t.id}"
										class="font-semibold text-ink hover:text-brand-strong"
									>
										{t.subject}
									</a>
									<div class="text-meta text-ink-mute">
										<span class="font-mono">{ticketRef(t.number)}</span> · {CATEGORY_LABEL[
											t.category
										]} · {t.messageCount} message{t.messageCount === 1 ? '' : 's'}
									</div>
								</td>
								<td class="px-3.5 py-3">
									<a href="/stores/{t.storeId}" class="text-ink hover:text-brand-strong">
										{t.storeName}
									</a>
									<div class="text-meta text-ink-mute">{t.authorName}</div>
								</td>
								<td class="px-3.5 py-3">
									<Badge tone={PRIORITY_TONE[t.priority]} dot={false}>
										{PRIORITY_LABEL[t.priority]}
									</Badge>
								</td>
								<td class="px-3.5 py-3">
									<Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL_TEAM[t.status]}</Badge>
								</td>
								<td class="px-3.5 py-3 whitespace-nowrap">
									{t.assigneeName ?? '—'}
								</td>
								<td class="px-3.5 py-3 whitespace-nowrap">
									{relativeTime(t.lastMessageAt, data.now)}
								</td>
								<td class="px-3.5 py-3 text-right whitespace-nowrap">
									<Button
										size="sm"
										variant={openPanel === t.id ? 'primary' : 'secondary'}
										icon="admin_panel_settings"
										aria-expanded={openPanel === t.id}
										aria-controls="access-{t.id}"
										onclick={() => (openPanel = openPanel === t.id ? null : t.id)}
									>
										{accessLabel(t.id)}
									</Button>
								</td>
							</tr>
							{#if openPanel === t.id}
								<tr id="access-{t.id}" class="bg-surface-2">
									<td colspan="7" class="px-3.5 py-4">
										<div class="max-w-xl">
											<h3 class="mb-2 text-ui font-semibold text-ink">
												Support access · {t.storeName}
											</h3>
											<SupportAccessPanel
												ticket={t}
												requests={requestsFor(t.id)}
												meId={data.meId}
												now={data.now}
												{form}
												startOpen={!requestsFor(t.id).length}
											/>
										</div>
									</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<EmptyState icon="support_agent" title={data.q ? 'No tickets match' : 'No tickets here'}>
			{data.q
				? 'Try a ticket number like T-1001, a store name or the merchant’s email.'
				: 'When a merchant asks for help from their admin, the ticket appears here.'}
		</EmptyState>
	{/if}
</div>
