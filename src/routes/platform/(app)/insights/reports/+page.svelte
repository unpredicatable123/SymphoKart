<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { REPORTS, type ReportKey } from '$lib/reports';

	let { data } = $props();

	const keys = Object.keys(REPORTS) as ReportKey[];
	// The form starts from the report on screen, so View after a change shows the new one.
	let report = $derived<ReportKey>(data.view?.report ?? 'gst');
	let period = $derived(data.view?.period?.key ?? data.periods[0]!.key);
	const needsPeriod = $derived(REPORTS[report].period);

	/** Columns that hold only numbers (amounts, rates) are right-aligned. */
	const numeric = $derived(
		data.view
			? data.view.header.map((_, i) =>
					data.view!.rows.every(
						(r) => r[i] == null || r[i] === '' || /^-?\d+(\.\d+)?$/.test(String(r[i]))
					)
				)
			: []
	);

	const select =
		'h-10 w-full rounded-xl border border-line-2 bg-surface px-3 text-ui text-ink focus:border-brand focus:outline-none';
	const th =
		'px-4 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase';
</script>

<svelte:head><title>Reports · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<PageHeader title="Reports" />

	<form method="GET" class="card flex flex-wrap items-end gap-3 p-4" data-sveltekit-noscroll>
		<label class="flex min-w-52 flex-1 flex-col gap-1.5">
			<span class="text-ui font-medium text-ink-soft">Report</span>
			<select name="report" bind:value={report} class={select}>
				{#each keys as k (k)}
					<option value={k}>{REPORTS[k].label}</option>
				{/each}
			</select>
		</label>
		{#if needsPeriod}
			<label class="flex min-w-44 flex-col gap-1.5">
				<span class="text-ui font-medium text-ink-soft">Period</span>
				<select name="period" bind:value={period} class={select}>
					{#each data.periods as p (p.key)}
						<option value={p.key}>{p.label}</option>
					{/each}
				</select>
			</label>
		{/if}
		<Button type="submit" icon="visibility">View</Button>
	</form>

	{#if data.view}
		{@const v = data.view}
		<section class="card overflow-hidden" aria-labelledby="report-heading">
			<div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
				<div>
					<h2 id="report-heading" class="text-ui font-semibold text-ink">{v.label}</h2>
					<p class="text-meta text-ink-mute">
						{v.period ? `${v.period.label} · ` : ''}{v.total} {v.total === 1 ? 'row' : 'rows'}
					</p>
				</div>
				{#if v.total}
					<Button href={v.download} variant="secondary" icon="download" data-sveltekit-reload>
						Download CSV
					</Button>
				{/if}
			</div>

			{#if v.total}
				<div class="max-h-[65vh] overflow-auto">
					<table class="w-full text-left">
						<thead class="sticky top-0">
							<tr class="bg-surface-2">
								{#each v.header as h, i (i)}
									<th scope="col" class="{th} {numeric[i] ? 'text-right' : ''}">{h}</th>
								{/each}
							</tr>
						</thead>
						<tbody class="divide-y divide-line">
							{#each v.rows as row, r (r)}
								<tr class="text-ui text-ink-soft">
									{#each row as cell, i (i)}
										<td
											class="px-4 py-2.5 whitespace-nowrap {numeric[i]
												? 'text-right tabular-nums'
												: ''}"
										>
											{cell ?? ''}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				{#if v.total > v.rows.length}
					<p class="border-t border-line px-5 py-2.5 text-meta text-ink-mute">
						Showing the first {v.rows.length}. Download the CSV for all {v.total}.
					</p>
				{/if}
			{:else}
				<div class="p-5">
					<EmptyState icon="description" title="Nothing in this period" />
				</div>
			{/if}
		</section>
	{/if}
</div>
