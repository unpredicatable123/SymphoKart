<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/billing/invoices"
	module="Billing"
	description="SymphoKart’s invoices to merchants for their subscription."
	points={[
		'Raise a GST tax invoice to each merchant every billing cycle.',
		'See paid, due and overdue invoices.',
		'Download or re-send any invoice.'
	]}
	rules={['Invoices carry SymphoKart’s GSTIN, and the merchant’s GSTIN when they have one.']}
/>
