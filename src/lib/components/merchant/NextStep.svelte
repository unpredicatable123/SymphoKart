<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import type { ActionDone } from '$lib/links';
	import ActionLink from './ActionLink.svelte';

	/**
	 * After an action on a list: what happened, and the step that follows it,
	 * so the work carries on without looking for it. The steps come with the
	 * action's own answer.
	 */
	let {
		result,
		onclose,
		ondone
	}: {
		result: ActionDone | null;
		onclose: () => void;
		ondone?: (r: ActionDone) => boolean | void;
	} = $props();

	// The bar leaves once its step is done and nothing follows.
	const finish = (r: ActionDone) => {
		if (ondone?.(r)) return true;
		onclose();
		return false;
	};
</script>

<div role="status" aria-live="polite" class:hidden={!result}>
	{#if result}
		<div
			class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-brand/25 bg-brand-soft px-4 py-2.5 text-ui text-brand-ink"
		>
			<Icon name="check_circle" size={19} class="shrink-0" />
			<p class="min-w-40 flex-1 font-medium">{result.done}</p>
			{#key result}
				{#each result.next ?? [] as link (link.rel)}
					<ActionLink {link} title={link.label} ondone={finish} />
				{/each}
			{/key}
			<button
				type="button"
				class="interactive grid size-7 place-items-center rounded-lg hover:bg-ink/8"
				aria-label="Close message"
				onclick={onclose}
			>
				<Icon name="close" size={17} />
			</button>
		</div>
	{/if}
</div>
