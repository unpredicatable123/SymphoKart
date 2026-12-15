<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/shipping"
	consoleName={data.store.name}
	module="Shipping"
	description="Send orders through courier partners and track them."
	points={[
		'Connect shipping partners',
		'Create AWB numbers and print labels',
		'Track each shipment and share tracking with customers'
	]}
	rules={[]}
/>
