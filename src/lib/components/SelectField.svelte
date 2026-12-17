<script lang="ts">
	import type { HTMLSelectAttributes } from 'svelte/elements';
	import Icon from './Icon.svelte';

	/** A labelled <select> that matches TextField (design.md §6 Inputs). */
	let {
		label,
		name,
		hint,
		error,
		value = $bindable(''),
		options,
		placeholder,
		size = 'md',
		hideLabel = false,
		id,
		...rest
	}: Omit<HTMLSelectAttributes, 'size'> & {
		label: string;
		name: string;
		hint?: string;
		error?: string | null;
		value?: string;
		options: { value: string; label: string }[];
		/** A first, empty choice such as "Choose a state". */
		placeholder?: string;
		size?: 'md' | 'lg';
		/** Keep the label for screen readers only, e.g. a filter above a table. */
		hideLabel?: boolean;
	} = $props();

	const uid = $props.id();
	const selectId = $derived(id ?? `${name}-${uid}`);
	const describedBy = $derived(error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined);
</script>

<div class="flex flex-col {hideLabel ? '' : 'gap-1.5'}">
	<label for={selectId} class={hideLabel ? 'sr-only' : 'text-ui font-medium text-ink-soft'}>
		{label}
	</label>
	<div class="relative">
		<select
			{...rest}
			id={selectId}
			{name}
			bind:value
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={describedBy}
			class="field w-full appearance-none rounded-xl border bg-surface bg-none pr-9 pl-2.5 text-ink focus:ring-0 {error
				? 'border-danger'
				: 'border-line-2'} {size === 'lg' ? 'h-11 text-[14.5px]' : 'h-9 text-ui'}"
		>
			{#if placeholder}<option value="" disabled={rest.required}>{placeholder}</option>{/if}
			{#each options as o (o.value)}
				<option value={o.value}>{o.label}</option>
			{/each}
		</select>
		<Icon
			name="expand_more"
			size={18}
			class="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-mute"
		/>
	</div>
	{#if error}
		<p id="{selectId}-error" class="text-xs text-danger-strong">{error}</p>
	{:else if hint}
		<p id="{selectId}-hint" class="text-xs text-ink-mute">{hint}</p>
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
