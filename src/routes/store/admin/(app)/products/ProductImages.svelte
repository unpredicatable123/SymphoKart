<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { showToast } from '$lib/toast.svelte';
	import { invalidateAll } from '$app/navigation';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '$lib/commerce/images';

	let {
		images,
		max,
		available,
		serverError = null
	}: {
		images: { id: string; url: string; alt: string }[];
		max: number;
		/** False when file storage is not configured. */
		available: boolean;
		serverError?: string | null;
	} = $props();

	let input: HTMLInputElement | undefined = $state();
	let uploading = $state<{ done: number; total: number } | null>(null);
	let message = $state<string | null>(null);
	let dragging = $state(false);
	let editingAlt = $state<string | null>(null);

	const left = $derived(max - images.length);

	/**
	 * One request per photo: Vercel caps a request at 4.5 MB, and a photo can
	 * be up to 4 MB.
	 */
	async function upload(files: File[]) {
		message = null;
		if (!files.length) return;
		if (files.length > left) {
			message = `You can add ${left} more ${left === 1 ? 'photo' : 'photos'} to this product.`;
			return;
		}
		const tooBig = files.find((f) => f.size > MAX_IMAGE_BYTES);
		if (tooBig) {
			message = `${tooBig.name} is larger than 4 MB. Make it smaller and try again.`;
			return;
		}
		uploading = { done: 0, total: files.length };
		for (const file of files) {
			const body = new FormData();
			body.append('images', file);
			const res = await fetch('?/uploadImages', {
				method: 'POST',
				body,
				headers: { 'x-sveltekit-action': 'true' }
			});
			const result = deserialize(await res.text());
			if (result.type === 'failure') {
				message = String(result.data?.imageError ?? 'A photo could not be uploaded.');
				break;
			}
			if (result.type === 'error') {
				message = 'A photo could not be uploaded. Please try again.';
				break;
			}
			uploading.done++;
		}
		const added = uploading.done;
		uploading = null;
		if (added) showToast(added === 1 ? 'Photo added.' : `${added} photos added.`);
		if (input) input.value = '';
		await invalidateAll();
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragging = false;
		if (!available || uploading) return;
		upload([...(e.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('image/')));
	}
</script>

<!-- Any other photo action clears an old upload error. -->
<section class="card overflow-hidden" onsubmitcapture={() => (message = null)}>
	<div class="flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6">
		<div>
			<h2 class="section-title">Photos</h2>
			<p class="section-sub mt-1">
				JPEG, PNG or WebP, up to 4 MB each. The first photo is the main one. {images.length} of {max}.
			</p>
		</div>
		{#if available && left > 0}
			<Button
				variant="secondary"
				size="sm"
				icon="add_photo_alternate"
				loading={!!uploading}
				onclick={() => input?.click()}
			>
				{uploading ? `Uploading ${uploading.done + 1} of ${uploading.total}` : 'Add photos'}
			</Button>
		{/if}
		<input
			bind:this={input}
			type="file"
			accept={ACCEPTED_IMAGE_TYPES}
			multiple
			class="hidden"
			onchange={(e) => upload([...(e.currentTarget.files ?? [])])}
		/>
	</div>

	{#if message || serverError}
		<div class="px-5 pb-4 sm:px-6"><Alert tone="danger">{message ?? serverError}</Alert></div>
	{/if}

	{#if !available}
		<p class="border-t border-line px-5 py-4 text-ui text-ink-mute sm:px-6">
			Photo uploads are not available yet. Please contact SymphoKart support.
		</p>
	{:else if images.length === 0}
		<button
			type="button"
			class="interactive mx-5 mb-5 flex w-[calc(100%-2.5rem)] flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-10 text-center sm:mx-6 sm:w-[calc(100%-3rem)] {dragging
				? 'border-brand bg-brand-soft/40'
				: 'border-line-2 hover:bg-surface-2'}"
			onclick={() => input?.click()}
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			ondrop={onDrop}
			disabled={!!uploading}
		>
			<Icon name="add_photo_alternate" size={24} class="text-ink-mute" />
			<span class="text-sm font-semibold text-ink">
				{uploading ? `Uploading ${uploading.done + 1} of ${uploading.total}…` : 'Add photos'}
			</span>
			<span class="text-nav text-ink-mute">Drop images here, or click to choose.</span>
		</button>
	{:else}
		<ul
			class="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3 sm:px-6 lg:grid-cols-4"
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			ondrop={onDrop}
		>
			{#each images as img, i (img.id)}
				<li class="group relative overflow-hidden rounded-xl border border-line bg-surface-2">
					<img
						src={img.url}
						alt={img.alt}
						loading="lazy"
						class="aspect-square w-full object-cover"
					/>
					{#if i === 0}
						<span
							class="absolute top-2 left-2 rounded-full bg-brand px-2 py-0.5 text-2xs font-semibold text-white"
						>
							Main
						</span>
					{/if}
					<div
						class="flex items-center justify-between gap-1 border-t border-line bg-surface px-1.5 py-1"
					>
						<Button
							variant="ghost"
							size="sm"
							icon="description"
							aria-label="Describe photo {i + 1}"
							title={img.alt ? `Alt text: ${img.alt}` : 'Add alt text'}
							class={img.alt ? 'text-brand-strong' : ''}
							onclick={() => (editingAlt = editingAlt === img.id ? null : img.id)}
						/>
						<div class="flex">
							{#if i > 0}
								<form method="POST" action="?/mainImage" use:enhance>
									<input type="hidden" name="imageId" value={img.id} />
									<Button
										type="submit"
										variant="ghost"
										size="sm"
										icon="star"
										aria-label="Make photo {i + 1} the main photo"
										title="Make main photo"
									/>
								</form>
							{/if}
							<form method="POST" action="?/deleteImage" use:enhance>
								<input type="hidden" name="imageId" value={img.id} />
								<Button
									type="submit"
									variant="ghost"
									size="sm"
									icon="delete"
									aria-label="Delete photo {i + 1}"
									title="Delete photo"
									onclick={(e: MouseEvent) => {
										if (!confirm('Delete this photo?')) e.preventDefault();
									}}
								/>
							</form>
						</div>
					</div>
					{#if editingAlt === img.id}
						<form
							method="POST"
							action="?/imageAlt"
							class="flex flex-col gap-1.5 border-t border-line bg-surface p-2"
							use:enhance={() =>
								async ({ update }) => {
									await update();
									editingAlt = null;
								}}
						>
							<input type="hidden" name="imageId" value={img.id} />
							<label class="text-2xs font-semibold text-ink-mute uppercase" for="alt-{img.id}">
								Alt text
							</label>
							<input
								id="alt-{img.id}"
								name="alt"
								value={img.alt}
								maxlength={200}
								placeholder="What the photo shows"
								class="h-8 rounded-lg border-line-2 bg-surface px-2 text-xs text-ink focus:border-brand focus:ring-0"
							/>
							<Button type="submit" size="sm">Save</Button>
						</form>
					{/if}
				</li>
			{/each}
			{#if left > 0}
				<li>
					<button
						type="button"
						class="interactive flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed text-ink-mute {dragging
							? 'border-brand bg-brand-soft/40'
							: 'border-line-2 hover:bg-surface-2'}"
						onclick={() => input?.click()}
						disabled={!!uploading}
					>
						<Icon
							name={uploading ? 'progress_activity' : 'add'}
							size={22}
							class={uploading ? 'animate-spin' : ''}
						/>
						<span class="text-xs font-medium">
							{uploading ? `${uploading.done + 1} of ${uploading.total}` : 'Add'}
						</span>
					</button>
				</li>
			{/if}
		</ul>
	{/if}
</section>
