<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';

	let { data } = $props();

	const base = $derived(`/insights/reports/${data.report}`);
	const q = $derived(data.period ? `?period=${data.period.key}` : '');
	/** One row as a PDF: a GST sales row is a real tax invoice, the rest print as a record. */
	const rowPdf = (id: string) =>
		data.report === 'gst'
			? `/billing/subscriptions/invoice/${id}?download=1`
			: `${base}/print${q ? `${q}&` : '?'}id=${id}`;

	/** Columns that hold only numbers (amounts, rates) are right-aligned. */
	const numeric = $derived(
		data.header.map((_, i) =>
			data.rows.every((r) => r[i] == null || r[i] === '' || /^-?\d+(\.\d+)?$/.test(String(r[i])))
		)
	);

	const th =
		'px-4 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase';
</script>

<svelte:head><title>{data.label} · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<a
		href="/insights/reports"
		class="inline-flex items-center gap-1 text-ui text-ink-mute hover:text-ink"
	>
		<Icon name="arrow_back" size={16} /> Reports
	</a>

	<PageHeader title={data.label}>
		{#snippet actions()}
			{#if data.period}
				<SelectField
					label="Period"
					name="period"
					hideLabel
					value={data.period.key}
					options={data.periods.map((p) => ({ value: p.key, label: p.label }))}
					onchange={(e) =>
						goto(`?period=${e.currentTarget.value}`, { noScroll: true, replaceState: true })}
				/>
			{/if}
			{#if data.total}
				<Button href="{base}/csv{q}" variant="secondary" icon="download" data-sveltekit-reload>
					CSV
				</Button>
				<Button href="{base}/print{q}" icon="picture_as_pdf" target="_blank" rel="noopener">
					PDF
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	<section class="card overflow-hidden" aria-label={data.label}>
		{#if data.total}
			<div class="max-h-[70vh] overflow-auto">
				<table class="w-full text-left">
					<thead class="sticky top-0 z-10">
						<tr class="bg-surface-2">
							{#each data.header as h, i (i)}
								<th scope="col" class="{th} {numeric[i] ? 'text-right' : ''}">{h}</th>
							{/each}
							{#if data.rowPdf}
								<th scope="col" class="{th} sticky right-0 bg-surface-2 text-right">
									<span class="sr-only">Download</span>
								</th>
							{/if}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each data.rows as row, r (data.ids[r])}
							<tr class="group text-ui text-ink-soft hover:bg-surface-2">
								{#each row as cell, i (i)}
									<td
										class="px-4 py-2.5 whitespace-nowrap {numeric[i]
											? 'text-right tabular-nums'
											: ''}"
									>
										{cell ?? ''}
									</td>
								{/each}
								{#if data.rowPdf}
									<td
										class="sticky right-0 bg-surface px-3 py-1.5 text-right group-hover:bg-surface-2"
									>
										<Button
											href={rowPdf(data.ids[r]!)}
											size="sm"
											variant="ghost"
											icon="picture_as_pdf"
											target="_blank"
											rel="noopener"
											aria-label="Download {row[0]} as PDF"
										>
											PDF
										</Button>
									</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="border-t border-line px-5 py-2.5 text-meta text-ink-mute">
				{#if data.total > data.rows.length}
					Showing the first {data.rows.length} of {data.total}. The downloads have them all.
				{:else}
					{data.total}
					{data.total === 1 ? 'row' : 'rows'}{data.period ? ` · ${data.period.label}` : ''}
				{/if}
			</p>
		{:else}
			<div class="p-5">
				<EmptyState icon="description" title="Nothing in this period" />
			</div>
		{/if}
	</section>
</div>
