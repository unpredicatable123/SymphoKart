<script lang="ts">
	import type { NavTab } from '$lib/navigation';

	/** The pages of one workspace, side by side, with the work waiting in each. */
	let { label, tabs, current }: { label: string; tabs: NavTab[]; current: NavTab | null } =
		$props();

	let strip = $state<HTMLElement>();
	// On a phone the row scrolls sideways: keep the open tab in view.
	$effect(() => {
		if (!current || !strip) return;
		const tab = strip.querySelector<HTMLElement>('[aria-current]');
		if (tab) strip.scrollLeft = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
	});
</script>

<nav
	bind:this={strip}
	aria-label="{label} pages"
	class="tabs relative -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line px-1 sm:-mx-8 sm:px-5 lg:-mx-10 lg:px-7 2xl:mx-auto 2xl:max-w-294 2xl:px-0"
>
	{#each tabs as t (t.href)}
		{@const active = t.href === current?.href}
		<a
			href={t.href}
			aria-current={active ? 'page' : undefined}
			class="interactive relative flex h-11 shrink-0 items-center gap-1.5 px-3 text-nav font-medium {active
				? 'text-ink'
				: 'text-ink-mute hover:text-ink'}"
		>
			{t.name}
			{#if t.count}
				<span
					class="rounded-full px-1.5 text-2xs font-semibold tabular-nums {active
						? 'bg-brand text-white'
						: 'bg-surface-3 text-ink-soft'}"
				>
					{t.count > 99 ? '99+' : t.count}
				</span>
			{/if}
			{#if active}
				<span class="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" aria-hidden="true"
				></span>
			{/if}
		</a>
	{/each}
</nav>

<style>
	.tabs {
		scrollbar-width: none;
	}
	.tabs::-webkit-scrollbar {
		display: none;
	}
</style>
