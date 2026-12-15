<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { merchantNav } from '$lib/navigation';

	let { data } = $props();
</script>

<PlannedPage
	nav={merchantNav}
	href="/admin/settings/storefront"
	consoleName={data.store.name}
	module="Storefront"
	description="How your store looks to customers, and when it goes live."
	points={[
		'Choose a theme and add your logo and colours',
		'Preview the storefront before customers see it',
		'Publish the store to open it to customers'
	]}
	rules={[]}
/>
