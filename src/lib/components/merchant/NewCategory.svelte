<script lang="ts">
	import { deserialize } from '$app/forms';
	import Button from '$lib/components/Button.svelte';

	/**
	 * Adds a category without leaving the product being written. It sits inside
	 * the product's form, so it sends its own request to the Categories page.
	 */
	let { onadd }: { onadd: (c: { id: string; name: string }) => void } = $props();

	const uid = $props.id();
	let open = $state(false);
	let name = $state('');
	let busy = $state(false);
	let problem = $state<string | null>(null);

	async function add() {
		if (busy) return;
		problem = null;
		if (!name.trim()) {
			problem = 'Enter a name.';
			return;
		}
		busy = true;
		try {
			const body = new FormData();
			body.set('name', name);
			const res = await fetch('/admin/categories?/create', {
				method: 'POST',
				headers: { 'x-sveltekit-action': 'true' },
				body
			});
			const result = deserialize(await res.text());
			if (result.type === 'success' && result.data) {
				onadd({ id: String(result.data.id), name: String(result.data.created) });
				name = '';
				open = false;
			} else {
				const create = result.type === 'failure' ? result.data?.create : null;
				problem =
					(create as { error?: string } | null)?.error ??
					'Could not add it. Try again in a moment.';
			}
		} catch {
			problem = 'Could not reach the server. Check your connection and try again.';
		} finally {
			busy = false;
		}
	}
</script>

{#if open}
	<div class="-mt-1 space-y-1.5">
		<label for="{uid}-name" class="text-xs font-medium text-ink-soft">New category</label>
		<div class="flex gap-2">
			<!-- No name: it must not be sent with the product. -->
			<!-- svelte-ignore a11y_autofocus -->
			<input
				id="{uid}-name"
				bind:value={name}
				maxlength={60}
				autofocus
				placeholder="Gift boxes"
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={problem ? `${uid}-problem` : undefined}
				class="h-8 min-w-0 flex-1 rounded-lg bg-surface px-2 text-ui text-ink focus:border-brand focus:ring-0 {problem
					? 'border-danger'
					: 'border-line-2'}"
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						add();
					} else if (e.key === 'Escape') open = false;
				}}
			/>
			<Button size="sm" loading={busy} onclick={add}>Add</Button>
			<Button size="sm" variant="ghost" onclick={() => (open = false)}>Cancel</Button>
		</div>
		{#if problem}<p id="{uid}-problem" class="text-xs text-danger-strong">{problem}</p>{/if}
	</div>
{:else}
	<Button size="sm" variant="ghost" icon="add" class="-mt-2" onclick={() => (open = true)}>
		New category
	</Button>
{/if}
