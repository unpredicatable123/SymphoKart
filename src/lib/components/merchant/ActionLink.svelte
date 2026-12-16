<script lang="ts">
	import { tick } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import type { ActionDone, Link } from '$lib/links';
	import ActionForm from './ActionForm.svelte';

	/**
	 * Draws one link from the server: a page link, a button that acts at once,
	 * or a button that first opens a dialog when the action asks a question or
	 * needs details. Pages pass links through and never decide themselves.
	 */
	let {
		link,
		size = 'sm',
		variant,
		block = false,
		title,
		ondone
	}: {
		link: Link;
		size?: 'sm' | 'md';
		/** Overrides how prominent it looks, not what it does. */
		variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
		block?: boolean;
		/** Heading of the dialog, e.g. "Ship order #1001". */
		title?: string;
		ondone?: (result: ActionDone) => boolean | void;
	} = $props();

	const uid = $props.id();
	let dialog = $state<HTMLDialogElement>();
	let asking = $state(false);
	const asks = $derived(!!link.confirm || !!link.fields?.length);
	const look = $derived(variant ?? link.tone);

	$effect(() => {
		if (asking) dialog?.showModal();
	});
	const close = () => dialog?.close();

	// The dialog leaves the page as it closes, so focus goes back by hand,
	// unless the step it did took its button away too.
	let opener: HTMLElement | null = null;
	const open = (e: MouseEvent) => {
		opener = e.currentTarget as HTMLElement;
		asking = true;
	};
	const closed = async () => {
		asking = false;
		await tick();
		if (opener?.isConnected) opener.focus();
	};
</script>

{#if link.blocked}
	<span class="flex items-start gap-1.5 text-xs text-ink-mute">
		<Icon name="lock" size={15} class="mt-px shrink-0" />{link.blocked}
	</span>
{:else if link.method === 'GET'}
	<Button
		href={link.href}
		variant={look}
		{size}
		{block}
		icon={link.external ? undefined : link.icon}
		trailingIcon={link.external ? link.icon : undefined}
		target={link.external ? '_blank' : undefined}
		rel={link.external ? 'noopener noreferrer' : undefined}
		data-sveltekit-reload={link.reload ? '' : undefined}
	>
		{link.label}
	</Button>
{:else if !asks}
	<ActionForm
		link={{ ...link, tone: look === 'ghost' ? 'secondary' : look }}
		{size}
		{block}
		{ondone}
	/>
{:else}
	<Button variant={look} {size} {block} icon={link.icon} aria-haspopup="dialog" onclick={open}>
		{link.label}
	</Button>
	{#if asking}
		<!-- A native modal dialog: focus moves in, Tab stays inside, Esc closes. -->
		<dialog
			bind:this={dialog}
			class="action-dialog modal-panel"
			aria-labelledby="{uid}-title"
			onclose={closed}
			onclick={(e) => e.target === dialog && close()}
		>
			<div
				class="modal-head flex items-center justify-between gap-3 border-b border-line bg-surface-2 px-5 py-3.5"
			>
				<h2 id="{uid}-title" class="text-base font-semibold text-ink">{title ?? link.label}</h2>
				<button
					type="button"
					class="interactive grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-3 hover:text-ink"
					aria-label="Close"
					onclick={close}
				>
					<Icon name="close" size={18} />
				</button>
			</div>
			<div class="modal-body space-y-4 px-5 py-5">
				{#if link.confirm}<p class="text-sm text-ink-soft">{link.confirm}</p>{/if}
				{#if link.hint}<p class="text-ui text-ink-mute">{link.hint}</p>{/if}
				<ActionForm
					{link}
					oncancel={close}
					ondone={(r) => {
						close();
						return ondone?.(r);
					}}
				/>
			</div>
		</dialog>
	{/if}
{/if}

<style>
	.action-dialog {
		margin: auto;
		padding: 0;
		width: min(28rem, calc(100vw - 2rem));
		color: var(--color-ink);
		text-align: left;
		white-space: normal;
	}
	.action-dialog:not([open]) {
		display: none;
	}
	.action-dialog::backdrop {
		background: var(--scrim);
		backdrop-filter: blur(8px);
	}
	:global(html:has(dialog.action-dialog[open])) {
		overflow: hidden;
	}
</style>
