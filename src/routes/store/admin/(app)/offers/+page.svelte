<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/offers"
	consoleName={data.store.name}
	module="Offers"
	description="Discounts and coupon codes to bring customers back."
	points={[
		'Create percentage or flat discounts',
		'Limit offers to chosen products or categories',
		'Set start and end dates and usage limits'
	]}
	rules={[]}
/>
