<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/returns"
	consoleName={data.store.name}
	module="Shipping"
	description="Handle return and exchange requests from customers."
	points={[
		'Review return and exchange requests',
		'Arrange pickups with your courier',
		'Refund through Razorpay when an item comes back'
	]}
	rules={['Refunds go from your own Razorpay account']}
/>
