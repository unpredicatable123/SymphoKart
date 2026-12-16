<script lang="ts">
	/** Ranked amounts as thin bars from one baseline, with every value written out. */
	let {
		rows
	}: {
		rows: { label: string; href?: string | null; value: string; note: string; amount: number }[];
	} = $props();
	const top = $derived(Math.max(1, ...rows.map((r) => r.amount)));
</script>

<ol class="space-y-3.5">
	{#each rows as r, i (i)}
		<li>
			<div class="flex items-baseline justify-between gap-3 text-ui">
				{#if r.href}
					<a
						href={r.href}
						title={r.label}
						class="line-clamp-2 min-w-0 wrap-anywhere text-ink hover:underline"
					>
						{r.label}
					</a>
				{:else}
					<span title={r.label} class="line-clamp-2 min-w-0 wrap-anywhere text-ink">{r.label}</span>
				{/if}
				<span class="shrink-0 font-medium text-ink tabular-nums">{r.value}</span>
			</div>
			<div class="mt-1.5 flex items-center gap-3">
				<div class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-r bg-surface-2" aria-hidden="true">
					<div
						class="h-full rounded-r bg-brand"
						style="width: {Math.max(0, (r.amount / top) * 100)}%"
					></div>
				</div>
				<span class="w-20 shrink-0 text-right text-xs text-ink-mute tabular-nums">{r.note}</span>
			</div>
		</li>
	{/each}
</ol>
