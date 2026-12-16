<script lang="ts">
	import { untrack } from 'svelte';
	import { applyAction, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import type { ActionDone, ActionFailed, Link } from '$lib/links';
	import { showToast } from '$lib/toast.svelte';

	/**
	 * Runs one action the server offered: shows the fields it asks for, sends
	 * it, then refreshes the page's data, so the new state and its new links
	 * appear. Works from any page, because the link carries its own address.
	 */
	let {
		link,
		size = 'md',
		block = false,
		oncancel,
		ondone
	}: {
		link: Link;
		size?: 'sm' | 'md';
		block?: boolean;
		/** Shows a Cancel button (in a dialog). */
		oncancel?: () => void;
		/** Called after it worked. Return true to take over the message from the toast. */
		ondone?: (result: ActionDone) => boolean | void;
	} = $props();

	const uid = $props.id();
	let busy = $state(false);
	let failed = $state<ActionFailed>({});
	// Typed values stay as typed; they are never overwritten by a refresh.
	let values = $state(
		untrack(() => Object.fromEntries((link.fields ?? []).map((f) => [f.name, f.value ?? ''])))
	);
	const fields = $derived(link.fields ?? []);
</script>

<form
	method="POST"
	action={link.href}
	class={fields.length ? 'space-y-4' : block ? 'w-full' : 'contents'}
	use:enhance={() => {
		busy = true;
		failed = {};
		// The refresh may take this button away with the step it did.
		const tell = ondone;
		return async ({ result }) => {
			try {
				if (result.type === 'success') {
					const answer = (result.data ?? {}) as Partial<ActionDone>;
					// The new state first, then the message about it.
					await invalidateAll();
					const done = { done: answer.done ?? 'Saved.', next: answer.next };
					if (!tell?.(done)) showToast(done.done);
				} else if (result.type === 'failure') {
					failed = (result.data ?? {}) as ActionFailed;
					if (!failed.message && !failed.errors)
						failed = { message: 'That did not work. Reload the page and try again.' };
				} else {
					await applyAction(result);
				}
			} finally {
				busy = false;
			}
		};
	}}
>
	{#each Object.entries(link.data ?? {}) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}
	{#if failed.message}<Alert tone="danger">{failed.message}</Alert>{/if}
	{#each fields as f (f.name)}
		{#if f.type === 'textarea'}
			<TextareaField
				label={f.label}
				name={f.name}
				rows={4}
				bind:value={values[f.name]}
				required={f.required}
				maxlength={f.maxlength}
				placeholder={f.placeholder}
				hint={f.hint}
				error={failed.errors?.[f.name]}
			/>
		{:else if f.type === 'select'}
			<SelectField
				label={f.label}
				name={f.name}
				options={f.choices ?? []}
				bind:value={values[f.name]}
				required={f.required}
				placeholder={f.placeholder}
				hint={f.hint}
				error={failed.errors?.[f.name]}
			/>
		{:else if f.type === 'checkbox'}
			<label class="flex items-start gap-2 text-ui text-ink-soft">
				<input
					type="checkbox"
					name={f.name}
					checked={f.checked}
					class="mt-0.5 rounded border-line-2 accent-brand"
				/>
				{f.label}
			</label>
		{:else}
			<TextField
				label={f.label}
				name={f.name}
				type={f.type === 'url' || f.type === 'date' ? f.type : 'text'}
				inputmode={f.type === 'money' ? 'decimal' : f.type === 'number' ? 'numeric' : undefined}
				max={f.max}
				bind:value={values[f.name]}
				required={f.required}
				maxlength={f.maxlength}
				placeholder={f.placeholder}
				hint={f.hint}
				autocomplete="off"
				list={f.options ? `${f.name}-${uid}-options` : undefined}
				class={f.mono ? 'font-mono' : ''}
				error={failed.errors?.[f.name]}
				prefix={f.type === 'money' ? rupee : undefined}
			/>
			{#if f.options}
				<datalist id="{f.name}-{uid}-options">
					{#each f.options as o (o)}<option value={o}></option>{/each}
				</datalist>
			{/if}
		{/if}
	{/each}
	<div class={oncancel ? 'flex justify-end gap-2 pt-1' : block ? 'w-full' : 'contents'}>
		{#if oncancel}
			<Button variant="secondary" {size} onclick={oncancel}>Not now</Button>
		{/if}
		<Button
			type="submit"
			variant={link.tone === 'primary' || (oncancel && link.tone === 'secondary')
				? 'primary'
				: link.tone}
			{size}
			icon={link.icon}
			{block}
			loading={busy}
		>
			{(oncancel && link.submit) || link.label}
		</Button>
	</div>
</form>

{#snippet rupee()}₹{/snippet}
