<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	/** A labelled <textarea> that matches TextField (design.md §6 Inputs). */
	let {
		label,
		name,
		hint,
		error,
		value = $bindable(''),
		rows = 5,
		id,
		...rest
	}: HTMLTextareaAttributes & {
		label: string;
		name: string;
		hint?: string;
		error?: string | null;
		value?: string;
	} = $props();

	const uid = $props.id();
	const areaId = $derived(id ?? `${name}-${uid}`);
	const describedBy = $derived(error ? `${areaId}-error` : hint ? `${areaId}-hint` : undefined);
</script>

<div class="flex flex-col gap-1.5">
	<label for={areaId} class="text-ui font-medium text-ink-soft">{label}</label>
	<textarea
		{...rest}
		id={areaId}
		{name}
		{rows}
		bind:value
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={describedBy}
		class="field w-full rounded-xl border bg-surface px-2.5 py-2 text-ui leading-relaxed text-ink focus:ring-0 {error
			? 'border-danger'
			: 'border-line-2'}"></textarea>
	{#if error}
		<p id="{areaId}-error" class="text-xs text-danger-strong">{error}</p>
	{:else if hint}
		<p id="{areaId}-hint" class="text-xs text-ink-mute">{hint}</p>
	{/if}
</div>

<style>
	.field {
		transition:
			border-color var(--duration-fast) var(--ease-out-soft),
			box-shadow var(--duration-fast) var(--ease-out-soft);
	}
	.field:hover {
		border-color: var(--color-ink-faint);
	}
	.field:focus {
		border-color: var(--color-brand);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-brand) 18%, transparent);
		outline: none;
	}
</style>
