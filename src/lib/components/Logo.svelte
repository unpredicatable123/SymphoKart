<script lang="ts">
	/**
	 * Sympho + Kart wordmark, the product half in brand-strong (design.md §6 Logo).
	 * The lotus mark is drawn inline until the final PNG is added to /static.
	 */
	let { size = 'md', subtitle }: { size?: 'sm' | 'md' | 'lg'; subtitle?: string } = $props();

	const dims = { sm: [28, 'text-base'], md: [32, 'text-lg'], lg: [40, 'text-2xl'] } as const;
	const [mark, text] = $derived(dims[size]);
</script>

<span class="inline-flex items-center gap-2.5">
	<span
		class="grid shrink-0 place-items-center rounded-lg border border-line bg-surface"
		style="width: {mark}px; height: {mark}px"
		aria-hidden="true"
	>
		<svg viewBox="0 0 24 24" width={mark * 0.62} height={mark * 0.62} fill="none">
			<path
				d="M12 4c1.9 2 2.9 4.2 2.9 6.6S13.9 15.2 12 17c-1.9-1.8-2.9-4-2.9-6.4S10.1 6 12 4Z"
				class="fill-brand"
			/>
			<path
				d="M4 9.5c2.6.2 4.7 1.1 6.2 2.8 1.2 1.4 1.8 3 1.8 4.7-2.6-.1-4.7-1-6.2-2.7C4.6 12.9 4 11.3 4 9.5Zm16 0c-2.6.2-4.7 1.1-6.2 2.8-1.2 1.4-1.8 3-1.8 4.7 2.6-.1 4.7-1 6.2-2.7 1.2-1.4 1.8-3 1.8-4.8Z"
				class="fill-brand-deep"
				opacity="0.75"
			/>
			<path d="M6 19.5h12" class="stroke-brand" stroke-width="1.6" stroke-linecap="round" />
		</svg>
	</span>
	<span class="flex flex-col leading-none">
		<span class="{text} font-bold tracking-tight text-ink">
			Sympho<span class="text-brand-strong">Kart</span>
		</span>
		{#if subtitle}
			<span class="mt-1 text-2xs font-medium text-ink-mute">{subtitle}</span>
		{/if}
	</span>
</span>
