<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import OfferForm from '../OfferForm.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>New offer · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<a href="/admin/offers" class="text-ui text-ink-mute hover:text-ink">← Offers</a>
	<PageHeader
		title="New offer"
		description="A coupon code shoppers enter, or a discount that applies by itself."
	/>
	<OfferForm
		initial={data.initial}
		errors={form?.errors}
		pickables={data.pickables}
		submitLabel="Create offer"
	/>
</div>
