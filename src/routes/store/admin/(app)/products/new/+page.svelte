<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import ProductForm from '../ProductForm.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>Add product · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<a href="/admin/products" class="link-underline text-xs text-ink-mute">← Products</a>
	<PageHeader
		title="Add product"
		description="Name, variants with price and stock, and the HSN/SAC code and GST rate for invoices. You can add photos after saving."
	/>
	<ProductForm
		isNew
		initial={form?.values ?? data.draft}
		errors={form?.errors}
		categories={data.categories}
		pricesIncludeGst={data.pricesIncludeGst}
		ai={data.ai}
		storeName={data.store.name}
		hsnRates={data.hsnRates}
		featured={data.featured}
	/>
</div>
