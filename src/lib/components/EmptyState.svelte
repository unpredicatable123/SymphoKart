<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		icon = 'inventory_2',
		title,
		children,
		action
	}: { icon?: string; title: string; children?: Snippet; action?: Snippet } = $props();
</script>

<div
	class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-2 px-6 py-12 text-center"
>
	<Icon name={icon} size={22} class="text-ink-faint" />
	<p class="text-sm font-semibold text-ink">{title}</p>
	{#if children}
		<p class="max-w-sm text-nav text-ink-mute">{@render children()}</p>
	{/if}
	{#if action}
		<div class="mt-2">{@render action()}</div>
	{/if}
</div>
