<script lang="ts">
	import { onMount } from 'svelte';
	import { theme, type ThemeChoice } from '$lib/theme.svelte';
	import Icon from './Icon.svelte';

	/** Segmented light / system / dark control with a sliding thumb (design.md §6). */
	const options: { value: ThemeChoice; icon: string; label: string }[] = [
		{ value: 'light', icon: 'light_mode', label: 'Light theme' },
		{ value: 'system', icon: 'computer', label: 'Match system theme' },
		{ value: 'dark', icon: 'dark_mode', label: 'Dark theme' }
	];

	onMount(() => theme.init());
	const index = $derived(options.findIndex((o) => o.value === theme.choice));
</script>

<div
	class="relative inline-flex rounded-xl border border-line bg-surface-2 p-0.5"
	role="radiogroup"
	aria-label="Theme"
>
	<span
		class="absolute top-0.5 left-0.5 size-7 rounded-lg border border-line bg-surface shadow-sm transition-transform duration-(--duration-base) ease-(--ease-spring)"
		style="transform: translateX({index * 28}px)"
		aria-hidden="true"
	></span>
	{#each options as o (o.value)}
		<button
			type="button"
			role="radio"
			aria-checked={theme.choice === o.value}
			aria-label={o.label}
			title={o.label}
			class="relative grid size-7 place-items-center rounded-lg {theme.choice === o.value
				? 'text-ink'
				: 'text-ink-mute hover:text-ink'}"
			onclick={() => theme.set(o.value)}
		>
			<Icon name={o.icon} size={16} />
		</button>
	{/each}
</div>
