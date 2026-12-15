<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/orders"
	consoleName={data.store.name}
	module="Commerce"
	description="Every order placed on your storefront, ready to confirm, pack and ship."
	points={[
		'See new orders as they come in, with payment status from Razorpay',
		'Confirm, pack and mark orders as shipped',
		'Download the GST tax invoice for each order',
		'Email customers when their order changes'
	]}
	rules={[
		'Shows only this store’s orders',
		'Payments go straight to your Razorpay account; SymphoKart never holds the money'
	]}
/>
