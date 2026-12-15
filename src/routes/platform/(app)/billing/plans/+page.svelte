<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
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

	/** The message from the last action on this plan's row, if any. */
	const rowMessage = (id: string) =>
		form && 'id' in form && form.id === id && form.form === 'row' ? form : null;

	const COLUMNS = ['Plan', 'Price', 'With GST', 'Per month', 'Stores', ''];
</script>

<svelte:head><title>Plans · Sympho Admin</title></svelte:head>

{#snippet planTable(plans: typeof data.plans, active: boolean)}
	<div class="card overflow-hidden">
		<div class="overflow-x-auto">
			<table class="w-full text-left">
				<thead>
					<tr class="border-b border-line">
						{#each COLUMNS as h, i (i)}
							<th
								scope="col"
								class="px-5 py-3 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase {i >
									0 && i < 5
									? 'text-right'
									: ''}"
							>
								{h}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-line">
					{#each plans as p (p.id)}
						{@const price = priceBreakdown(p)}
						{@const saving = planSaving(p, offered)}
						{@const msg = rowMessage(p.id)}
						<tr class="text-ui {active ? 'text-ink-soft' : 'text-ink-mute'} hover:bg-surface-2">
							<td class="px-5 py-3.5">
								<div class="flex items-center gap-2">
									<span class="font-semibold {active ? 'text-ink' : 'text-ink-soft'}">
										{p.name}
									</span>
									{#if active && saving.percent > 0}
										<span class="text-xs font-semibold text-brand-strong">
											Save {saving.percent}%
										</span>
									{/if}
								</div>
								<div class="text-meta text-ink-mute">{durationLabel(p.months)}</div>
							</td>
							<td class="px-5 py-3.5 text-right font-semibold text-ink tabular-nums">
								{formatINR(p.pricePaise)}
							</td>
							<td class="px-5 py-3.5 text-right tabular-nums">
								{formatINR(price.totalPaise)}
								<div class="text-meta text-ink-mute">GST {formatINR(price.gstPaise)}</div>
							</td>
							<td class="px-5 py-3.5 text-right tabular-nums">
								{p.months > 1 ? formatINR(monthlyPaise(p)) : '—'}
							</td>
							<td class="px-5 py-3.5 text-right tabular-nums">
								<span class="text-ink">{p.running}</span>
								<span class="text-ink-mute">running</span>
								<div class="text-meta text-ink-mute">{p.sold} sold</div>
							</td>
							<td class="px-5 py-3.5">
								<div class="flex items-center justify-end gap-1.5 whitespace-nowrap">
									{#if confirmDelete === p.id}
										<span class="mr-1 text-xs text-ink-mute">Delete?</span>
										<Button size="sm" variant="ghost" onclick={() => (confirmDelete = null)}>
											Cancel
										</Button>
										<form method="POST" action="?/delete" use:enhance={track(`del-${p.id}`)}>
											<input type="hidden" name="id" value={p.id} />
											<Button
												type="submit"
												size="sm"
												variant="destructive"
												loading={busy === `del-${p.id}`}
											>
												Yes, delete
											</Button>
										</form>
									{:else}
										<Button
											size="sm"
											variant="secondary"
											aria-label="Edit {p.name}"
											onclick={() => {
												editing = editing === p.id ? null : p.id;
												adding = false;
											}}
										>
											{editing === p.id ? 'Close' : 'Edit'}
										</Button>
										<form
											method="POST"
											action={active ? '?/retire' : '?/restore'}
											use:enhance={track(`act-${p.id}`)}
										>
											<input type="hidden" name="id" value={p.id} />
											<Button
												type="submit"
												size="sm"
												variant="secondary"
												loading={busy === `act-${p.id}`}
												aria-label={active ? `Stop offering ${p.name}` : `Offer ${p.name} again`}
												title={active
													? 'New merchants can no longer choose this plan. Stores already on it keep it.'
													: 'New merchants can choose this plan again.'}
											>
												{active ? 'Stop offering' : 'Offer again'}
											</Button>
										</form>
										{#if p.sold === 0}
											<Button
												size="sm"
												variant="destructive"
												aria-label="Delete {p.name}"
												title="Only plans that were never sold can be deleted"
												onclick={() => (confirmDelete = p.id)}
											>
												Delete
											</Button>
										{/if}
									{/if}
								</div>
							</td>
						</tr>
						{#if msg}
							<tr>
								<td
									colspan={COLUMNS.length}
									class="px-5 py-2 text-xs {msg.ok ? 'text-brand-strong' : 'text-danger-strong'}"
								>
									<p role="status">{msg.message}</p>
								</td>
							</tr>
						{/if}
						{#if editing === p.id}
							<tr class="bg-surface-2">
								<td colspan={COLUMNS.length} class="px-5 py-4">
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
											{p.sold === 1 ? 'store' : 'stores'} already on this plan keep their price.
										</p>
									{/if}
								</td>
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
	</div>
{/snippet}

<div class="mx-auto max-w-5xl space-y-8">
	<PageHeader
		title="Plans"
		description="The subscription plans offered when onboarding a merchant. Prices are before GST; {GST_RATE_PERCENT}% GST is added on top."
	>
		{#snippet actions()}
			{#if !adding}
				<Button
					icon="add"
					onclick={() => {
						adding = true;
						editing = null;
					}}
				>
					Add plan
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if form?.form === 'create' && form.ok}
		<Alert tone="success">{form.message}</Alert>
	{/if}

	{#if adding}
		<section class="space-y-3 border-b border-line pb-6" aria-labelledby="new-heading">
			<h2 id="new-heading" class="section-title">New plan</h2>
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
		</section>
	{/if}

	<section class="space-y-3" aria-labelledby="offered-heading">
		<h2 id="offered-heading" class="section-title">
			On offer <span class="font-normal text-ink-mute">{offered.length}</span>
		</h2>
		{#if offered.length}
			{@render planTable(offered, true)}
		{:else}
			<p class="text-ui text-ink-mute">
				No plan is on offer, so new merchants cannot be onboarded. Add a plan.
			</p>
		{/if}
	</section>

	{#if retired.length}
		<section class="space-y-3" aria-labelledby="retired-heading">
			<div>
				<h2 id="retired-heading" class="section-title">
					No longer offered <span class="font-normal text-ink-mute">{retired.length}</span>
				</h2>
				<p class="section-sub">
					New merchants cannot choose these. Stores already on them keep their plan until it ends.
				</p>
			</div>
			{@render planTable(retired, false)}
		</section>
	{/if}

	<p class="flex items-start gap-2 text-xs text-ink-mute">
		<Icon name="info" size={16} class="mt-px shrink-0" />
		Editing a plan changes it for new payment requests only. Every store keeps the name, length and price
		it was sold, and a payment email already sent keeps its amount. A plan that has been sold cannot be
		deleted: use Stop offering instead.
		{#if data.plans.length}
			Last change {formatDate(
				data.plans.reduce((a, p) => (p.updatedAt > a ? p.updatedAt : a), data.plans[0]!.updatedAt)
			)}.
		{/if}
	</p>
</div>
