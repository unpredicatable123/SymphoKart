<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/support/abuse"
	module="Platform Ops"
	description="Reports about stores that may break the rules."
	points={[
		'Collect reports from customers and the public, such as fraud or prohibited goods.',
		'Review a report, warn the merchant or suspend the store.',
		'Keep a record of every decision and its reason.'
	]}
	rules={['Suspending a store takes its storefront offline but keeps the merchant’s data intact.']}
/>
