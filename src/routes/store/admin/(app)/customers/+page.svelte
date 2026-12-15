<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/customers"
	consoleName={data.store.name}
	module="Commerce"
	description="The people who have bought from your store or created an account on it."
	points={[
		'See each customer’s orders and total spend',
		'Search by name, email or phone',
		'Export your customer list'
	]}
	rules={[
		'Customer accounts belong to this store only: a shopper at two stores has two separate accounts'
	]}
/>
