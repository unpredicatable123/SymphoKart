<script lang="ts">
	import type { Snippet } from 'svelte';

	/** The narrow card for shopper sign-in, sign-up and password pages. */
	let { title, subtitle, children }: { title: string; subtitle?: string; children: Snippet } =
		$props();
</script>

<div class="mx-auto max-w-md px-4 pt-10 sm:pt-16">
	<div class="reveal rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
		<h1 class="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-ink">{title}</h1>
		{#if subtitle}<p class="mt-2 text-sm leading-relaxed text-ink-mute">{subtitle}</p>{/if}
		<div class="mt-6">{@render children()}</div>
	</div>
</div>
