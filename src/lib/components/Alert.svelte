<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	/** Inline message: form errors, confirmations. */
	let {
		tone = 'info',
		children
	}: { tone?: 'success' | 'danger' | 'warning' | 'info'; children: Snippet } = $props();

	const styles = {
		success: ['bg-brand-soft text-brand-ink border-brand/25', 'check_circle'],
		danger: ['bg-danger-faint text-danger-strong border-danger/25', 'error'],
		warning: ['bg-warn-soft text-warn-ink border-warning/30', 'warning'],
		info: ['bg-surface-2 text-ink-soft border-line', 'info']
	} as const;
	const [cls, icon] = $derived(styles[tone]);
</script>

<div
	class="flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-ui {cls}"
	role={tone === 'danger' ? 'alert' : 'status'}
>
	<Icon name={icon} size={18} class="mt-px shrink-0" />
	<div class="min-w-0 flex-1">{@render children()}</div>
</div>
