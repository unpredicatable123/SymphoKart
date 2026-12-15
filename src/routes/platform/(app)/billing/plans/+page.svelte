<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate, formatINR } from '$lib/format';
	import {
		durationLabel,
		GST_RATE_PERCENT,
		monthlyPaise,
		planSaving,
		priceBreakdown
	} from '$lib/plans';
	import PlanForm from './PlanForm.svelte';

	let { data, form } = $props();

	let adding = $state(false);
	let editing = $state<string | null>(null);
	let confirmDelete = $state<string | null>(null);
	let busy = $state<string | null>(null);

	const offered = $derived(data.plans.filter((p) => p.active));
	const retired = $derived(data.plans.filter((p) => !p.active));

	const rupees = (paise: number) => (paise / 100).toLocaleString('en-IN');

	const track = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			confirmDelete = null;
		};
	};

	/** The message from the last action on this plan's card, if any. */
	const rowMessage = (id: string) =>
		form && 'id' in form && form.id === id && form.form === 'row' ? form : null;
</script>

<svelte:head><title>Plans · Sympho Admin</title></svelte:head>

{#snippet planCard(p: (typeof data.plans)[number])}
	{@const price = priceBreakdown(p)}
	{@const saving = planSaving(p, offered)}
	{@const msg = rowMessage(p.id)}
	<li class="card flex flex-col p-5 {p.active ? '' : 'opacity-80'}">
		{#if editing === p.id}
			<h3 class="mb-4 text-ui font-semibold text-ink">Edit {p.name}</h3>
			<PlanForm
				action="?/update"
				id={p.id}
				initial={form?.form === 'update' && form.id === p.id
					? form.values
					: { name: p.name, months: String(p.months), price: rupees(p.pricePaise) }}
				errors={form?.form === 'update' && form.id === p.id ? form.errors : {}}
				submitLabel="Save plan"
				oncancel={() => (editing = null)}
				ondone={() => (editing = null)}
			/>
			{#if p.sold > 0}
				<p class="mt-3 flex gap-1.5 text-xs text-ink-mute">
					<Icon name="info" size={15} class="mt-px shrink-0" />
					Changes apply to new payment requests only. The {p.sold}
					{p.sold === 1 ? 'store' : 'stores'} already sold this plan keep their price.
				</p>
			{/if}
		{:else}
			<div class="flex items-start justify-between gap-3">
				<div class="min-w-0">
					<h3 class="truncate text-base font-semibold text-ink">{p.name}</h3>
					<p class="text-xs text-ink-mute">{durationLabel(p.months)}</p>
				</div>
				<div class="flex flex-wrap justify-end gap-1.5">
					{#if saving.percent > 0 && p.active}
						<Badge tone="success" dot={false}>Save {saving.percent}%</Badge>
					{/if}
					{#if p.active}
						<Badge tone="live">Offered</Badge>
					{:else}
						<Badge tone="neutral">Retired</Badge>
					{/if}
				</div>
			</div>

			<p
				class="mt-4 text-[1.75rem] leading-none font-semibold tracking-tight text-ink tabular-nums"
			>
				{formatINR(p.pricePaise)}
			</p>
			<p class="mt-1.5 text-xs text-ink-mute tabular-nums">
				+ GST {formatINR(price.gstPaise)} =
				<strong class="font-semibold text-ink-soft">{formatINR(price.totalPaise)}</strong>
				{#if p.months > 1}· {formatINR(monthlyPaise(p))}/month{/if}
			</p>

			<dl class="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
				<div>
					<dt class="text-ink-mute">Running now</dt>
					<dd class="font-semibold text-ink tabular-nums">{p.running}</dd>
				</div>
				<div>
					<dt class="text-ink-mute">Sold in total</dt>
					<dd class="font-semibold text-ink tabular-nums">{p.sold}</dd>
				</div>
			</dl>

			{#if msg}
				<p class="mt-3 text-xs {msg.ok ? 'text-brand-strong' : 'text-danger-strong'}" role="status">
					{msg.message}
				</p>
			{/if}

			<div class="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
				{#if confirmDelete === p.id}
					<span class="mr-auto text-xs text-ink-mute">Delete this plan?</span>
					<Button size="sm" variant="secondary" onclick={() => (confirmDelete = null)}>
						Cancel
					</Button>
					<form method="POST" action="?/delete" use:enhance={track(`del-${p.id}`)}>
						<input type="hidden" name="id" value={p.id} />
						<Button type="submit" size="sm" variant="destructive" loading={busy === `del-${p.id}`}>
							Yes, delete
						</Button>
					</form>
				{:else}
					<Button
						size="sm"
						variant="secondary"
						icon="edit"
						onclick={() => {
							editing = p.id;
							adding = false;
						}}
					>
						Edit
					</Button>
					<form
						method="POST"
						action={p.active ? '?/retire' : '?/restore'}
						use:enhance={track(`act-${p.id}`)}
					>
						<input type="hidden" name="id" value={p.id} />
						<Button
							type="submit"
							size="sm"
							variant="ghost"
							icon={p.active ? 'visibility_off' : 'visibility'}
							loading={busy === `act-${p.id}`}
							title={p.active
								? 'Stop offering this plan to new stores'
								: 'Offer this plan to new stores again'}
						>
							{p.active ? 'Retire' : 'Offer again'}
						</Button>
					</form>
					{#if p.sold === 0}
						<Button
							size="sm"
							variant="ghost"
							icon="delete"
							class="ml-auto"
							aria-label="Delete {p.name}"
							title="Delete this plan (never sold)"
							onclick={() => (confirmDelete = p.id)}
						/>
					{/if}
				{/if}
			</div>
		{/if}
	</li>
{/snippet}

<div class="mx-auto max-w-6xl space-y-8">
	<PageHeader
		title="Plans"
		description="The subscription plans offered when onboarding a merchant. GST at {GST_RATE_PERCENT}% is added on top of each price."
	>
		{#snippet actions()}
			<Button
				icon="add"
				onclick={() => {
					adding = true;
					editing = null;
				}}
			>
				Add plan
			</Button>
		{/snippet}
	</PageHeader>

	{#if form?.form === 'create' && form.ok}
		<Alert tone="success">{form.message}</Alert>
	{/if}

	<section class="space-y-3" aria-labelledby="offered-heading">
		<h2 id="offered-heading" class="section-title">On offer ({offered.length})</h2>
		<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{#each offered as p (p.id)}
				{@render planCard(p)}
			{/each}

			{#if adding}
				<li class="card border-brand p-5">
					<h3 class="mb-4 text-ui font-semibold text-ink">New plan</h3>
					<PlanForm
						action="?/create"
						initial={(form?.form === 'create' && 'values' in form && form.values) || {
							name: '',
							months: '',
							price: ''
						}}
						errors={(form?.form === 'create' && 'errors' in form && form.errors) || {}}
						submitLabel="Add plan"
						oncancel={() => (adding = false)}
						ondone={() => (adding = false)}
					/>
				</li>
			{:else}
				<li>
					<button
						type="button"
						onclick={() => {
							adding = true;
							editing = null;
						}}
						class="interactive flex h-full min-h-48 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-2 text-ui text-ink-mute hover:border-brand hover:text-brand-strong"
					>
						<Icon name="add_circle" size={26} />
						Add a plan
					</button>
				</li>
			{/if}
		</ul>
	</section>

	{#if retired.length}
		<section class="space-y-3" aria-labelledby="retired-heading">
			<div>
				<h2 id="retired-heading" class="section-title">Retired ({retired.length})</h2>
				<p class="section-sub">
					Not offered to new stores. Stores already on them keep their plan until it ends.
				</p>
			</div>
			<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
				{#each retired as p (p.id)}
					{@render planCard(p)}
				{/each}
			</ul>
		</section>
	{/if}

	<p class="flex items-start gap-2 text-xs text-ink-mute">
		<Icon name="info" size={16} class="mt-px shrink-0" />
		Editing a plan changes it for new payment requests only. Every store keeps the name, length and price
		it was sold, and a payment email already sent keeps its amount. A plan that has been sold can be retired
		but not deleted.
		{#if data.plans.length}
			Last change {formatDate(
				data.plans.reduce((a, p) => (p.updatedAt > a ? p.updatedAt : a), data.plans[0]!.updatedAt)
			)}.
		{/if}
	</p>
</div>
