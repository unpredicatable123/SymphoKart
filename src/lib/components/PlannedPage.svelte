<script lang="ts">
	import Icon from './Icon.svelte';
	import Badge from './Badge.svelte';
	import { findItem, type NavGroup } from '$lib/navigation';

	/**
	 * Stand-in for a console section a later phase builds. It reads the
	 * section's name, icon and phase from the navigation map, and lists what
	 * the section will do, so the page doubles as its own brief.
	 *
	 * When the phase starts, replace the page's <PlannedPage> with the real UI.
	 */
	let {
		nav,
		href,
		module,
		description,
		points,
		rules = [],
		consoleName = 'Sympho Admin'
	}: {
		nav: NavGroup[];
		/** The section's href in the navigation map. */
		href: string;
		/** README architecture module that owns the section. */
		module: string;
		/** One sentence: what the section is for. */
		description: string;
		/** What it will let people do. */
		points: string[];
		/** README core rules the section must respect, in plain words. */
		rules?: string[];
		/** Shown in the browser tab title after the section name. */
		consoleName?: string;
	} = $props();

	const found = $derived(findItem(nav, href));
	const item = $derived(found?.item);
</script>

<svelte:head><title>{item?.name ?? 'Planned'} · {consoleName}</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<header class="flex flex-wrap items-start justify-between gap-4">
		<div class="flex min-w-0 items-start gap-4">
			<span
				class="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-mute"
				aria-hidden="true"
			>
				<Icon name={item?.icon ?? 'schedule'} size={22} />
			</span>
			<div class="min-w-0">
				<h1 class="text-2xl font-semibold tracking-tight text-ink">{item?.name}</h1>
				<p class="mt-1 max-w-2xl text-sm text-ink-mute">{description}</p>
			</div>
		</div>
		<Badge tone="neutral">Planned · Phase {item?.phase}</Badge>
	</header>

	<section class="card p-5 sm:p-6">
		<h2 class="section-title">What this will do</h2>
		<ul class="mt-4 space-y-2.5">
			{#each points as point (point)}
				<li class="flex items-start gap-2.5 text-ui text-ink-soft">
					<Icon name="check_small" size={18} class="mt-px shrink-0 text-brand-strong" />
					<span>{point}</span>
				</li>
			{/each}
		</ul>
	</section>

	{#if rules.length}
		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Rules it must follow</h2>
			<ul class="mt-4 space-y-2.5">
				{#each rules as rule (rule)}
					<li class="flex items-start gap-2.5 text-ui text-ink-soft">
						<Icon name="shield" size={18} class="mt-px shrink-0 text-ink-mute" />
						<span>{rule}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<p class="flex items-center gap-1.5 text-xs text-ink-mute">
		<Icon name="folder_open" size={16} />
		Module: <span class="font-medium text-ink-soft">{module}</span>
	</p>
</div>
