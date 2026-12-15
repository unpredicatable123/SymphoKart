<script lang="ts">
	/**
	 * SymphoKart logo lockup (design.md §6 Logo): the vector lotus-cart mark
	 * and a live-text wordmark, `Sympho` in ink + `Kart` in brand-strong, bold
	 * with tight tracking. Both follow the theme through tokens, so the same
	 * markup works on light and dark pages. `light` is for always-dark panels.
	 * `tagline` adds "Building Smart eCommerce Ecosystems" (marketing, large
	 * sizes only). `height` is the mark's size; the wordmark scales with it.
	 */
	import LogoMark from './LogoMark.svelte';

	let {
		height = 40,
		light = false,
		tagline = false,
		subtitle
	}: { height?: number; light?: boolean; tagline?: boolean; subtitle?: string } = $props();

	const fontSize = $derived(Math.round(height * 0.52));
	const gap = $derived(Math.round(height * 0.2));
</script>

<span class="inline-flex flex-col items-start gap-1">
	<span class="inline-flex items-center select-none" style:gap="{gap}px">
		<LogoMark size={height} class={light ? 'text-on-dark-brand' : 'text-brand-strong'} />
		<span class="flex flex-col">
			<span
				class="leading-none font-bold tracking-[-0.035em] whitespace-nowrap"
				style:font-size="{fontSize}px"
			>
				<span class={light ? 'text-on-dark' : 'text-ink'}>Sympho</span><span
					class={light ? 'text-on-dark-brand' : 'text-brand-strong'}
				>
					Kart
				</span>
			</span>
			{#if tagline}
				<span
					class="mt-[0.35em] leading-none font-medium tracking-[-0.005em] whitespace-nowrap {light
						? 'text-on-dark-mute'
						: 'text-ink-mute'}"
					style:font-size="{Math.max(11, Math.round(fontSize * 0.36))}px"
				>
					Building Smart eCommerce Ecosystems
				</span>
			{/if}
		</span>
	</span>
	{#if subtitle}
		<span class="text-2xs leading-none font-medium text-ink-mute">{subtitle}</span>
	{/if}
</span>
