<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { changePercent } from '$lib/commerce/sales-period';

	/** How a figure moved against the previous period. Arrow and words, never colour alone. */
	let {
		now,
		before,
		cost = false
	}: {
		now: number;
		before: number;
		/** Money going out: a rise is not good news. */
		cost?: boolean;
	} = $props();
	const change = $derived(changePercent(now, before));
</script>

{#if change === null}
	<span class="text-xs text-ink-mute">{now > 0 ? 'None in the period before' : 'No change'}</span>
{:else if change === 0}
	<span class="text-xs text-ink-mute">Same as before</span>
{:else}
	<span
		class="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums {change > 0 !== cost
			? 'text-brand-strong'
			: 'text-danger-strong'}"
	>
		<Icon name={change > 0 ? 'arrow_upward' : 'arrow_downward'} size={14} />
		{Math.abs(change)}% {change > 0 ? 'up' : 'down'}
	</span>
{/if}
