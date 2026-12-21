<script lang="ts">
	import { deserialize } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import NewPhotos from '../NewPhotos.svelte';
	import ProductForm from '../ProductForm.svelte';

	let { data, form } = $props();

	let photos = $state<File[]>([]);

	/** One request per photo, in the order chosen; the first becomes the main one. */
	async function uploadPhotos(id: string): Promise<string> {
		let failed = 0;
		for (const file of photos) {
			const body = new FormData();
			body.append('images', file);
			try {
				const res = await fetch(`/admin/products/${id}?/uploadImages`, {
					method: 'POST',
					body,
					headers: { 'x-sveltekit-action': 'true' }
				});
				if (deserialize(await res.text()).type !== 'success') failed++;
			} catch {
				failed++;
			}
		}
		return failed ? `&photos=${failed}` : '';
	}
</script>

<svelte:head><title>Add product · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<a href="/admin/products" class="link-underline text-xs text-ink-mute">← Products</a>
	<PageHeader
		title="Add product"
		description="Photos first, then the name, variants with price and stock, and the HSN/SAC code for invoices."
	/>
	<NewPhotos bind:files={photos} max={data.maxImages} available={data.storage !== 'off'} />
	<ProductForm
		isNew
		initial={form?.values ?? data.draft}
		errors={form?.errors}
		categories={data.categories}
		pricesIncludeGst={data.pricesIncludeGst}
		ai={data.ai}
		storeName={data.store.name}
		hsn={data.hsn}
		featured={data.featured}
		afterCreate={photos.length ? uploadPhotos : undefined}
	/>
</div>
