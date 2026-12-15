<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/insights/analytics"
	module="Platform Ops · AI"
	description="How the platform is growing, across all stores."
	points={[
		'New, live and cancelled stores over time.',
		'Subscription revenue and how many trials become paid plans.',
		'Platform-wide order volume, without any store’s customer details.',
		'Advanced analytics follow in Phase 6.'
	]}
	rules={[
		'Figures across stores are totals only. One store’s data never appears in another store’s view (core rule 1).'
	]}
/>
