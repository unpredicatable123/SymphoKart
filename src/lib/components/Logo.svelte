<script lang="ts">
	/**
	 * SymphoKart logo lockup: lotus-cart mark + wordmark (design.md §6 Logo).
	 *
	 * By default it follows the theme: the dark-wordmark image on light pages,
	 * the white-wordmark image in dark mode. Pages locked to light (storefront,
	 * marketing) always get the dark wordmark. `light` forces the white-wordmark
	 * variant for always-dark panels. `tagline` uses the lockup with
	 * "Building Smart eCommerce Ecosystems" (marketing, large sizes only).
	 */
	let {
		height = 40,
		light = false,
		tagline = false,
		subtitle
	}: { height?: number; light?: boolean; tagline?: boolean; subtitle?: string } = $props();

	// Intrinsic sizes of the files in /static/brand.
	const RATIO = { logo: 825 / 224, tagline: 1031 / 280 };

	const width = $derived(Math.round(height * (tagline ? RATIO.tagline : RATIO.logo)));
	const darkSrc = $derived(
		tagline ? '/brand/symphokart-logo-tagline.png' : '/brand/symphokart-logo.png'
	);
	const imgClass = 'w-auto select-none';
</script>

<span class="inline-flex flex-col items-start gap-1">
	{#if light || tagline}
		<img
			class="block {imgClass}"
			src={light ? '/brand/symphokart-logo-light.png' : darkSrc}
			alt="SymphoKart"
			{width}
			{height}
			style:height="{height}px"
			draggable="false"
		/>
	{:else}
		<img
			class="block dark:hidden {imgClass}"
			src={darkSrc}
			alt="SymphoKart"
			{width}
			{height}
			style:height="{height}px"
			draggable="false"
		/>
		<img
			class="hidden dark:block {imgClass}"
			src="/brand/symphokart-logo-light.png"
			alt="SymphoKart"
			{width}
			{height}
			style:height="{height}px"
			draggable="false"
		/>
	{/if}
	{#if subtitle}
		<span class="text-2xs leading-none font-medium text-ink-mute">{subtitle}</span>
	{/if}
</span>
