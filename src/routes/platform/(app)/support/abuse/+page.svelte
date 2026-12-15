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
		'Review a report and contact the merchant.',
		'Keep a record of every decision and its reason.'
	]}
	rules={['A store goes offline only automatically, when its subscription ends.']}
/>
