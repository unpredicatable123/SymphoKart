<script lang="ts">
	import { slide } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import {
		AI_TONE_LABEL,
		AI_TONES,
		type AiDraft,
		type AiKind,
		type AiRequest,
		type AiTone
	} from '$lib/ai/writer';

	/**
	 * "Write with AI" for the product form (Phase 6). Drafts go into the form's
	 * own fields for the merchant to check, with one click to undo; nothing is
	 * saved or published from here.
	 */
	let {
		kind = 'product',
		left = $bindable(),
		product,
		hasPhoto = false,
		hasText,
		onDraft,
		onUndo
	}: {
		kind?: AiKind;
		/** AI drafts left this month, shared by both writers on the page. */
		left: number;
		/** The form as it is now. */
		product: () => Omit<AiRequest, 'kind' | 'tone' | 'notes'>;
		hasPhoto?: boolean;
		hasText: boolean;
		onDraft: (draft: AiDraft) => void;
		onUndo: () => void;
	} = $props();

	let open = $state(false);
	let notes = $state('');
	let tone = $state<string>('simple');
	let writing = $state(false);
	let problem = $state<string | null>(null);
	let done = $state<{ missing: string[] } | null>(null);

	async function write() {
		if (writing) return;
		writing = true;
		problem = null;
		done = null;
		try {
			const res = await fetch('/admin/products/write', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...product(), kind, tone: tone as AiTone, notes })
			});
			const body = (await res.json().catch(() => null)) as {
				draft?: AiDraft;
				left?: number;
				error?: string;
			} | null;
			if (res.ok && body?.draft) {
				onDraft(body.draft);
				left = body.left ?? left;
				done = { missing: body.draft.missing };
				open = false;
			} else {
				if (res.status === 429) left = 0;
				problem = body?.error ?? 'The AI writer is not answering right now. Please try again.';
			}
		} catch {
			problem = 'Could not reach SymphoKart. Check your internet connection and try again.';
		} finally {
			writing = false;
		}
	}

	function undo() {
		onUndo();
		done = null;
	}

	const dur = $derived(prefersReducedMotion.current ? 0 : 200);
</script>

<div class="space-y-3">
	{#if kind === 'search'}
		<Button
			variant="secondary"
			size="sm"
			icon="auto_awesome"
			loading={writing}
			disabled={left <= 0}
			onclick={write}
		>
			{writing ? 'Writing…' : 'Write with AI'}
		</Button>
	{:else if !open}
		<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
			<Button
				variant="secondary"
				size="sm"
				icon="auto_awesome"
				aria-expanded={open}
				onclick={() => ((open = true), (problem = null))}
			>
				{hasText ? 'Improve with AI' : 'Write with AI'}
			</Button>
			<span class="text-xs text-ink-mute">
				{left > 0 ? `${left} drafts left this month` : 'No AI drafts left this month'}
			</span>
		</div>
	{:else}
		<div
			class="space-y-4 rounded-xl border border-line bg-surface-2 p-4"
			transition:slide={{ duration: dur }}
		>
			<div class="flex items-start justify-between gap-3">
				<div>
					<h3 class="flex items-center gap-1.5 text-ui font-semibold text-ink">
						<Icon name="auto_awesome" size={16} class="text-brand" />
						{hasText ? 'Improve the description' : 'Write the description'}
					</h3>
					<p class="mt-0.5 text-xs text-ink-mute">
						Uses the name, options and tags{hasPhoto ? ', and looks at your main photo' : ''}. It
						also fills in the search text.
					</p>
				</div>
				<Button
					variant="ghost"
					size="sm"
					icon="close"
					aria-label="Close the AI writer"
					onclick={() => (open = false)}
				/>
			</div>
			<TextareaField
				label="Facts to include"
				name="ai-notes"
				bind:value={notes}
				rows={3}
				maxlength={600}
				placeholder="Hand-picked leaves from Jorhat, 250 g pack, strong with milk. Write it in Hindi."
				hint="Material, size, weight, care, who it is for. The AI only uses facts you give it."
			/>
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div class="w-48">
					<SelectField
						label="Tone"
						name="ai-tone"
						bind:value={tone}
						options={AI_TONES.map((t) => ({ value: t, label: AI_TONE_LABEL[t] }))}
					/>
				</div>
				<div class="flex items-center gap-3">
					<span class="text-xs text-ink-mute">{left} left this month</span>
					<Button icon="auto_awesome" loading={writing} disabled={left <= 0} onclick={write}>
						{writing ? 'Writing…' : 'Write draft'}
					</Button>
				</div>
			</div>
		</div>
	{/if}

	{#if problem}<Alert tone="danger">{problem}</Alert>{/if}
	{#if done}
		<div
			role="status"
			class="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 text-xs text-brand-ink"
			transition:slide={{ duration: dur }}
		>
			<div class="min-w-0 flex-1 space-y-1">
				<p class="font-semibold">Draft added. Check it, then save.</p>
				{#if done.missing.length}
					<p>Shoppers may also ask about: {done.missing.join(', ')}. Add them if you know.</p>
				{/if}
			</div>
			<Button variant="secondary" size="sm" icon="undo" onclick={undo}>Undo</Button>
		</div>
	{/if}
</div>
