<script lang="ts">
	import Icon from './Icon.svelte';

	/** KPI tile (design.md §6). `tone` is a CSS colour, usually a token var. */
	let {
		label,
		value,
		icon,
		tone = 'var(--color-brand)',
		hint,
		compact = false
	}: {
		label: string;
		value: number | string;
		icon: string;
		tone?: string;
		hint?: string;
		/** Smaller, for a row of many tiles; the hint shows on hover instead. */
		compact?: boolean;
	} = $props();

	const display = $derived(
		typeof value === 'number' ? new Intl.NumberFormat('en-IN').format(value) : value
	);
</script>

<div
	class="card flex min-w-0 flex-col {compact ? 'gap-2 px-3.5 py-3' : 'gap-3 px-5 py-4'}"
	style="--tone: {tone}"
	title={compact ? hint : undefined}
>
	<div class="flex items-center justify-between {compact ? 'gap-2' : 'gap-3'}">
		<span
			class="min-w-0 font-medium text-ink-mute {compact ? 'text-meta leading-tight' : 'text-ui'}"
		>
			{label}
		</span>
		<span class="chip grid shrink-0 place-items-center rounded-lg {compact ? 'size-6' : 'size-8'}">
			<Icon name={icon} size={compact ? 15 : 18} />
		</span>
	</div>
	<div
		class="leading-none font-semibold tracking-[-0.035em] text-ink tabular-nums {compact
			? 'text-2xl'
			: 'text-[clamp(1.75rem,2.6vw,2.125rem)]'}"
	>
		{display}
	</div>
	{#if hint}
		<p class="text-xs text-ink-mute {compact ? 'sr-only' : ''}">{hint}</p>
	{/if}
</div>

<style>
	.chip {
		background: color-mix(in oklab, var(--tone) 11%, transparent);
		color: var(--tone);
	}
</style>
