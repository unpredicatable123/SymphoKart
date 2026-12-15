<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/insights/reports"
	module="Platform Ops"
	description="Downloadable reports for the platform team."
	points={[
		'Export stores, subscriptions and invoices to CSV.',
		'Send scheduled monthly reports by email.'
	]}
	rules={['Reports contain platform data only, never customer details from inside a store.']}
/>
