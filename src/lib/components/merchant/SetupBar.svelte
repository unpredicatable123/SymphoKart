<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import type { Link } from '$lib/links';

	/**
	 * Carries a new merchant from one setup page to the next. The steps and the
	 * next one come from the server (src/lib/server/flow/setup.ts).
	 */
	type Step = { rel: string; title: string; body: string; done: boolean; link: Link };
	let { steps, next, current }: { steps: Step[]; next: Step | null; current: string } = $props();

	const here = $derived(steps.find((s) => s.rel === current));
	const onward = $derived(next && next.rel !== current ? next : null);
</script>

<section
	aria-label="Store setup"
	class="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-line bg-surface px-4 py-3 sm:px-5"
>
	<ol class="flex items-center gap-1.5">
		{#each steps as s, i (s.rel)}
			{@const at = s.rel === current}
			<li class="flex items-center gap-1.5">
				{#if i}<span class="h-px w-3 bg-line-2 sm:w-5" aria-hidden="true"></span>{/if}
				<a
					href={s.link.href}
					title={s.title}
					aria-label="Step {i + 1}: {s.title}{s.done ? ', done' : ''}"
					aria-current={at ? 'step' : undefined}
					class="interactive grid size-7 place-items-center rounded-full text-meta font-semibold {s.done
						? 'bg-brand text-white'
						: 'bg-surface-2 text-ink-mute hover:text-ink'} {at
						? 'ring-2 ring-brand/40 ring-offset-2 ring-offset-surface'
						: ''}"
				>
					{#if s.done}<Icon name="check" size={15} />{:else}{i + 1}{/if}
				</a>
			</li>
		{/each}
	</ol>
	<p class="min-w-48 flex-1 text-ui text-ink-soft">
		{#if here?.done && onward}
			<strong class="font-semibold text-ink">{here.title}: done.</strong>
			{onward.link.blocked ?? `Next: ${onward.title.replace(/^./, (c) => c.toLowerCase())}.`}
		{:else if here}
			<strong class="font-semibold text-ink">{here.title}.</strong>
			{here.link.blocked ?? here.body}
		{/if}
	</p>
	{#if here?.done && onward && !onward.link.blocked}
		<Button href={onward.link.href} size="sm" trailingIcon="arrow_forward">Continue</Button>
	{/if}
</section>
