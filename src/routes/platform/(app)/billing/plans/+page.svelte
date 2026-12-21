<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import { formatINR } from '$lib/format';
	import {
		DEFAULT_GST_RATE_BP,
		durationLabel,
		durationParts,
		percentText,
		priceBreakdown
	} from '$lib/plans';
	import PlanForm from './PlanForm.svelte';

	let { data, form } = $props();

	let adding = $state(false);
	let editing = $state<string | null>(null);
	let confirmDelete = $state<string | null>(null);
	let busy = $state<string | null>(null);

	type PlanRow = (typeof data.plans)[number];
	/** One list: plans on offer first, switched-off ones after them, each in their own order. */
	const plans = $derived([
		...data.plans.filter((p) => p.active),
		...data.plans.filter((p) => !p.active)
	]);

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

	const editValues = (p: PlanRow) => {
		const d = durationParts(p.months);
		return {
			name: p.name,
			length: String(d.count),
			unit: d.unit,
			price: rupees(p.pricePaise),
			gst: percentText(p.gstRateBp),
			discount: p.discountBp ? percentText(p.discountBp) : ''
		};
	};

	const COLUMNS = ['Plan', 'Price', 'Discount', 'GST', 'Total', 'Stores', '', 'On'];
	const RIGHT = new Set([1, 2, 3, 4, 5]);
</script>

<svelte:head><title>Plans · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<PageHeader title="Plans">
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
		<div class="card p-5">
			<PlanForm
				action="?/create"
				initial={(form?.form === 'create' && 'values' in form && form.values) || {
					name: '',
					length: '',
					unit: 'months',
					price: '',
					gst: percentText(DEFAULT_GST_RATE_BP),
					discount: ''
				}}
				errors={(form?.form === 'create' && 'errors' in form && form.errors) || {}}
				submitLabel="Add plan"
				oncancel={() => (adding = false)}
				ondone={() => (adding = false)}
			/>
		</div>
	{/if}

	{#if plans.length}
		<div class="card overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full text-left">
					<thead>
						<tr class="border-b border-line">
							{#each COLUMNS as h, i (i)}
								<th
									scope="col"
									class="px-5 py-3 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase {RIGHT.has(
										i
									)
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
							{@const msg = rowMessage(p.id)}
							<tr class="text-ui hover:bg-surface-2 {p.active ? 'text-ink-soft' : 'text-ink-mute'}">
								<td class="px-5 py-3.5">
									<div class="flex items-center gap-2">
										<span class="font-semibold {p.active ? 'text-ink' : 'text-ink-mute'}">
											{p.name}
										</span>
									</div>
									{#if p.name !== durationLabel(p.months)}
										<div class="text-meta text-ink-mute">{durationLabel(p.months)}</div>
									{/if}
								</td>
								<td class="px-5 py-3.5 text-right tabular-nums">{formatINR(p.pricePaise)}</td>
								<td class="px-5 py-3.5 text-right tabular-nums">
									{#if price.discountPaise}
										{percentText(p.discountBp)}%
										<div class="text-meta text-ink-mute">− {formatINR(price.discountPaise)}</div>
									{:else}
										<span class="text-ink-mute">—</span>
									{/if}
								</td>
								<td class="px-5 py-3.5 text-right tabular-nums">
									{percentText(p.gstRateBp)}%
									<div class="text-meta text-ink-mute">{formatINR(price.gstPaise)}</div>
								</td>
								<td class="px-5 py-3.5 text-right font-semibold text-ink tabular-nums">
									{formatINR(price.totalPaise)}
								</td>
								<td class="px-5 py-3.5 text-right tabular-nums">
									{p.running}
									<div class="text-meta text-ink-mute">{p.sold} sold</div>
								</td>
								<td class="px-5 py-3.5">
									<div class="flex items-center justify-end gap-1.5 whitespace-nowrap">
										{#if confirmDelete === p.id}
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
												onclick={() => {
													editing = editing === p.id ? null : p.id;
													adding = false;
												}}
											>
												{editing === p.id ? 'Close' : 'Edit'}
											</Button>
											<Button
												size="sm"
												variant="destructive"
												onclick={() => (confirmDelete = p.id)}
											>
												Delete
											</Button>
										{/if}
									</div>
								</td>
								<td class="px-5 py-3.5">
									<form
										method="POST"
										action={p.active ? '?/suspend' : '?/activate'}
										use:enhance={track(`state-${p.id}`)}
									>
										<input type="hidden" name="id" value={p.id} />
										<button
											type="submit"
											role="switch"
											aria-checked={p.active}
											aria-label="Offer {p.name}"
											title={p.active
												? 'On: offered at signup, onboarding and renewal'
												: 'Off: not offered; stores on it keep their subscription'}
											disabled={busy === `state-${p.id}`}
											class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:opacity-60 {p.active
												? 'bg-brand'
												: 'bg-line-strong'}"
										>
											<span
												class="inline-block size-5 rounded-full bg-surface shadow-sm transition-transform duration-200 {p.active
													? 'translate-x-5.5'
													: 'translate-x-0.5'}"
											></span>
										</button>
									</form>
								</td>
							</tr>
							{#if msg?.message}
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
												: editValues(p)}
											errors={form?.form === 'update' && form.id === p.id ? form.errors : {}}
											submitLabel="Save"
											oncancel={() => (editing = null)}
											ondone={() => (editing = null)}
										/>
									</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<p class="text-ui text-ink-mute">No plans yet.</p>
	{/if}
</div>
