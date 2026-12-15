<script lang="ts">
	import Icon from './Icon.svelte';

	/** KPI tile (design.md §6). `tone` is a CSS colour, usually a token var. */
	let {
		label,
		value,
		icon,
		tone = 'var(--color-brand)',
		hint
	}: {
		label: string;
		value: number | string;
		icon: string;
		tone?: string;
		hint?: string;
	} = $props();

	const display = $derived(
		typeof value === 'number' ? new Intl.NumberFormat('en-IN').format(value) : value
	);
</script>

<div class="card flex flex-col gap-3 px-5 py-4" style="--tone: {tone}">
	<div class="flex items-center justify-between gap-3">
		<span class="text-ui font-medium text-ink-mute">{label}</span>
		<span class="chip grid size-8 place-items-center rounded-lg">
			<Icon name={icon} size={18} />
		</span>
	</div>
	<div
		class="text-[clamp(1.75rem,2.6vw,2.125rem)] leading-none font-semibold tracking-[-0.035em] text-ink tabular-nums"
	>
		{display}
	</div>
	{#if hint}
		<p class="text-xs text-ink-mute">{hint}</p>
	{/if}
</div>

<style>
	.chip {
		background: color-mix(in oklab, var(--tone) 11%, transparent);
		color: var(--tone);
	}
</style>
