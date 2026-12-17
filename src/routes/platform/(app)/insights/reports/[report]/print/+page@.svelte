<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import { formatDateTime } from '$lib/format';

	let { data } = $props();

	// Opened from a PDF button: go straight to the print dialog (Save as PDF).
	onMount(() => window.print());

	const NUMBER = /^-?\d+(\.\d+)?$/;
	const numeric = $derived(
		data.header.map((_, i) =>
			data.rows.every((r) => r[i] == null || r[i] === '' || NUMBER.test(String(r[i])))
		)
	);
	const title = $derived(data.single ? `${data.label} · ${data.rows[0]?.[0] ?? ''}` : data.label);
</script>

<svelte:head>
	<title>{title} · SymphoKart</title>
	<meta name="robots" content="noindex" />
	<!-- A whole report is wide: print it across the page; one row prints upright. -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- fixed CSS, nothing from the data -->
	{@html `<style>@page { size: A4 ${data.single ? 'portrait' : 'landscape'}; margin: 12mm; }</style>`}
</svelte:head>

<!-- Outside the console frame, so it prints as just the report. -->
<div class="min-h-dvh bg-canvas px-4 py-8 print:bg-white print:p-0">
	<div class="mx-auto mb-4 flex max-w-5xl justify-end gap-2 print:hidden">
		<Button onclick={() => window.print()} icon="picture_as_pdf">Save as PDF</Button>
	</div>

	<article
		class="mx-auto rounded-2xl border border-line bg-paper p-8 text-paper-ink print:rounded-none print:border-0 print:p-0 {data.single
			? 'max-w-2xl'
			: 'max-w-5xl'}"
	>
		<header class="flex items-start justify-between gap-6 border-b border-paper-ink/15 pb-4">
			<div>
				<h1 class="text-lg font-semibold">{title}</h1>
				<p class="text-xs text-paper-ink/60">
					{#if data.period}{data.period} ·
					{/if}Printed {formatDateTime(data.printedAt)}
				</p>
			</div>
			<p class="text-sm font-bold tracking-tight">SymphoKart</p>
		</header>

		{#if data.single}
			<dl class="mt-4 divide-y divide-paper-ink/10 text-[13px]">
				{#each data.header as h, i (i)}
					<div class="grid grid-cols-[12rem_1fr] gap-4 py-2">
						<dt class="text-paper-ink/60">{h}</dt>
						<dd class="break-words {numeric[i] ? 'tabular-nums' : ''}">
							{data.rows[0]?.[i] ?? ''}
						</dd>
					</div>
				{/each}
			</dl>
		{:else if data.rows.length}
			<table class="mt-4 w-full text-left text-[10px] leading-snug">
				<thead>
					<tr class="border-b border-paper-ink/20">
						{#each data.header as h, i (i)}
							<th class="px-1.5 py-1.5 font-semibold {numeric[i] ? 'text-right' : ''}">{h}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row, r (r)}
						<tr class="break-inside-avoid border-b border-paper-ink/10">
							{#each row as cell, i (i)}
								<td class="px-1.5 py-1 align-top {numeric[i] ? 'text-right tabular-nums' : ''}">
									{cell ?? ''}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
			<p class="mt-3 text-[10px] text-paper-ink/60">
				{data.rows.length}
				{data.rows.length === 1 ? 'row' : 'rows'}
			</p>
		{:else}
			<p class="mt-6 text-sm text-paper-ink/60">Nothing in this period.</p>
		{/if}
	</article>
</div>
