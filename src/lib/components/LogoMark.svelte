<script lang="ts">
	/**
	 * The SymphoKart mark: the lotus-cart from the brand artwork
	 * (/static/brand/symphokart-mark.png, a 512px transparent cut-out of logo.png).
	 * It is drawn as a CSS mask filled with `currentColor`, so the caller picks
	 * the green for the theme (design.md §6 Logo) and it stays sharp on light
	 * and dark backgrounds.
	 */
	let { size = 32, class: klass = '' }: { size?: number; class?: string } = $props();
</script>

<span
	class="logo-mark inline-block shrink-0 bg-current {klass}"
	style:width="{size}px"
	style:height="{size}px"
	aria-hidden="true"
></span>

<style>
	.logo-mark {
		-webkit-mask: url('/brand/symphokart-mark.png') center / contain no-repeat;
		mask: url('/brand/symphokart-mark.png') center / contain no-repeat;
	}
</style>
