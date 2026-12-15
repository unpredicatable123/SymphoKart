<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	/**
	 * The one input (design.md §6 Inputs, §11.3). Label above, hint or error
	 * below. `size="lg"` is the 44px form/auth height.
	 */
	let {
		label,
		name,
		hint,
		error,
		size = 'md',
		value = $bindable(''),
		prefix,
		suffix,
		id,
		class: inputClass = '',
		...rest
	}: Omit<HTMLInputAttributes, 'size' | 'prefix' | 'class'> & {
		label: string;
		name: string;
		hint?: string;
		error?: string | null;
		size?: 'md' | 'lg';
		value?: string;
		prefix?: Snippet;
		suffix?: Snippet;
		/** Extra classes for the <input> itself (added, never replacing the base ones). */
		class?: string;
	} = $props();

	const uid = $props.id();
	const inputId = $derived(id ?? `${name}-${uid}`);
	const describedBy = $derived(error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined);
</script>

<div class="flex flex-col gap-1.5">
	<label for={inputId} class="text-ui font-medium text-ink-soft">{label}</label>
	<div
		class="field flex items-stretch overflow-hidden rounded-xl border bg-surface {error
			? 'border-danger'
			: 'border-line-2'} {size === 'lg' ? 'h-11' : 'h-9'}"
	>
		{#if prefix}
			<span class="flex items-center border-r border-line bg-surface-2 px-3 text-ui text-ink-mute">
				{@render prefix()}
			</span>
		{/if}
		<input
			{...rest}
			id={inputId}
			{name}
			bind:value
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={describedBy}
			class="min-w-0 flex-1 border-0 bg-transparent px-2.5 text-ink read-only:cursor-default read-only:text-ink-mute focus:ring-0 focus:outline-none {size ===
			'lg'
				? 'text-[14.5px]'
				: 'text-ui'} {inputClass}"
		/>
		{#if suffix}
			<span class="flex items-center border-l border-line bg-surface-2 px-3 text-ui text-ink-mute">
				{@render suffix()}
			</span>
		{/if}
	</div>
	{#if error}
		<p id="{inputId}-error" class="text-xs text-danger-strong">{error}</p>
	{:else if hint}
		<p id="{inputId}-hint" class="text-xs text-ink-mute">{hint}</p>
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
	.field:focus-within {
		border-color: var(--color-brand);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-brand) 18%, transparent);
	}
	.field input:focus-visible {
		outline: none;
	}
</style>
