<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';

	/** A read-only star rating, rounded to the nearest half star. */
	let {
		rating,
		size = 16,
		class: klass = ''
	}: { rating: number; size?: number; class?: string } = $props();
	const halves = $derived(Math.round(rating * 2));
</script>

<span
	class="inline-flex items-center text-warning {klass}"
	role="img"
	aria-label="{Number.isInteger(rating) ? rating : rating.toFixed(1)} out of 5 stars"
>
	{#each [1, 2, 3, 4, 5] as n (n)}
		<Icon
			name={halves >= n * 2 ? 'star' : halves === n * 2 - 1 ? 'star_half' : 'star'}
			filled={halves >= n * 2 - 1}
			{size}
			class={halves >= n * 2 - 1 ? '' : 'text-line-2'}
		/>
	{/each}
</span>
