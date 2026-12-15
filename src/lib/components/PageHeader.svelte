<script lang="ts">
	import type { Snippet } from 'svelte';

	/** design.md §5.2: h1 + one-sentence description, actions on the right. */
	let { title, description, actions }: { title: string; description?: string; actions?: Snippet } =
		$props();
</script>

<header class="flex flex-wrap items-end justify-between gap-6">
	<div class="min-w-0">
		<h1 class="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
		{#if description}
			<p class="mt-1 max-w-2xl text-sm text-ink-mute">{description}</p>
		{/if}
	</div>
	{#if actions}
		<div class="flex items-center gap-3">{@render actions()}</div>
	{/if}
</header>
