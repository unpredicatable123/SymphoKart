<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import ProductCard from './ProductCard.svelte';
	import type { Theme } from '$lib/storefront/themes';

	let {
		products,
		theme
	}: { products: ComponentProps<typeof ProductCard>['product'][]; theme: Theme } = $props();

	const cols = {
		3: 'grid-cols-2 lg:grid-cols-3',
		4: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
		5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
	} as const;
</script>

<ul
	class="grid gap-x-4 gap-y-6 {theme.columns === 5 ? 'sm:gap-x-3' : 'sm:gap-x-6'} {cols[
		theme.columns
	]}"
>
	{#each products as p (p.slug)}
		<li class="flex"><div class="w-full"><ProductCard product={p} {theme} /></div></li>
	{/each}
</ul>
