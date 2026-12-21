<script lang="ts">
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '$lib/commerce/images';

	/**
	 * Photos chosen before a new product is saved. They stay in the browser
	 * and are uploaded one by one once the product exists (Vercel caps a
	 * request at 4.5 MB); the server checks each file again.
	 */
	let {
		files = $bindable([]),
		max,
		available
	}: { files: File[]; max: number; available: boolean } = $props();

	let input: HTMLInputElement | undefined = $state();
	let message = $state<string | null>(null);
	let dragging = $state(false);

	const TYPES = ACCEPTED_IMAGE_TYPES.split(',');
	const previews = $derived(files.map((f) => URL.createObjectURL(f)));
	$effect(() => {
		const urls = previews;
		return () => urls.forEach((u) => URL.revokeObjectURL(u));
	});

	function add(list: File[]) {
		message = null;
		const room = max - files.length;
		const bad = list.find((f) => !TYPES.includes(f.type));
		if (bad) message = `${bad.name} is not a JPEG, PNG or WebP photo.`;
		const big = list.find((f) => f.size > MAX_IMAGE_BYTES);
		if (big) message = `${big.name} is larger than 4 MB. Make it smaller and try again.`;
		const ok = list.filter((f) => TYPES.includes(f.type) && f.size <= MAX_IMAGE_BYTES);
		if (ok.length > room) message = `Up to ${max} photos. ${room} more can be added.`;
		files = [...files, ...ok.slice(0, Math.max(0, room))];
		if (input) input.value = '';
	}
	const remove = (i: number) => (files = files.filter((_, n) => n !== i));
	const makeMain = (i: number) => (files = [files[i]!, ...files.filter((_, n) => n !== i)]);

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		if (available) add([...(e.dataTransfer?.files ?? [])]);
	}
	const dragProps = {
		ondragover: (e: DragEvent) => {
			e.preventDefault();
			dragging = true;
		},
		ondragleave: () => (dragging = false),
		ondrop: onDrop
	};
</script>

<section class="card overflow-hidden">
	<div class="flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6">
		<div>
			<h2 class="section-title">Photos</h2>
			<p class="section-sub mt-1">
				JPEG, PNG or WebP, up to 4 MB each. The first photo is the main one. {files.length} of {max}.
			</p>
		</div>
		{#if available && files.length && files.length < max}
			<Button
				variant="secondary"
				size="sm"
				icon="add_photo_alternate"
				onclick={() => input?.click()}
			>
				Add photos
			</Button>
		{/if}
		<input
			bind:this={input}
			type="file"
			accept={ACCEPTED_IMAGE_TYPES}
			multiple
			class="hidden"
			onchange={(e) => add([...(e.currentTarget.files ?? [])])}
		/>
	</div>

	{#if message}
		<div class="px-5 pb-4 sm:px-6"><Alert tone="danger">{message}</Alert></div>
	{/if}

	{#if !available}
		<p class="border-t border-line px-5 py-4 text-ui text-ink-mute sm:px-6">
			Photo uploads are not available yet. Please contact SymphoKart support.
		</p>
	{:else if !files.length}
		<button
			type="button"
			class="interactive mx-5 mb-5 flex w-[calc(100%-2.5rem)] flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-10 text-center sm:mx-6 sm:w-[calc(100%-3rem)] {dragging
				? 'border-brand bg-brand-soft/40'
				: 'border-line-2 hover:bg-surface-2'}"
			onclick={() => input?.click()}
			{...dragProps}
		>
			<Icon name="add_photo_alternate" size={24} class="text-ink-mute" />
			<span class="text-sm font-semibold text-ink">Add photos</span>
			<span class="text-nav text-ink-mute">Drop images here, or click to choose.</span>
		</button>
	{:else}
		<ul
			class="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3 sm:px-6 lg:grid-cols-4"
			{...dragProps}
		>
			{#each files as f, i (f)}
				<li class="relative overflow-hidden rounded-xl border border-line bg-surface-2">
					<img src={previews[i]} alt={f.name} class="aspect-square w-full object-cover" />
					{#if i === 0}
						<span
							class="absolute top-2 left-2 rounded-full bg-brand px-2 py-0.5 text-2xs font-semibold text-white"
						>
							Main
						</span>
					{/if}
					<div class="flex justify-end gap-1 border-t border-line bg-surface px-1.5 py-1">
						{#if i > 0}
							<Button
								variant="ghost"
								size="sm"
								icon="star"
								aria-label="Make photo {i + 1} the main photo"
								title="Make main photo"
								onclick={() => makeMain(i)}
							/>
						{/if}
						<Button
							variant="ghost"
							size="sm"
							icon="delete"
							aria-label="Remove photo {i + 1}"
							title="Remove photo"
							onclick={() => remove(i)}
						/>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>
