<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/support/access"
	module="Platform Ops"
	description="Ask a merchant for permission to look inside their store, and keep a record of every visit."
	points={[
		'Request access to a store with a reason and a time limit.',
		'The merchant approves or declines from their own admin.',
		'While access is open, view the store read-only, with a banner showing who is inside.',
		'Every visit and every page viewed is logged, and the merchant can see the log.'
	]}
	rules={[
		'No one from SymphoKart sees a store’s data without the merchant’s approval (core rule 5).',
		'Payment gateway keys are never shown, even during support access (core rule 4).'
	]}
/>
