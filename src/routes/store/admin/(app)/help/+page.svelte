<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import { relativeTime } from '$lib/format';
	import {
		CATEGORY_LABEL,
		MESSAGE_MAX,
		STATUS_LABEL_MERCHANT,
		STATUS_TONE,
		SUBJECT_MAX,
		TICKET_CATEGORIES,
		ticketRef
	} from '$lib/tickets';

	let { data, form } = $props();

	const errors = $derived<Record<string, string>>((form && 'errors' in form && form.errors) || {});
	const values = $derived(
		(form && 'values' in form && form.values) || { subject: '', category: '', body: '' }
	);

	let writing = $state(false);
	let busy = $state(false);
	$effect(() => {
		if (Object.keys(errors).length || !data.tickets.length) writing = true;
	});

	const categoryOptions = TICKET_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));
</script>

<svelte:head><title>Help · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Help"
		description="Ask the SymphoKart team about anything in your store. We reply here and by email."
	>
		{#snippet actions()}
			{#if !writing}
				<Button icon="add" onclick={() => (writing = true)}>New ticket</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if writing}
		<form
			method="POST"
			action="?/create"
			class="card space-y-4 p-5"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update();
					busy = false;
				};
			}}
		>
			<h2 class="text-title font-semibold text-ink">What do you need help with?</h2>
			<div class="grid gap-4 sm:grid-cols-[1fr_16rem]">
				<TextField
					label="Title"
					name="subject"
					maxlength={SUBJECT_MAX}
					value={values.subject}
					error={errors.subject}
					placeholder="e.g. Payment missing for order #1042"
				/>
				<SelectField
					label="Topic"
					name="category"
					value={values.category}
					options={categoryOptions}
					placeholder="Choose a topic"
					error={errors.category}
				/>
			</div>
			<TextareaField
				label="Describe the problem"
				name="body"
				rows={6}
				maxlength={MESSAGE_MAX}
				value={values.body}
				error={errors.body}
				hint="What you did, what happened, and any order numbers. Never share passwords or payment keys."
			/>
			<p class="text-meta text-ink-mute">
				SymphoKart sees only what you write here. If we need to look inside your store, we will ask,
				and the store owner decides.
			</p>
			<div class="flex gap-2">
				<Button type="submit" icon="send" loading={busy}>Send to SymphoKart</Button>
				{#if data.tickets.length}
					<Button type="button" variant="ghost" onclick={() => (writing = false)}>Cancel</Button>
				{/if}
			</div>
		</form>
	{/if}

	{#if data.tickets.length}
		<section class="space-y-3" aria-labelledby="tickets-heading">
			<h2 id="tickets-heading" class="text-title font-semibold text-ink">Your tickets</h2>
			<ul class="card divide-y divide-line overflow-hidden">
				{#each data.tickets as t (t.id)}
					<li>
						<a
							href="/admin/help/{t.id}"
							class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-surface-2"
						>
							<div class="min-w-0 flex-1">
								<p class="truncate font-semibold text-ink">{t.subject}</p>
								<p class="text-meta text-ink-mute">
									<span class="font-mono">{ticketRef(t.number)}</span> · {CATEGORY_LABEL[
										t.category
									]} · by {t.authorName}
								</p>
							</div>
							{#if t.status !== 'open' && (!t.merchantSeenAt || new Date(t.merchantSeenAt) < new Date(t.lastMessageAt))}
								<Badge tone="info">New</Badge>
							{/if}
							<Badge tone={STATUS_TONE[t.status]}>
								{t.status === 'resolved'
									? 'Resolved by SymphoKart'
									: STATUS_LABEL_MERCHANT[t.status]}
							</Badge>
							<span class="w-24 text-right text-meta text-ink-mute">
								{relativeTime(t.lastMessageAt, data.now)}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{:else if !writing}
		<EmptyState icon="contact_support" title="No tickets yet">
			Raise a ticket whenever something in your store is not working.
		</EmptyState>
	{/if}
</div>
