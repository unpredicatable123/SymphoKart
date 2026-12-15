<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Status pill (design.md §6 Badges). */
	export type BadgeTone = 'success' | 'warning' | 'danger' | 'live' | 'neutral' | 'info';

	let {
		tone = 'neutral',
		dot = true,
		children
	}: { tone?: BadgeTone; dot?: boolean; children: Snippet } = $props();

	const tones: Record<BadgeTone, [string, string]> = {
		success: ['bg-brand-soft text-brand-ink', 'bg-brand'],
		warning: ['bg-warn-soft text-warn-ink', 'bg-warning'],
		danger: ['bg-danger-faint text-danger-strong', 'bg-danger'],
		live: ['bg-signal-soft text-signal-ink', 'beacon'],
		info: ['bg-info-soft text-info', 'bg-info'],
		neutral: ['bg-surface-2 text-ink-soft', 'bg-ink-faint']
	};
	const [pill, dotCls] = $derived(tones[tone]);
</script>

<span
	class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-meta font-medium whitespace-nowrap {pill}"
>
	{#if dot}
		<span class="inline-block size-1.5 rounded-full {dotCls}"></span>
	{/if}
	{@render children()}
</span>
